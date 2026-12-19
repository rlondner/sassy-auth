import { prisma } from '@sassy-auth/db';
import { symmetricDecrypt } from 'better-auth/crypto';
import { createOTP } from '@better-auth/utils/otp';
import { envInt } from '../common/config/rate-limit-config';

// bug-0325: TwoFactor.failedVerificationCount/lockedUntil (added in
// 0179d3d, "add lockout fields to TwoFactor model") were never read or
// written anywhere in apps/ — this is the only place that verifies a
// user-entered TOTP code outside of better-auth's own endpoint. The only
// brute-force defense on this path was the per-IP @Throttle on
// /api/token/direct/login (bug-0080), which bug-0324 already documented
// as spoofable via X-Forwarded-For. A caller who varies that header gets
// unlimited guesses against a 6-digit code. Wire up the lockout the
// schema was added for.
const TWO_FACTOR_MAX_FAILED_ATTEMPTS = envInt('TWO_FACTOR_MAX_FAILED_ATTEMPTS', 5);
const TWO_FACTOR_LOCKOUT_MS = envInt('TWO_FACTOR_LOCKOUT_MS', 15 * 60_000);

/**
 * Session-less TOTP verification for the direct/login path.
 *
 * Mirrors better-auth's own /two-factor/verify-totp endpoint internals: read the
 * user's TwoFactor row, decrypt the secret with the app secret, and verify the
 * code with the same 6-digit / 30s parameters. No session or temp cookie needed.
 *
 * Never logs the secret or the entered code.
 */
export async function verifyUserTotp(betterAuthUserId: string, code: string): Promise<boolean> {
  const tf = await prisma.twoFactor.findUnique({ where: { userId: betterAuthUserId } });
  if (!tf) return false;

  const now = Date.now();
  if (tf.lockedUntil && tf.lockedUntil.getTime() > now) return false;
  // A past-due lock means this is effectively a fresh attempt window.
  const priorFailedCount = tf.lockedUntil && tf.lockedUntil.getTime() <= now ? 0 : tf.failedVerificationCount;

  const secret = await symmetricDecrypt({
    key: process.env.BETTER_AUTH_SECRET!,
    data: tf.secret,
  });
  const valid = await createOTP(secret, { period: 30, digits: 6 }).verify(code);

  if (valid) {
    if (priorFailedCount !== 0 || tf.lockedUntil) {
      await prisma.twoFactor.update({
        where: { userId: betterAuthUserId },
        data: { failedVerificationCount: 0, lockedUntil: null },
      });
    }
    return true;
  }

  const failedCount = priorFailedCount + 1;
  await prisma.twoFactor.update({
    where: { userId: betterAuthUserId },
    data: {
      failedVerificationCount: failedCount,
      lockedUntil:
        failedCount >= TWO_FACTOR_MAX_FAILED_ATTEMPTS ? new Date(now + TWO_FACTOR_LOCKOUT_MS) : null,
    },
  });
  return false;
}
