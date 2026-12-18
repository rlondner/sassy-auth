import {
  CanActivate,
  ExecutionContext,
  HttpException,
  Injectable,
  OnModuleDestroy,
  OnModuleInit,
} from '@nestjs/common';
import { recordRegistrationRateLimited } from '../telemetry/auth-metrics';
import { resolveClientIp } from '../common/net/resolve-client-ip';

interface WindowEntry {
  count: number;
  windowStart: number;
}

// bug-0324: same unbounded-growth shape as bug-0220 (OauthCodeCleanupService),
// just in memory instead of a DB table. Every distinct IP (or spoofed
// X-Forwarded-For value — resolveClientIp trusts the left-most hop) that has
// ever hit a guarded route leaves a permanent entry in `store`; nothing ever
// removed one, even long after its window expired. Over the life of a
// long-running process that is unbounded memory growth, and a remote actor
// can accelerate it for free by varying X-Forwarded-For per request. Sweep on
// the same 15-minute cadence as the other cleanup services for consistency.
export const RATE_LIMIT_SWEEP_INTERVAL_MS = 15 * 60 * 1000; // 15 minutes

/**
 * Simple in-memory per-IP fixed-window rate limiter.
 *
 * Configuration (via env):
 *   REGISTER_RATE_LIMIT    — max requests per window (default 10; 0 or unset = unlimited for dev)
 *   REGISTER_RATE_WINDOW_MS — window length in ms (default 3600000 = 1 hour)
 *
 * NOTE: This implementation is per-process. In a multi-instance deployment a
 * shared store (Redis, etc.) is required for consistent enforcement across pods.
 */
@Injectable()
export class RateLimitGuard implements CanActivate, OnModuleInit, OnModuleDestroy {
  private readonly store = new Map<string, WindowEntry>();
  private timer: NodeJS.Timeout | null = null;

  onModuleInit(): void {
    // Under NODE_ENV=test the suites drive `sweep()` directly; see
    // OauthCodeCleanupService for the same reasoning.
    if (process.env.NODE_ENV === 'test') return;

    this.timer = setInterval(() => {
      this.sweep();
    }, RATE_LIMIT_SWEEP_INTERVAL_MS);

    // Never let the sweep hold the event loop open past shutdown.
    this.timer.unref();
  }

  onModuleDestroy(): void {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
  }

  /** Drop every entry whose window has already fully elapsed. Synchronous
   * and side-effect-free beyond the Map itself, so safe to call directly
   * from tests without the interval running. */
  sweep(): void {
    const now = Date.now();
    const windowMs = this.windowMs;
    for (const [key, entry] of this.store) {
      if (now - entry.windowStart >= windowMs) {
        this.store.delete(key);
      }
    }
  }

  /** Test seam: asserts the interval is not keeping the process alive. */
  timerHasRef(): boolean {
    return this.timer?.hasRef() ?? false;
  }

  private get limit(): number {
    const raw = process.env.REGISTER_RATE_LIMIT;
    if (!raw) return 0; // 0 = unlimited (dev/unset)
    return parseInt(raw, 10);
  }

  private get windowMs(): number {
    const raw = process.env.REGISTER_RATE_WINDOW_MS;
    if (!raw) return 3_600_000; // 1 hour
    return parseInt(raw, 10);
  }

  canActivate(context: ExecutionContext): boolean {
    const limit = this.limit;
    if (!limit) return true; // unlimited when 0 or unset

    const req = context.switchToHttp().getRequest<{ ips?: string[]; ip?: string }>();
    const ip = resolveClientIp(req);

    const now = Date.now();
    const windowMs = this.windowMs;

    const entry = this.store.get(ip);
    if (!entry || now - entry.windowStart >= windowMs) {
      // First request in this window (or window has expired)
      this.store.set(ip, { count: 1, windowStart: now });
      return true;
    }

    if (entry.count < limit) {
      entry.count += 1;
      return true;
    }

    recordRegistrationRateLimited();
    throw new HttpException('Too many requests', 429);
  }
}

/**
 * A separate DI singleton from RateLimitGuard, sharing all its logic via
 * inheritance but with its own independent in-memory budget (its own
 * `store` Map). GET /api/register/app (the app-name lookup /signup calls
 * on every page load) must not share a rate-limit budget with POST
 * /api/register (the actual registration submission) — see the review
 * finding this fixes: a visitor reloading the signup page a few times, or
 * multiple visitors behind one shared IP, could otherwise exhaust the
 * budget before anyone submits the form. Both still read the same
 * REGISTER_RATE_LIMIT / REGISTER_RATE_WINDOW_MS env vars (via the
 * inherited getters), so they share the same LIMIT VALUE but never the
 * same COUNTER.
 */
@Injectable()
export class AppLookupRateLimitGuard extends RateLimitGuard {}

/**
 * POST /api/register/start — creates a placeholder BetterAuth account and
 * sends the first verification code. Same abuse profile as POST
 * /api/register (account creation), so it reuses REGISTER_RATE_LIMIT /
 * REGISTER_RATE_WINDOW_MS, but as its own DI singleton with its own
 * independent counter — see AppLookupRateLimitGuard's doc comment above for
 * why these never share a budget with each other.
 */
@Injectable()
export class RegisterStartRateLimitGuard extends RateLimitGuard {}

/**
 * POST /api/register/verify-code — checked on every code-entry submit, a
 * brute-force surface distinct from account creation. Own DI singleton and
 * budget.
 */
@Injectable()
export class VerifyRegistrationCodeRateLimitGuard extends RateLimitGuard {}

/**
 * POST /api/register/complete — finalizes the account. Own DI singleton and
 * budget, same reasoning as the two guards above.
 */
@Injectable()
export class CompleteRegistrationRateLimitGuard extends RateLimitGuard {}
