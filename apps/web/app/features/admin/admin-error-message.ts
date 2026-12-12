import { AdminApiError } from "@/lib/admin-api-client";
import { lockMessage } from "./admin-view-model";

/** 관리 API 오류를 화면 문구로 바꾼다. 잠금이면 남은 시간을, 서버 안내가 있으면 그대로 쓴다. */
export function adminErrorMessage(error: unknown, fallback: string) {
  if (error instanceof AdminApiError) {
    if (error.status === 429) return lockMessage(error.retryAfterSeconds);
    if (
      error.status >= 400 &&
      error.status < 500 &&
      error.code !== "internal"
    ) {
      return error.message;
    }
  }
  return fallback;
}
