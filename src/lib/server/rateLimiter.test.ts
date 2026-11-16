import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createRateLimiter } from "./rateLimiter";

const windowMs = 15 * 60 * 1000;

function makeAttempts(limiter: ReturnType<typeof createRateLimiter>, key: string, count: number): void {
  for (let attempt = 0; attempt < count; attempt++) {
    limiter.attempt(key);
  }
}

describe("createRateLimiter", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-09-30T12:00:00Z"));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("allows attempts up to the limit, then refuses the next one", () => {
    const limiter = createRateLimiter({ maxAttempts: 5, windowMs });

    makeAttempts(limiter, "1.2.3.4", 4);
    expect(limiter.attempt("1.2.3.4")).toEqual({ allowed: true });

    expect(limiter.attempt("1.2.3.4")).toEqual({ allowed: false, retryAfterMs: windowMs });
  });

  it("unblocks exactly when the oldest attempt leaves the window", () => {
    const limiter = createRateLimiter({ maxAttempts: 5, windowMs });
    limiter.attempt("1.2.3.4");
    vi.advanceTimersByTime(60_000);
    makeAttempts(limiter, "1.2.3.4", 4);

    vi.advanceTimersByTime(windowMs - 60_000 - 1);
    expect(limiter.attempt("1.2.3.4")).toEqual({ allowed: false, retryAfterMs: 1 });

    vi.advanceTimersByTime(1);
    expect(limiter.attempt("1.2.3.4")).toEqual({ allowed: true });
  });

  it("doesn't count a refused attempt, so refusals don't push the unblock time back", () => {
    const limiter = createRateLimiter({ maxAttempts: 1, windowMs });
    limiter.attempt("1.2.3.4");

    vi.advanceTimersByTime(windowMs - 1);
    makeAttempts(limiter, "1.2.3.4", 10);

    vi.advanceTimersByTime(1);
    expect(limiter.attempt("1.2.3.4")).toEqual({ allowed: true });
  });

  it("counts each key separately", () => {
    const limiter = createRateLimiter({ maxAttempts: 1, windowMs });

    limiter.attempt("1.2.3.4");

    expect(limiter.attempt("1.2.3.4").allowed).toBe(false);
    expect(limiter.attempt("5.6.7.8").allowed).toBe(true);
  });

  it("forgets keys once all their attempts have expired", () => {
    const limiter = createRateLimiter({ maxAttempts: 5, windowMs });
    limiter.attempt("1.2.3.4");
    limiter.attempt("5.6.7.8");

    vi.advanceTimersByTime(windowMs);
    limiter.attempt("9.9.9.9");

    expect(limiter.trackedKeyCount()).toBe(1);
  });
});
