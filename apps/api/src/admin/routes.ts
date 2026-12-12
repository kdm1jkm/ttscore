import {
  type AdminDeleteResponse,
  type AdminEnrollment,
  type AdminSessionState,
  type AdminStatsResponse,
  adminListQuerySchema,
  adminLoginBodySchema,
  adminPasswordChangeBodySchema,
  adminResourceKindSchema,
  adminSetupCompleteBodySchema,
  adminSetupStartBodySchema,
  adminTotpReenrollBodySchema,
} from "@ttscore/protocol/http/admin";
import { resourceIdSchema } from "@ttscore/protocol/primitives";
import { type Context, Hono, type MiddlewareHandler } from "hono";
import type { z } from "zod";
import type { Db } from "../db/client.ts";
import { ApiFailure, notFound, validation } from "../errors.ts";
import { tokensMatch } from "../middleware/auth.ts";
import { requestOrigin } from "../origin.ts";
import {
  consumeTotpStep,
  createCredentials,
  readCredentials,
  replaceTotp,
  resetCredentialsIfTokenChanged,
  updatePassword,
} from "./credentials.ts";
import { createEnrollmentStore, type EnrollmentStore } from "./enrollment.ts";
import { createLoginThrottle, type LoginThrottle } from "./login-throttle.ts";
import { originGuard } from "./origin-guard.ts";
import {
  createHashLimiter,
  defaultScryptCost,
  type HashLimiter,
  HashQueueFull,
  hashSecret,
  verifySecret,
} from "./password.ts";
import type { RealtimeAdminClient } from "./realtime-client.ts";
import type { AdminResourceAdapters } from "./resources.ts";
import { createRoomAdminAdapter } from "./room-adapter.ts";
import { createSecretBox } from "./secret-box.ts";
import {
  type AdminSessionStore,
  clearSessionCookie,
  createAdminSessionStore,
  readSessionCookie,
  sessionKeyOf,
  writeSessionCookie,
} from "./session.ts";
import {
  base32Encode,
  generateTotpSecret,
  otpauthUri,
  verifyTotp,
} from "./totp.ts";

export type AdminAuthStage =
  | "setup"
  | "login"
  | "password-change"
  | "totp-reenroll";

export type AdminLogEvent =
  | { event: "login.success"; clientKey: string }
  | {
      event: "auth.failure";
      clientKey: string;
      stage: AdminAuthStage;
      reason: string;
    }
  | { event: "auth.locked"; clientKey: string; lockedForMs: number }
  | { event: "setup.start"; clientKey: string }
  | { event: "setup.complete"; clientKey: string }
  | { event: "password.change"; clientKey: string }
  | { event: "totp.reenroll"; clientKey: string }
  | { event: "credentials.reset" }
  | { event: "resource.delete"; clientKey: string; kind: string; id: string };

export type AdminRoutesDeps = {
  db: Db;
  /**
   * 자격 정보가 없을 때 첫 설정을 여는 열쇠이자 인증 앱 비밀 값의 암호화 키 재료다.
   * 설정되지 않으면 첫 설정과 로그인을 모두 거부한다. 다른 토큰으로 대신하지 않는다.
   */
  adminToken: string | undefined;
  nodeEnv: string;
  trustProxy: boolean;
  now: () => number;
  clientKey: (headers: Headers) => string;
  realtime: RealtimeAdminClient;
  sessions?: AdminSessionStore;
  throttle?: LoginThrottle;
  enrollments?: EnrollmentStore;
  hashLimiter?: HashLimiter;
  /** scrypt 비용(log2 N). 테스트에서만 낮춘다. */
  scryptCost?: number;
  log?: (entry: AdminLogEvent) => void;
};

/** 세션 없이 부를 수 있는 경로. 나머지 `/api/admin/*`는 모두 세션이 필요하다. */
const publicPaths = new Set([
  "/api/admin/session",
  "/api/admin/setup/start",
  "/api/admin/setup/complete",
]);

const quietEvents = new Set<AdminLogEvent["event"]>([
  "login.success",
  "setup.start",
  "setup.complete",
  "password.change",
  "totp.reenroll",
  "resource.delete",
]);

function defaultLog(entry: AdminLogEvent) {
  if (quietEvents.has(entry.event)) console.info("관리 패널", entry);
  else console.warn("관리 패널", entry);
}

const invalidLoginMessage = "비밀번호나 인증 코드가 올바르지 않습니다.";

/** 첫 설정, 로그인, 자격 정보 변경, 관리 대상 조회·삭제를 담당하는 `/api/admin/*` 라우트. */
export function createAdminRoutes(deps: AdminRoutesDeps) {
  const sessions = deps.sessions ?? createAdminSessionStore({ now: deps.now });
  const throttle = deps.throttle ?? createLoginThrottle({ now: deps.now });
  const enrollments =
    deps.enrollments ?? createEnrollmentStore({ now: deps.now });
  const limiter = deps.hashLimiter ?? createHashLimiter();
  const scryptCost = deps.scryptCost ?? defaultScryptCost;
  const log = deps.log ?? defaultLog;
  const adminToken = deps.adminToken || undefined;
  const box = adminToken ? createSecretBox(adminToken) : null;
  const adapters: AdminResourceAdapters = {
    room: createRoomAdminAdapter({
      db: deps.db,
      now: deps.now,
      realtime: deps.realtime,
    }),
  };

  // 토큰이 바뀌었으면 시작할 때 자격 정보를 지워 첫 설정 상태로 돌린다.
  // 토큰이 없으면 아무것도 지우지 않고 인증만 막는다.
  if (
    adminToken &&
    resetCredentialsIfTokenChanged(deps.db, adminToken, deps.now())
  ) {
    log({ event: "credentials.reset" });
  }

  const responseHeaders: MiddlewareHandler = async (c, next) => {
    await next();
    c.res.headers.set("Cache-Control", "no-store");
    c.res.headers.set("X-Robots-Tag", "noindex, nofollow");
  };

  const requireSession: MiddlewareHandler = async (c, next) => {
    if (publicPaths.has(c.req.path)) return next();
    if (!sessions.touch(readSessionCookie(c, deps.nodeEnv))) {
      throw new ApiFailure("unauthorized");
    }
    await next();
  };

  function adapterFor(c: Context) {
    const kind = adminResourceKindSchema.safeParse(c.req.param("kind"));
    if (!kind.success) throw notFound("관리 대상 종류를 찾을 수 없습니다.");
    return adapters[kind.data];
  }

  function clientKey(c: Context) {
    return deps.clientKey(c.req.raw.headers);
  }

  function currentSessionKey(c: Context) {
    const id = readSessionCookie(c, deps.nodeEnv);
    if (!id) throw new ApiFailure("unauthorized");
    return sessionKeyOf(id);
  }

  function anonymousState(): AdminSessionState {
    if (!adminToken) return { state: "disabled" };
    return { state: readCredentials(deps.db) ? "login" : "setup" };
  }

  function ensureNotLocked(c: Context, key: string) {
    const lockedForMs = throttle.lockedFor(key);
    if (lockedForMs !== null) {
      c.header("Retry-After", String(Math.ceil(lockedForMs / 1000)));
      throw new ApiFailure(
        "rate_limited",
        "인증 시도가 너무 많습니다. 잠시 후 다시 시도해 주세요.",
      );
    }
  }

  function recordFailure(key: string, stage: AdminAuthStage, reason: string) {
    log({ event: "auth.failure", clientKey: key, stage, reason });
    const lockMs = throttle.recordFailure(key);
    if (lockMs !== null) {
      log({ event: "auth.locked", clientKey: key, lockedForMs: lockMs });
    }
  }

  /** scrypt 계산은 대기열을 거친다. 대기열이 차면 곧바로 429로 거부한다. */
  async function hashing<T>(c: Context, task: () => Promise<T>) {
    try {
      return await limiter.run(task);
    } catch (error) {
      if (error instanceof HashQueueFull) {
        c.header("Retry-After", "1");
        throw new ApiFailure(
          "rate_limited",
          "요청이 몰려 있습니다. 잠시 후 다시 시도해 주세요.",
        );
      }
      throw error;
    }
  }

  async function readBody<T extends z.ZodType>(
    c: Context,
    schema: T,
    fallback: string,
  ): Promise<z.infer<T>> {
    const parsed = schema.safeParse(await c.req.json().catch(() => null));
    if (parsed.success) return parsed.data;
    // 직접 정한 한국어 안내만 그대로 보여 주고, 나머지는 일반 안내로 바꾼다.
    const message = parsed.error.issues.find((issue) =>
      /[가-힣]/.test(issue.message),
    )?.message;
    throw validation(message ?? fallback);
  }

  function enrollmentBody(c: Context, ticket: string, secret: Buffer) {
    const host = new URL(requestOrigin(c.req.raw, deps.trustProxy)).host;
    const body: AdminEnrollment = {
      ticket,
      secret: base32Encode(secret),
      otpauthUri: otpauthUri(secret, host),
    };
    return body;
  }

  function startSession(c: Context) {
    const session = sessions.create();
    writeSessionCookie(c, deps.nodeEnv, session.id);
    return { expiresAt: session.expiresAt };
  }

  return new Hono()
    .use("/api/admin/*", responseHeaders)
    .use("/api/admin/*", originGuard(deps.trustProxy))
    .use("/api/admin/*", requireSession)
    .get("/api/admin/session", (c) => {
      const session = sessions.touch(readSessionCookie(c, deps.nodeEnv));
      const body: AdminSessionState = session
        ? { state: "authenticated", expiresAt: session.expiresAt }
        : anonymousState();
      return c.json(body, 200);
    })
    .post("/api/admin/setup/start", async (c) => {
      const key = clientKey(c);
      ensureNotLocked(c, key);
      const body = await readBody(
        c,
        adminSetupStartBodySchema,
        "관리자 토큰을 입력해 주세요.",
      );
      // 첫 설정을 마친 뒤에는 토큰을 비교하지도 않는다.
      if (adminToken && readCredentials(deps.db)) {
        throw new ApiFailure(
          "conflict",
          "이미 설정을 마쳤습니다. 비밀번호로 로그인해 주세요.",
        );
      }
      if (!adminToken || !tokensMatch(body.token, adminToken)) {
        recordFailure(key, "setup", adminToken ? "token" : "not-configured");
        throw new ApiFailure(
          "unauthorized",
          "관리자 토큰이 올바르지 않습니다.",
        );
      }
      throttle.recordSuccess(key);
      const secret = generateTotpSecret();
      const ticket = enrollments.issue({ purpose: "setup", secret });
      log({ event: "setup.start", clientKey: key });
      return c.json(enrollmentBody(c, ticket, secret), 200);
    })
    .post("/api/admin/setup/complete", async (c) => {
      const key = clientKey(c);
      const body = await readBody(
        c,
        adminSetupCompleteBodySchema,
        "비밀번호와 인증 코드를 확인해 주세요.",
      );
      const secret = enrollments.find(body.ticket, "setup");
      if (!adminToken || !box || !secret) {
        throw validation("설정 시간이 지났습니다. 처음부터 다시 해 주세요.");
      }
      if (readCredentials(deps.db)) {
        throw new ApiFailure("conflict", "이미 설정을 마쳤습니다.");
      }
      const now = deps.now();
      const step = verifyTotp(secret, body.code, now, -1);
      if (step === null) {
        throw validation(
          "인증 코드가 맞지 않습니다. 인증 앱에 보이는 현재 코드를 입력해 주세요.",
        );
      }
      const [passwordHash, tokenFingerprint] = await hashing(c, async () => [
        await hashSecret(body.password, scryptCost),
        await hashSecret(adminToken, scryptCost),
      ]);
      const created = createCredentials(deps.db, {
        passwordHash,
        totpSecret: box.seal(secret),
        totpLastStep: step,
        tokenFingerprint,
        now,
        clientKey: key,
      });
      if (!created) {
        throw new ApiFailure("conflict", "이미 설정을 마쳤습니다.");
      }
      enrollments.consume(body.ticket);
      throttle.recordSuccess(key);
      log({ event: "setup.complete", clientKey: key });
      return c.json(startSession(c), 200);
    })
    .post("/api/admin/session", async (c) => {
      const key = clientKey(c);
      ensureNotLocked(c, key);
      const body = await readBody(
        c,
        adminLoginBodySchema,
        "비밀번호와 인증 코드를 입력해 주세요.",
      );
      const stored = adminToken ? readCredentials(deps.db) : null;
      if (!stored || !box) {
        recordFailure(
          key,
          "login",
          adminToken ? "not-set-up" : "not-configured",
        );
        throw new ApiFailure("unauthorized", invalidLoginMessage);
      }
      const passwordOk = await hashing(c, () =>
        verifySecret(body.password, stored.passwordHash),
      );
      if (!passwordOk) {
        recordFailure(key, "login", "password");
        throw new ApiFailure("unauthorized", invalidLoginMessage);
      }
      const secret = box.open(stored.totpSecret);
      if (!secret) {
        recordFailure(key, "login", "secret-unreadable");
        throw new ApiFailure("unauthorized", invalidLoginMessage);
      }
      // 비밀번호 검증을 기다리는 사이 다른 요청이 구간을 썼을 수 있으므로 조건부로 기록한다.
      const step = verifyTotp(
        secret,
        body.code,
        deps.now(),
        stored.totpLastStep,
      );
      if (step === null || !consumeTotpStep(deps.db, step)) {
        recordFailure(key, "login", "code");
        throw new ApiFailure("unauthorized", invalidLoginMessage);
      }
      throttle.recordSuccess(key);
      log({ event: "login.success", clientKey: key });
      return c.json(startSession(c), 200);
    })
    .delete("/api/admin/session", (c) => {
      sessions.revoke(readSessionCookie(c, deps.nodeEnv));
      clearSessionCookie(c, deps.nodeEnv);
      return c.body(null, 204);
    })
    .post("/api/admin/credentials/password", async (c) => {
      const key = clientKey(c);
      ensureNotLocked(c, key);
      const body = await readBody(
        c,
        adminPasswordChangeBodySchema,
        "비밀번호를 확인해 주세요.",
      );
      const stored = readCredentials(deps.db);
      if (!stored) throw new ApiFailure("unauthorized");
      const currentOk = await hashing(c, () =>
        verifySecret(body.currentPassword, stored.passwordHash),
      );
      if (!currentOk) {
        recordFailure(key, "password-change", "password");
        throw new ApiFailure("forbidden", "현재 비밀번호가 맞지 않습니다.");
      }
      const passwordHash = await hashing(c, () =>
        hashSecret(body.newPassword, scryptCost),
      );
      updatePassword(deps.db, {
        passwordHash,
        now: deps.now(),
        clientKey: key,
      });
      throttle.recordSuccess(key);
      // 다른 기기의 세션은 모두 끝내고 이 요청에만 새 세션을 준다.
      sessions.revokeAll();
      log({ event: "password.change", clientKey: key });
      return c.json(startSession(c), 200);
    })
    .post("/api/admin/credentials/totp/start", (c) => {
      const secret = generateTotpSecret();
      const ticket = enrollments.issue({
        purpose: "reenroll",
        secret,
        sessionKey: currentSessionKey(c),
      });
      return c.json(enrollmentBody(c, ticket, secret), 200);
    })
    .post("/api/admin/credentials/totp/complete", async (c) => {
      const key = clientKey(c);
      ensureNotLocked(c, key);
      const body = await readBody(
        c,
        adminTotpReenrollBodySchema,
        "인증 코드를 확인해 주세요.",
      );
      const secret = enrollments.find(
        body.ticket,
        "reenroll",
        currentSessionKey(c),
      );
      if (!secret) {
        throw validation("등록 시간이 지났습니다. 처음부터 다시 해 주세요.");
      }
      const stored = readCredentials(deps.db);
      if (!stored || !box) throw new ApiFailure("unauthorized");
      const now = deps.now();
      const current = box.open(stored.totpSecret);
      const currentStep = current
        ? verifyTotp(current, body.currentCode, now, stored.totpLastStep)
        : null;
      if (currentStep === null) {
        recordFailure(key, "totp-reenroll", "code");
        throw new ApiFailure("forbidden", "현재 인증 코드가 맞지 않습니다.");
      }
      const newStep = verifyTotp(secret, body.newCode, now, -1);
      if (newStep === null) {
        throw validation(
          "새 인증 코드가 맞지 않습니다. 새로 등록한 앱의 코드를 입력해 주세요.",
        );
      }
      const replaced = replaceTotp(deps.db, {
        totpSecret: box.seal(secret),
        currentStep,
        newStep,
        now,
        clientKey: key,
      });
      if (!replaced) {
        recordFailure(key, "totp-reenroll", "code");
        throw new ApiFailure("forbidden", "현재 인증 코드가 맞지 않습니다.");
      }
      enrollments.consume(body.ticket);
      throttle.recordSuccess(key);
      log({ event: "totp.reenroll", clientKey: key });
      return c.body(null, 204);
    })
    .get("/api/admin/resources/:kind", (c) => {
      const adapter = adapterFor(c);
      const query = adminListQuerySchema.safeParse(c.req.query());
      if (!query.success) {
        throw validation(
          query.error.issues[0]?.message ?? "검색 조건을 확인해 주세요.",
        );
      }
      return c.json(adapter.list(query.data), 200);
    })
    .delete("/api/admin/resources/:kind/:id", async (c) => {
      const adapter = adapterFor(c);
      const id = resourceIdSchema.safeParse(c.req.param("id"));
      if (!id.success) throw validation("대상 식별자가 올바르지 않습니다.");
      const key = clientKey(c);
      adapter.remove(id.data, { clientKey: key });
      log({
        event: "resource.delete",
        clientKey: key,
        kind: adapter.kind,
        id: id.data,
      });
      const body: AdminDeleteResponse = {
        kind: adapter.kind,
        id: id.data,
        disconnected: await adapter.disconnect(id.data),
      };
      return c.json(body, 200);
    })
    .get("/api/admin/stats", async (c) => {
      const now = deps.now();
      const body: AdminStatsResponse = {
        timeZone: "Asia/Seoul",
        kinds: { room: adapters.room.usage(now) },
        realtime: await deps.realtime.stats(),
      };
      return c.json(body, 200);
    });
}
