import type { MiddlewareHandler } from "hono";
import { ApiFailure } from "../errors.ts";
import { requestOrigin } from "../origin.ts";

const safeMethods = new Set(["GET", "HEAD"]);

/**
 * 상태를 바꾸는 관리 요청은 서비스 자신의 화면에서 시작한 경우에만 처리한다.
 * 브라우저는 GET·HEAD가 아닌 fetch에 항상 Origin을 붙인다.
 */
export function originGuard(trustProxy: boolean): MiddlewareHandler {
  return async (c, next) => {
    if (!safeMethods.has(c.req.method)) {
      const origin = c.req.header("origin");
      if (!origin || origin !== requestOrigin(c.req.raw, trustProxy)) {
        throw new ApiFailure("forbidden", "허용되지 않은 출처의 요청입니다.");
      }
    }
    await next();
  };
}
