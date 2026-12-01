/**
 * Process-local rate and concurrency limiter suited to single-instance Node
 * servers and bounded free-tier demo protection. In multi-instance serverless
 * deployments (e.g. scaled Vercel functions), limits apply per warm instance
 * rather than globally across instances unless backed by an external store.
 */
export class ProcessRateLimiter {
  private resetAt = 0;
  private calls = 0;
  private active = 0;
  private readonly maxPerMinute: number;
  private readonly maxConcurrent: number;

  constructor(maxPerMinute: number, maxConcurrent: number) {
    this.maxPerMinute = maxPerMinute;
    this.maxConcurrent = maxConcurrent;
  }

  tryAcquire(now = Date.now()): boolean {
    if (now >= this.resetAt) {
      this.resetAt = now + 60_000;
      this.calls = 0;
    }
    if (this.calls >= this.maxPerMinute || this.active >= this.maxConcurrent) {
      return false;
    }
    this.calls++;
    this.active++;
    return true;
  }

  release(): void {
    this.active = Math.max(0, this.active - 1);
  }

  reset(): void {
    this.resetAt = 0;
    this.calls = 0;
    this.active = 0;
  }
}
