import "server-only";

import { headers } from "next/headers";

type Bucket = {
  count: number;
  resetAt: number;
};

const buckets = new Map<string, Bucket>();

export async function assertRateLimit(
  scope: string,
  options: { max: number; windowMs: number; key?: string },
) {
  const key = options.key ?? (await requestIp());
  const bucketKey = `${scope}:${key}`;
  const now = Date.now();
  const bucket = buckets.get(bucketKey);

  if (!bucket || bucket.resetAt <= now) {
    buckets.set(bucketKey, { count: 1, resetAt: now + options.windowMs });
    return;
  }

  bucket.count += 1;

  if (bucket.count > options.max) {
    throw new Error("요청이 너무 많습니다. 잠시 후 다시 시도해 주세요.");
  }
}

async function requestIp() {
  if (process.env.TTSCORE_TRUST_PROXY !== "true") {
    return "direct";
  }

  const headerStore = await headers();
  const forwardedFor = headerStore.get("x-forwarded-for");

  if (forwardedFor) {
    return forwardedFor.split(",")[0]?.trim() || "unknown";
  }

  return (
    headerStore.get("x-real-ip") ??
    headerStore.get("cf-connecting-ip") ??
    "unknown"
  );
}
