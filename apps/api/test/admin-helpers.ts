import assert from "node:assert/strict";
import { adminEnrollmentSchema } from "@ttscore/protocol/http/admin";
import { base32Decode, hotp, totpStep } from "../src/admin/totp.ts";
import type { TestContext } from "./helpers.ts";

export const adminToken = "test-admin-token-0123456789abcdef";
export const adminPassword = "correct horse battery staple";
export const adminOrigin = "http://localhost";
/** 테스트 속도를 위해 낮춘 scrypt 비용(log2 N). 저장 형식과 검증 경로는 운영과 같다. */
export const testScryptCost = 10;

export function totpCode(secret: Uint8Array, now: number) {
  return hotp(secret, totpStep(now));
}

export function cookieOf(response: Response) {
  return response.headers.get("set-cookie")?.split(";")[0];
}

/** 관리자 토큰으로 첫 설정을 마치고 그 세션 쿠키와 인증 앱 비밀 값을 돌려준다. */
export async function setUpAdmin(
  ctx: Pick<TestContext, "request">,
  now: number,
  options: { token?: string; password?: string } = {},
) {
  const start = await ctx.request(
    "POST",
    "/api/admin/setup/start",
    { token: options.token ?? adminToken },
    { origin: adminOrigin },
  );
  assert.equal(start.status, 200);
  const enrollment = adminEnrollmentSchema.parse(await start.json());
  const secret = base32Decode(enrollment.secret);
  const complete = await ctx.request(
    "POST",
    "/api/admin/setup/complete",
    {
      ticket: enrollment.ticket,
      password: options.password ?? adminPassword,
      code: totpCode(secret, now),
    },
    { origin: adminOrigin },
  );
  assert.equal(complete.status, 200);
  const cookie = cookieOf(complete);
  assert.ok(cookie);
  return { cookie, secret, enrollment, response: complete };
}
