interface RateLimiterOptions {
  /** How many attempts a key can make inside one window. */
  maxAttempts: number;
  /** How long an attempt counts against its key, in milliseconds. */
  windowMs: number;
}

export type RateLimitResult = { allowed: true } | { allowed: false; retryAfterMs: number };

export interface RateLimiter {
  /**
   * Checks the key and, if it is under the limit, counts this attempt against it in the same step. Call it before
   * anything is awaited, so that requests sent at the same time can't all pass before any of them is counted.
   * A refused attempt is not counted.
   */
  attempt(key: string): RateLimitResult;
  trackedKeyCount(): number;
}

/**
 * An in-memory, sliding-window rate limiter. Each key keeps the times of its recent attempts, and an
 * attempt stops counting once it is older than the window.
 *
 * Callers key it on `visitorAddress(event.getClientAddress())`, so a whole IPv6 network shares one key.
 */
export function createRateLimiter({ maxAttempts, windowMs }: RateLimiterOptions): RateLimiter {
  const attemptTimesByKey = new Map<string, number[]>();
  let lastClearTime = Date.now();

  function recentAttemptTimes(key: string, now: number): number[] {
    const attemptTimes = attemptTimesByKey.get(key) ?? [];
    return attemptTimes.filter(attemptTime => now - attemptTime < windowMs);
  }

  // Forget keys whose attempts have all expired, at most once per window
  function clearExpiredKeys(now: number): void {
    if (now - lastClearTime < windowMs) return;

    for (const key of attemptTimesByKey.keys()) {
      if (recentAttemptTimes(key, now).length === 0) {
        attemptTimesByKey.delete(key);
      }
    }
    lastClearTime = now;
  }

  return {
    attempt(key) {
      const now = Date.now();
      clearExpiredKeys(now);

      const attemptTimes = recentAttemptTimes(key, now);
      if (attemptTimes.length >= maxAttempts) {
        const oldestAttemptTime = attemptTimes[0];
        return { allowed: false, retryAfterMs: oldestAttemptTime + windowMs - now };
      }

      attemptTimesByKey.set(key, [...attemptTimes, now]);
      return { allowed: true };
    },

    trackedKeyCount() {
      return attemptTimesByKey.size;
    },
  };
}
