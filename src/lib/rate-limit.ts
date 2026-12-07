interface RateEntry {
  timestamps: number[];
}

const DEFAULT_WINDOW_MS = 60_000;
const DEFAULT_MAX_REQUESTS = 12;

export class InMemoryRateLimiter {
  private readonly store = new Map<string, RateEntry>();
  private readonly windowMs: number;
  private readonly maxRequests: number;

  constructor(maxRequests = DEFAULT_MAX_REQUESTS, windowMs = DEFAULT_WINDOW_MS) {
    this.maxRequests = maxRequests;
    this.windowMs = windowMs;
  }

  check(key: string, now = Date.now()): {
    allowed: boolean;
    remaining: number;
    retryAfterSeconds: number;
  } {
    const cutoff = now - this.windowMs;
    const entry = this.store.get(key);
    const active = (entry?.timestamps ?? []).filter((ts) => ts > cutoff);

    if (active.length >= this.maxRequests) {
      const oldest = active[0] ?? now;
      const retryAfterSeconds = Math.max(1, Math.ceil((oldest + this.windowMs - now) / 1000));
      this.store.set(key, { timestamps: active });
      return { allowed: false, remaining: 0, retryAfterSeconds };
    }

    active.push(now);
    this.store.set(key, { timestamps: active });
    return {
      allowed: true,
      remaining: Math.max(0, this.maxRequests - active.length),
      retryAfterSeconds: 0,
    };
  }
}

export const scanRateLimiter = new InMemoryRateLimiter(12, 60_000);
