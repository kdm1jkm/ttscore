import {
  randomBytes,
  type ScryptOptions,
  scrypt,
  scryptSync,
  timingSafeEqual,
} from "node:crypto";

/** 운영 기본 비용. N=2^15는 한 번에 약 32 MiB와 수십 ms를 쓴다. */
export const defaultScryptCost = 15;
const blockSize = 8;
const parallelization = 1;
const keyLength = 32;
const saltLength = 16;

type ParsedHash = {
  cost: number;
  r: number;
  p: number;
  salt: Buffer;
  hash: Buffer;
};

function options(cost: number, r: number, p: number): ScryptOptions {
  const N = 2 ** cost;
  // Node 기본 maxmem(32 MiB)은 N=2^15, r=8에서 모자란다. 필요한 만큼 여유를 둔다.
  return { N, r, p, maxmem: 256 * N * r + 1024 * 1024 };
}

function format(cost: number, salt: Buffer, hash: Buffer) {
  return [
    "scrypt",
    cost,
    blockSize,
    parallelization,
    salt.toString("base64url"),
    hash.toString("base64url"),
  ].join("$");
}

function parse(stored: string): ParsedHash | null {
  const parts = stored.split("$");
  if (parts.length !== 6 || parts[0] !== "scrypt") return null;
  const [cost, r, p] = parts.slice(1, 4).map(Number);
  if (
    !Number.isInteger(cost) ||
    !Number.isInteger(r) ||
    !Number.isInteger(p) ||
    (cost ?? 0) < 1 ||
    (cost ?? 0) > 20 ||
    (r ?? 0) < 1 ||
    (p ?? 0) < 1
  ) {
    return null;
  }
  const salt = Buffer.from(parts[4] ?? "", "base64url");
  const hash = Buffer.from(parts[5] ?? "", "base64url");
  if (salt.length === 0 || hash.length === 0) return null;
  return { cost: cost ?? 0, r: r ?? 0, p: p ?? 0, salt, hash };
}

function derive(
  secret: string,
  salt: Buffer,
  length: number,
  opts: ScryptOptions,
) {
  return new Promise<Buffer>((resolve, reject) => {
    scrypt(secret.normalize("NFC"), salt, length, opts, (error, key) => {
      if (error) reject(error);
      else resolve(key);
    });
  });
}

/** `scrypt$<log2 N>$<r>$<p>$<salt>$<hash>` 형식으로 해시한다. */
export async function hashSecret(
  secret: string,
  cost: number = defaultScryptCost,
) {
  const salt = randomBytes(saltLength);
  const hash = await derive(
    secret,
    salt,
    keyLength,
    options(cost, blockSize, parallelization),
  );
  return format(cost, salt, hash);
}

/** 시작 시 한 번 쓰는 동기 버전. 요청 처리 경로에서는 쓰지 않는다. */
export function hashSecretSync(
  secret: string,
  cost: number = defaultScryptCost,
) {
  const salt = randomBytes(saltLength);
  const hash = scryptSync(
    secret.normalize("NFC"),
    salt,
    keyLength,
    options(cost, blockSize, parallelization),
  );
  return format(cost, salt, hash);
}

export async function verifySecret(secret: string, stored: string) {
  const parsed = parse(stored);
  if (!parsed) return false;
  const actual = await derive(
    secret,
    parsed.salt,
    parsed.hash.length,
    options(parsed.cost, parsed.r, parsed.p),
  );
  return timingSafeEqual(actual, parsed.hash);
}

export function verifySecretSync(secret: string, stored: string) {
  const parsed = parse(stored);
  if (!parsed) return false;
  const actual = scryptSync(
    secret.normalize("NFC"),
    parsed.salt,
    parsed.hash.length,
    options(parsed.cost, parsed.r, parsed.p),
  );
  return timingSafeEqual(actual, parsed.hash);
}

export class HashQueueFull extends Error {
  constructor() {
    super("비밀번호 검증 대기열이 찼습니다.");
  }
}

export type HashLimiter = {
  /** 자리가 나면 작업을 실행한다. 대기열이 차면 `HashQueueFull`을 던진다. */
  run<T>(task: () => Promise<T>): Promise<T>;
};

/**
 * scrypt는 일부러 느리고 메모리를 많이 쓴다. 로그인 요청을 대량으로 보내 서버를 멈추지
 * 못하도록 동시에 계산하는 수와 기다리는 수를 제한한다.
 */
export function createHashLimiter(
  options: { concurrency?: number; queue?: number } = {},
): HashLimiter {
  const concurrency = options.concurrency ?? 2;
  const queueLimit = options.queue ?? 8;
  let active = 0;
  const waiting: Array<() => void> = [];

  function release() {
    const next = waiting.shift();
    if (next) next();
    else active -= 1;
  }

  return {
    async run(task) {
      if (active >= concurrency) {
        if (waiting.length >= queueLimit) throw new HashQueueFull();
        await new Promise<void>((resolve) => waiting.push(resolve));
      } else {
        active += 1;
      }
      try {
        return await task();
      } finally {
        release();
      }
    },
  };
}
