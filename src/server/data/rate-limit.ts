import "server-only";

import { headers } from "next/headers";
import { rateLimitBucketKey } from "./rate-limit-key.ts";
import { getSupabaseAdmin, requireSuccess } from "./supabase.ts";

export async function assertRateLimit(
  scope: string,
  options: { max: number; windowMs: number; key?: string },
) {
  const bucketKey = rateLimitBucketKey(
    scope,
    options.key ?? (await requestIp()),
  );
  const result = await getSupabaseAdmin().rpc("consume_rate_limit", {
    p_bucket_key: bucketKey,
    p_max: options.max,
    p_window_ms: options.windowMs,
  });
  requireSuccess(result);
  if (result.data !== true) {
    throw new Error("요청이 너무 많습니다. 잠시 후 다시 시도해 주세요.");
  }
}

async function requestIp() {
  if (process.env.TTSCORE_TRUST_PROXY !== "true") return "direct";
  const headerStore = await headers();
  const forwardedFor = headerStore.get("x-forwarded-for");
  if (forwardedFor) return forwardedFor.split(",")[0]?.trim() || "unknown";
  return (
    headerStore.get("x-real-ip") ??
    headerStore.get("cf-connecting-ip") ??
    "unknown"
  );
}
