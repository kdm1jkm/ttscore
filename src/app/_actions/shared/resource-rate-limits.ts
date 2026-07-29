import { assertRateLimit } from "../../../server/data/rate-limit/limiter.ts";

export async function checkResourceCreateRateLimit() {
  try {
    await assertRateLimit("resource:create", {
      max: 20,
      windowMs: 60 * 60 * 1000,
    });
    return null;
  } catch (error) {
    return error instanceof Error
      ? error.message
      : "요청이 너무 많습니다. 잠시 후 다시 시도해 주세요.";
  }
}

export async function checkResourceWriteRateLimit(scope: string, code: string) {
  try {
    await assertRateLimit(`resource:${scope}`, {
      max: 120,
      windowMs: 10 * 60 * 1000,
      key: code,
    });
    return null;
  } catch (error) {
    return error instanceof Error
      ? error.message
      : "요청이 너무 많습니다. 잠시 후 다시 시도해 주세요.";
  }
}
