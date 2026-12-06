/** 초당 refill 개수와 burst 용량을 가진 token bucket. */
export class TokenBucket {
  private tokens: number;
  private updatedAt: number;
  private readonly ratePerSecond: number;
  private readonly burst: number;
  private readonly now: () => number;

  constructor(ratePerSecond: number, burst: number, now = Date.now) {
    this.ratePerSecond = ratePerSecond;
    this.burst = burst;
    this.now = now;
    this.tokens = burst;
    this.updatedAt = now();
  }

  take(count = 1) {
    const current = this.now();
    const elapsed = Math.max(0, current - this.updatedAt) / 1000;
    this.updatedAt = current;
    this.tokens = Math.min(
      this.burst,
      this.tokens + elapsed * this.ratePerSecond,
    );
    if (this.tokens < count) return false;
    this.tokens -= count;
    return true;
  }
}

export type BucketKind = "point" | "cmd" | "presence";

export type ConnectionLimitOptions = {
  point?: { rate: number; burst: number };
  cmd?: { rate: number; burst: number };
  presence?: { rate: number; burst: number };
  /** 1분 동안 허용하는 잘못된 frame 수. 넘으면 4000으로 닫는다. */
  badFramesPerMinute?: number;
  now?: () => number;
};

/** 연결마다 하나. point 10/s(40), cmd 5/s(10), presence 2/s(4), bad frame 20/min. */
export class ConnectionLimiter {
  private readonly buckets: Record<BucketKind, TokenBucket>;
  private readonly badFrameLimit: number;
  private readonly badFrames: number[] = [];
  private readonly now: () => number;

  constructor(options: ConnectionLimitOptions = {}) {
    this.now = options.now ?? Date.now;
    const point = options.point ?? { rate: 10, burst: 40 };
    const cmd = options.cmd ?? { rate: 5, burst: 10 };
    const presence = options.presence ?? { rate: 2, burst: 4 };
    this.buckets = {
      point: new TokenBucket(point.rate, point.burst, this.now),
      cmd: new TokenBucket(cmd.rate, cmd.burst, this.now),
      presence: new TokenBucket(presence.rate, presence.burst, this.now),
    };
    this.badFrameLimit = options.badFramesPerMinute ?? 20;
  }

  allow(kind: BucketKind) {
    return this.buckets[kind].take();
  }

  /** 잘못된 frame을 기록한다. false면 한도를 넘었으므로 연결을 닫아야 한다. */
  recordBadFrame() {
    const current = this.now();
    this.badFrames.push(current);
    while (this.badFrames.length > 0 && this.badFrames[0] <= current - 60_000) {
      this.badFrames.shift();
    }
    return this.badFrames.length <= this.badFrameLimit;
  }
}

/** IP별 동시 socket 수 제한. */
export class IpConnectionLimiter {
  private readonly counts = new Map<string, number>();
  private readonly max: number;

  constructor(max = 20) {
    this.max = max;
  }

  acquire(ip: string) {
    const count = this.counts.get(ip) ?? 0;
    if (count >= this.max) return false;
    this.counts.set(ip, count + 1);
    return true;
  }

  release(ip: string) {
    const count = this.counts.get(ip) ?? 0;
    if (count <= 1) this.counts.delete(ip);
    else this.counts.set(ip, count - 1);
  }

  count(ip: string) {
    return this.counts.get(ip) ?? 0;
  }
}
