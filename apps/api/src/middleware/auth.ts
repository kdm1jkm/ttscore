import { createHash, timingSafeEqual } from "node:crypto";
import type { ApiError } from "@ttscore/protocol/errors";
import type { MiddlewareHandler } from "hono";

export type InternalAuthTokens = {
  internalToken: string | undefined;
  /** 없으면 internalToken을 쓴다. */
  adminToken?: string | undefined;
};

/** 길이 차이도 드러내지 않도록 sha256 digest끼리 상수 시간 비교한다. */
export function tokensMatch(provided: string, expected: string) {
  const left = createHash("sha256").update(provided, "utf8").digest();
  const right = createHash("sha256").update(expected, "utf8").digest();
  return timingSafeEqual(left, right);
}

function bearerToken(header: string | undefined) {
  const match = /^Bearer\s+(.+)$/i.exec(header ?? "");
  return match?.[1]?.trim();
}

/**
 * `/internal/*`는 INTERNAL_TOKEN, `/internal/admin/*`는 ADMIN_TOKEN(없으면 INTERNAL_TOKEN)을 요구한다.
 * 토큰이 설정되지 않았으면 모든 요청을 거절한다(fail closed).
 */
export function internalAuth(tokens: InternalAuthTokens): MiddlewareHandler {
  return async (c, next) => {
    const isAdmin = c.req.path.startsWith("/internal/admin/");
    const expected = isAdmin
      ? (tokens.adminToken ?? tokens.internalToken)
      : tokens.internalToken;
    const provided = bearerToken(c.req.header("authorization"));
    if (!expected || !provided || !tokensMatch(provided, expected)) {
      const body: ApiError = {
        error: { code: "read_only", message: "내부 API 인증이 필요합니다." },
      };
      c.header("WWW-Authenticate", 'Bearer realm="ttscore-internal"');
      return c.json(body, 401);
    }
    await next();
  };
}
