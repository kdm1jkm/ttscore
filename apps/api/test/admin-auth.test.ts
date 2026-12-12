import assert from "node:assert/strict";
import { afterEach, describe, test } from "node:test";
import { apiErrorSchema } from "@ttscore/protocol/errors";
import {
  adminEnrollmentSchema,
  adminSessionResponseSchema,
  adminSessionStateSchema,
} from "@ttscore/protocol/http/admin";
import { createHashLimiter } from "../src/admin/password.ts";
import type { AdminLogEvent } from "../src/admin/routes.ts";
import { base32Decode } from "../src/admin/totp.ts";
import { createApp } from "../src/app.ts";
import {
  adminOrigin,
  adminPassword,
  adminToken,
  cookieOf,
  setUpAdmin,
  testScryptCost,
  totpCode,
} from "./admin-helpers.ts";
import {
  createRecordingNotifier,
  createTestContext,
  internalToken,
  readJson,
  type TestContext,
} from "./helpers.ts";

const minuteMs = 60 * 1000;
const stepMs = 30 * 1000;

type Harness = TestContext & {
  clock: { now: number };
  logs: AdminLogEvent[];
  /** 같은 출처(Origin) 브라우저처럼 쿠키를 들고 요청한다. */
  admin(
    method: string,
    path: string,
    options?: { body?: unknown; cookie?: string },
  ): Promise<Response>;
  state(cookie?: string): Promise<string>;
  setUp(): Promise<{ cookie: string; secret: Buffer }>;
  login(
    secret: Buffer,
    options?: { password?: string; code?: string },
  ): Promise<{ response: Response; cookie?: string }>;
  auditActions(): string[];
};

function harness(
  config: { adminToken?: string; nodeEnv?: string } = { adminToken },
  admin: { hashLimiter?: ReturnType<typeof createHashLimiter> } = {},
): Harness {
  const clock = { now: Date.parse("2026-12-12T03:00:00Z") };
  const logs: AdminLogEvent[] = [];
  const ctx = createTestContext({
    now: () => clock.now,
    config: {
      adminToken: config.adminToken,
      ...(config.nodeEnv ? { nodeEnv: config.nodeEnv } : {}),
    },
    admin: {
      log: (entry) => void logs.push(entry),
      scryptCost: testScryptCost,
      ...admin,
    },
  });
  async function request(
    method: string,
    path: string,
    options: { body?: unknown; cookie?: string } = {},
  ) {
    return ctx.request(method, path, options.body, {
      origin: adminOrigin,
      ...(options.cookie ? { cookie: options.cookie } : {}),
    });
  }
  async function state(cookie?: string) {
    const response = await request("GET", "/api/admin/session", { cookie });
    assert.equal(response.status, 200);
    return adminSessionStateSchema.parse(await response.json()).state;
  }
  async function setUp() {
    const result = await setUpAdmin(ctx, clock.now);
    return { cookie: result.cookie, secret: result.secret };
  }
  async function login(
    secret: Buffer,
    options: { password?: string; code?: string } = {},
  ) {
    const response = await request("POST", "/api/admin/session", {
      body: {
        password: options.password ?? adminPassword,
        code: options.code ?? totpCode(secret, clock.now),
      },
    });
    return { response, cookie: cookieOf(response) };
  }
  function auditActions() {
    return ctx.handle.sqlite
      .prepare("SELECT action FROM admin_audit_log ORDER BY id")
      .all()
      .map((row) => (row as { action: string }).action);
  }
  return Object.assign(ctx, {
    clock,
    logs,
    admin: request,
    state,
    setUp,
    login,
    auditActions,
  });
}

async function errorOf(response: Response) {
  return apiErrorSchema.parse(await readJson(response)).error;
}

const protectedRoutes: [string, string][] = [
  ["GET", "/api/admin/resources/room"],
  ["DELETE", "/api/admin/resources/room/0190f000-0000-7000-8000-000000000001"],
  ["GET", "/api/admin/stats"],
  ["POST", "/api/admin/credentials/password"],
  ["POST", "/api/admin/credentials/totp/start"],
  ["POST", "/api/admin/credentials/totp/complete"],
  ["GET", "/api/admin/unknown"],
];

describe("admin API / authentication", () => {
  let ctx: Harness | undefined;
  afterEach(() => ctx?.cleanup());

  test("rejects every protected route without a session and leaks no data", async () => {
    ctx = harness();
    for (const [method, path] of protectedRoutes) {
      const response = await ctx.admin(method, path);
      assert.equal(response.status, 401, `${method} ${path}`);
      assert.equal((await errorOf(response)).code, "unauthorized");
      assert.equal(response.headers.get("cache-control"), "no-store");
      assert.equal(response.headers.get("x-robots-tag"), "noindex, nofollow");
    }
    assert.equal(await ctx.state(), "setup");
  });

  test("first setup needs the token, a password, and a confirmed authenticator", async () => {
    ctx = harness();
    const wrongToken = await ctx.admin("POST", "/api/admin/setup/start", {
      body: { token: "wrong-token" },
    });
    assert.equal(wrongToken.status, 401);

    const start = await ctx.admin("POST", "/api/admin/setup/start", {
      body: { token: adminToken },
    });
    assert.equal(start.status, 200);
    const enrollment = adminEnrollmentSchema.parse(await start.json());
    assert.match(
      enrollment.otpauthUri,
      /^otpauth:\/\/totp\/TTScore:localhost\?/,
    );
    assert.match(enrollment.otpauthUri, /issuer=TTScore/);
    assert.match(
      enrollment.otpauthUri,
      new RegExp(`secret=${enrollment.secret}`),
    );
    const secret = base32Decode(enrollment.secret);
    const complete = (body: Record<string, string>) =>
      ctx?.admin("POST", "/api/admin/setup/complete", {
        body: { ticket: enrollment.ticket, ...body },
      }) as Promise<Response>;

    const shortPassword = await complete({
      password: "short",
      code: totpCode(secret, ctx.clock.now),
    });
    assert.equal(shortPassword.status, 400);
    assert.match((await errorOf(shortPassword)).message, /12자 이상/);

    const wrongCode = await complete({
      password: adminPassword,
      code: totpCode(secret, ctx.clock.now + 10 * stepMs),
    });
    assert.equal(wrongCode.status, 400);
    assert.equal(await ctx.state(), "setup", "nothing is stored before both");
    assert.deepEqual(ctx.auditActions(), []);

    const done = await complete({
      password: adminPassword,
      code: totpCode(secret, ctx.clock.now),
    });
    assert.equal(done.status, 200);
    const session = adminSessionResponseSchema.parse(await done.json());
    assert.equal(session.expiresAt, ctx.clock.now + 12 * 60 * minuteMs);
    const cookie = cookieOf(done);
    const setCookie = done.headers.get("set-cookie") ?? "";
    assert.match(setCookie, /HttpOnly/);
    assert.match(setCookie, /SameSite=Strict/);
    assert.equal(await ctx.state(cookie), "authenticated");
    assert.equal(await ctx.state(), "login");
    assert.deepEqual(ctx.auditActions(), ["admin.setup"]);

    const row = ctx.handle.sqlite
      .prepare("SELECT * FROM admin_credentials")
      .get() as Record<string, string>;
    assert.match(row.password_hash ?? "", /^scrypt\$10\$8\$1\$/);
    assert.match(row.totp_secret ?? "", /^v1\./);
    assert.match(row.token_fingerprint ?? "", /^scrypt\$/);
    const stored = JSON.stringify(row);
    for (const plain of [adminPassword, adminToken, enrollment.secret]) {
      assert.ok(!stored.includes(plain), "no plaintext secret in SQLite");
    }
    const logged = JSON.stringify(ctx.logs);
    for (const plain of [adminPassword, adminToken, "wrong-token"]) {
      assert.ok(!logged.includes(plain), "no secret value in logs");
    }

    const reuse = await complete({
      password: adminPassword,
      code: totpCode(secret, ctx.clock.now),
    });
    assert.equal(reuse.status, 400, "the ticket is single use");
  });

  test("the admin token is inert once setup is done", async () => {
    ctx = harness();
    await ctx.setUp();
    const start = await ctx.admin("POST", "/api/admin/setup/start", {
      body: { token: adminToken },
    });
    assert.equal(start.status, 409);
    const tokenLogin = await ctx.admin("POST", "/api/admin/session", {
      body: { token: adminToken },
    });
    assert.equal(tokenLogin.status, 400);
    assert.equal(cookieOf(tokenLogin), undefined);
  });

  test("logs in only with both the password and a fresh code", async () => {
    ctx = harness();
    const { secret } = await ctx.setUp();
    ctx.clock.now += stepMs;
    ctx.logs.length = 0;

    const wrongPassword = await ctx.login(secret, {
      password: "not the password",
    });
    const wrongCode = await ctx.login(secret, {
      code: totpCode(secret, ctx.clock.now + 5 * stepMs),
    });
    for (const response of [wrongPassword.response, wrongCode.response]) {
      assert.equal(response.status, 401);
      assert.equal(
        (await errorOf(response)).message,
        "비밀번호나 인증 코드가 올바르지 않습니다.",
      );
    }
    assert.deepEqual(
      ctx.logs.map((entry) =>
        entry.event === "auth.failure" ? entry.reason : entry.event,
      ),
      ["password", "code"],
    );

    const ok = await ctx.login(secret);
    assert.equal(ok.response.status, 200);
    assert.equal(await ctx.state(ok.cookie), "authenticated");

    const replay = await ctx.login(secret);
    assert.equal(replay.response.status, 401, "a used code is rejected");
    const previous = await ctx.login(secret, {
      code: totpCode(secret, ctx.clock.now - stepMs),
    });
    assert.equal(previous.response.status, 401, "an older code is rejected");

    ctx.clock.now += stepMs;
    const next = await ctx.login(secret);
    assert.equal(next.response.status, 200);
  });

  test("uses a __Host- secure cookie in production", async () => {
    ctx = harness({ adminToken, nodeEnv: "production" });
    const { cookie } = await ctx.setUp();
    assert.match(cookie, /^__Host-ttscore-admin=/);
    assert.equal(await ctx.state(cookie), "authenticated");
  });

  test("disables setup and login when ADMIN_TOKEN is not configured", async () => {
    ctx = harness({ adminToken: undefined });
    assert.equal(await ctx.state(), "disabled");
    for (const token of [adminToken, internalToken]) {
      const response = await ctx.admin("POST", "/api/admin/setup/start", {
        body: { token },
      });
      assert.equal(response.status, 401);
    }
    const login = await ctx.admin("POST", "/api/admin/session", {
      body: { password: adminPassword, code: "000000" },
    });
    assert.equal(login.status, 401);
  });

  test("locks an origin after five failures until the lock expires", async () => {
    ctx = harness();
    const { secret } = await ctx.setUp();
    for (let attempt = 0; attempt < 5; attempt += 1) {
      const { response } = await ctx.login(secret, { password: "wrong one" });
      assert.equal(response.status, 401);
    }
    const locked = await ctx.login(secret);
    assert.equal(locked.response.status, 429);
    assert.equal(locked.response.headers.get("retry-after"), "900");
    assert.equal(locked.cookie, undefined);
    assert.ok(ctx.logs.some((entry) => entry.event === "auth.locked"));

    ctx.clock.now += 15 * minuteMs;
    const unlocked = await ctx.login(secret);
    assert.equal(unlocked.response.status, 200);
  });

  test("rejects password checks beyond the verification queue", async () => {
    ctx = harness(
      { adminToken },
      { hashLimiter: createHashLimiter({ concurrency: 1, queue: 0 }) },
    );
    const { secret } = await ctx.setUp();
    const [first, second] = await Promise.all([
      ctx.login(secret, { password: "wrong one" }),
      ctx.login(secret, { password: "wrong two" }),
    ]);
    assert.deepEqual(
      [first.response.status, second.response.status].sort(),
      [401, 429],
    );
  });

  test("changing the admin token resets credentials at startup", async () => {
    ctx = harness();
    await ctx.setUp();
    const restart = (token: string | undefined) => {
      const logs: AdminLogEvent[] = [];
      const app = createApp({
        db: ctx?.handle.db as TestContext["handle"]["db"],
        notifier: createRecordingNotifier(),
        rateLimit: false,
        now: () => ctx?.clock.now ?? 0,
        config: { nodeEnv: "test", internalToken, adminToken: token },
        admin: { log: (entry) => void logs.push(entry) },
      });
      return { app, logs };
    };
    const stateOf = async (app: ReturnType<typeof createApp>) =>
      adminSessionStateSchema.parse(
        await (await app.request("http://localhost/api/admin/session")).json(),
      ).state;

    const same = restart(adminToken);
    assert.equal(await stateOf(same.app), "login");
    assert.deepEqual(same.logs, []);

    const missing = restart(undefined);
    assert.equal(await stateOf(missing.app), "disabled");
    assert.deepEqual(ctx.auditActions(), ["admin.setup"], "nothing is wiped");

    const rotated = restart("rotated-admin-token-fedcba9876543210");
    assert.equal(await stateOf(rotated.app), "setup");
    assert.deepEqual(rotated.logs, [{ event: "credentials.reset" }]);
    assert.deepEqual(ctx.auditActions(), ["admin.setup", "admin.reset"]);
    const reset = ctx.handle.sqlite
      .prepare("SELECT client_key FROM admin_audit_log WHERE action = ?")
      .get("admin.reset") as { client_key: string };
    assert.equal(reset.client_key, "system");
    const rows = ctx.handle.sqlite
      .prepare("SELECT count(*) AS n FROM admin_credentials")
      .get() as { n: number };
    assert.equal(rows.n, 0);
  });

  test("changing the password ends every other session", async () => {
    ctx = harness();
    const { cookie: first, secret } = await ctx.setUp();
    ctx.clock.now += stepMs;
    const { cookie: second } = await ctx.login(secret);
    assert.ok(second);

    const wrong = await ctx.admin("POST", "/api/admin/credentials/password", {
      cookie: first,
      body: { currentPassword: "not it", newPassword: "a brand new password" },
    });
    assert.equal(wrong.status, 403);
    assert.equal(
      (await errorOf(wrong)).message,
      "현재 비밀번호가 맞지 않습니다.",
    );
    const short = await ctx.admin("POST", "/api/admin/credentials/password", {
      cookie: first,
      body: { currentPassword: adminPassword, newPassword: "short" },
    });
    assert.equal(short.status, 400);

    const changed = await ctx.admin("POST", "/api/admin/credentials/password", {
      cookie: first,
      body: {
        currentPassword: adminPassword,
        newPassword: "a brand new password",
      },
    });
    assert.equal(changed.status, 200);
    const renewed = cookieOf(changed);
    assert.equal(await ctx.state(renewed), "authenticated");
    assert.equal(await ctx.state(first), "login");
    assert.equal(await ctx.state(second), "login");

    ctx.clock.now += stepMs;
    const oldPassword = await ctx.login(secret);
    assert.equal(oldPassword.response.status, 401);
    const newPassword = await ctx.login(secret, {
      password: "a brand new password",
    });
    assert.equal(newPassword.response.status, 200);
    assert.deepEqual(ctx.auditActions(), [
      "admin.setup",
      "admin.password-change",
    ]);
  });

  test("re-enrolling the authenticator needs the current code", async () => {
    ctx = harness();
    const { cookie, secret } = await ctx.setUp();
    ctx.clock.now += stepMs;
    const start = await ctx.admin("POST", "/api/admin/credentials/totp/start", {
      cookie,
    });
    assert.equal(start.status, 200);
    const enrollment = adminEnrollmentSchema.parse(await start.json());
    const next = base32Decode(enrollment.secret);
    const complete = (body: Record<string, string>, sessionCookie = cookie) =>
      ctx?.admin("POST", "/api/admin/credentials/totp/complete", {
        cookie: sessionCookie,
        body: { ticket: enrollment.ticket, ...body },
      }) as Promise<Response>;

    const wrongCurrent = await complete({
      currentCode: totpCode(secret, ctx.clock.now + 5 * stepMs),
      newCode: totpCode(next, ctx.clock.now),
    });
    assert.equal(wrongCurrent.status, 403);
    const wrongNew = await complete({
      currentCode: totpCode(secret, ctx.clock.now),
      newCode: totpCode(next, ctx.clock.now + 5 * stepMs),
    });
    assert.equal(wrongNew.status, 400);

    const other = await ctx.login(secret);
    assert.equal(other.response.status, 200);
    ctx.clock.now += stepMs;
    const foreign = await complete(
      {
        currentCode: totpCode(secret, ctx.clock.now),
        newCode: totpCode(next, ctx.clock.now),
      },
      other.cookie,
    );
    assert.equal(foreign.status, 400, "tickets belong to their session");

    const done = await complete({
      currentCode: totpCode(secret, ctx.clock.now),
      newCode: totpCode(next, ctx.clock.now),
    });
    assert.equal(done.status, 204);
    assert.deepEqual(ctx.auditActions(), [
      "admin.setup",
      "admin.totp-reenroll",
    ]);

    ctx.clock.now += stepMs;
    assert.equal((await ctx.login(secret)).response.status, 401);
    assert.equal((await ctx.login(next)).response.status, 200);
  });

  test("expires sessions after one idle hour or twelve hours in total", async () => {
    ctx = harness();
    const { cookie: idle, secret } = await ctx.setUp();
    ctx.clock.now += 59 * minuteMs;
    assert.equal(await ctx.state(idle), "authenticated");
    ctx.clock.now += 60 * minuteMs;
    assert.equal(await ctx.state(idle), "login");

    const busy = await ctx.login(secret);
    assert.equal(busy.response.status, 200);
    for (let elapsed = 0; elapsed < 12 * 60; elapsed += 50) {
      ctx.clock.now += 50 * minuteMs;
      const state: string = await ctx.state(busy.cookie);
      assert.equal(state, elapsed + 50 < 12 * 60 ? "authenticated" : "login");
    }
  });

  test("logout ends the session immediately", async () => {
    ctx = harness();
    const { cookie } = await ctx.setUp();
    const logout = await ctx.admin("DELETE", "/api/admin/session", { cookie });
    assert.equal(logout.status, 204);
    assert.match(logout.headers.get("set-cookie") ?? "", /Max-Age=0/);
    const after = await ctx.admin("GET", "/api/admin/stats", { cookie });
    assert.equal(after.status, 401);
  });

  test("rejects state-changing requests from another or missing origin", async () => {
    ctx = harness();
    const { cookie } = await ctx.setUp();
    const deletePath =
      "/api/admin/resources/room/0190f000-0000-7000-8000-000000000001";
    for (const headers of [
      { origin: "https://evil.example" },
      { origin: "" },
    ]) {
      for (const [method, path, body] of [
        ["DELETE", deletePath, undefined],
        ["DELETE", "/api/admin/session", undefined],
        ["POST", "/api/admin/session", { password: "x", code: "000000" }],
        ["POST", "/api/admin/setup/start", { token: adminToken }],
        [
          "POST",
          "/api/admin/credentials/password",
          { currentPassword: adminPassword, newPassword: "another password" },
        ],
        ["POST", "/api/admin/credentials/totp/start", undefined],
      ] as const) {
        const response = await ctx.request(method, path, body, {
          cookie,
          ...headers,
        });
        assert.equal(response.status, 403, `${method} ${path}`);
        assert.equal((await errorOf(response)).code, "forbidden");
      }
    }
    assert.equal(await ctx.state(cookie), "authenticated");
  });

  test("serves the admin shell with noindex and no-store", async () => {
    ctx = harness();
    const response = await ctx.request("GET", "/admin");
    assert.equal(response.status, 200);
    assert.equal(response.headers.get("cache-control"), "no-store");
    assert.match(await response.text(), /noindex,nofollow/);
  });
});
