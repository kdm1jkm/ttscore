import { zValidator } from "@hono/zod-validator";
import type { ApiError } from "@ttscore/protocol/errors";
import { eventsAndCompetitionsEnabled as defaultEventsAndCompetitionsEnabled } from "@ttscore/protocol/feature-flags";
import {
  competitionAdvanceBodySchema,
  competitionDslBodySchema,
  competitionEntriesBodySchema,
  competitionRenameBodySchema,
  competitionStartBodySchema,
  createCompetitionBodySchema,
} from "@ttscore/protocol/http/competitions";
import {
  createEventBodySchema,
  createEventCompetitionBodySchema,
  reorderEventCompetitionBodySchema,
  updateEventNameBodySchema,
} from "@ttscore/protocol/http/events";
import {
  accessResolveBodySchema,
  internalLiveFlushBodySchema,
  internalRoomCommandBodySchema,
} from "@ttscore/protocol/http/internal";
import { createRoomBodySchema } from "@ttscore/protocol/http/rooms";
import type { VersionResponse } from "@ttscore/protocol/http/version";
import { sql } from "drizzle-orm";
import { type Context, Hono, type MiddlewareHandler } from "hono";
import { bodyLimit } from "hono/body-limit";
import type { ZodType } from "zod";
import {
  type RealtimeAdminClient,
  unavailableRealtimeAdmin,
} from "./admin/realtime-client.ts";
import { type AdminRoutesDeps, createAdminRoutes } from "./admin/routes.ts";
import type { BackupScheduler } from "./backup/scheduler.ts";
import type { ApiConfig } from "./config.ts";
import type { Db } from "./db/client.ts";
import { ApiFailure, apiErrorBody, toApiFailure } from "./errors.ts";
import { internalAuth } from "./middleware/auth.ts";
import {
  createRateLimiter,
  type RateLimiter,
  type RateLimiterOptions,
} from "./middleware/rate-limit.ts";
import { type Notifier, noopNotifier } from "./notify.ts";
import { securityHeaders } from "./og/csp.ts";
import { createShellRenderer } from "./og/shell.ts";
import { requestOrigin } from "./origin.ts";
import type { ReleaseTagResolver } from "./release-tag.ts";
import { createServices, type Services } from "./services.ts";
import { readStaticFile } from "./static.ts";

export type AppDeps = {
  db: Db;
  /** 행사·대회 무효화 알림. 테스트는 기록용 구현을 주입한다. */
  notifier?: Notifier;
  config?: Partial<
    Pick<
      ApiConfig,
      "nodeEnv" | "webDist" | "internalToken" | "adminToken" | "trustProxy"
    >
  >;
  /** false면 rate limit을 끈다. */
  rateLimit?: RateLimiterOptions | false;
  backup?: Pick<BackupScheduler, "runNow" | "lastBackupAt">;
  now?: () => number;
  onAutoAdvanceError?: (error: unknown) => void;
  eventsAndCompetitionsEnabled?: boolean;
  /** 배포된 커밋의 릴리스 태그 조회. 없으면 항상 null을 응답한다. */
  releaseTag?: ReleaseTagResolver;
  /** 관리 패널이 실시간 서버에 접속 종료·현황을 묻는 클라이언트. 없으면 항상 실패로 본다. */
  realtimeAdmin?: RealtimeAdminClient;
  /** 관리 패널 세션·잠금·등록·해시 비용·기록 구현 교체(테스트용). */
  admin?: Partial<
    Pick<
      AdminRoutesDeps,
      | "sessions"
      | "throttle"
      | "enrollments"
      | "hashLimiter"
      | "scryptCost"
      | "log"
    >
  >;
};

type AppContext = {
  db: Db;
  services: Services;
  limiter: RateLimiter;
  config: NonNullable<AppDeps["config"]>;
  trustProxy: boolean;
  backup?: AppDeps["backup"];
  eventsAndCompetitionsEnabled: boolean;
  releaseTag: ReleaseTagResolver;
};

const maximumBodyBytes = 1024 * 1024;

/** zod 검증 실패를 apiErrorSchema 400 응답으로 바꾼다. */
function json<T extends ZodType>(schema: T) {
  return zValidator("json", schema, (result, c) => {
    if (!result.success) {
      const issue = result.error.issues[0];
      const body: ApiError = {
        error: {
          code: "validation",
          message: issue?.message
            ? `요청 내용을 확인해 주세요. (${issue.path.join(".") || "body"}: ${issue.message})`
            : "요청 내용을 확인해 주세요.",
        },
      };
      return c.json(body, 400);
    }
  });
}

function codeParam(c: Context) {
  return c.req.param("code");
}

function createContext(deps: AppDeps): AppContext {
  const config = deps.config ?? {};
  const trustProxy = config.trustProxy ?? false;
  return {
    db: deps.db,
    services: createServices({
      db: deps.db,
      notifier: deps.notifier ?? noopNotifier,
      now: deps.now,
      onAutoAdvanceError: deps.onAutoAdvanceError,
    }),
    limiter: createRateLimiter(
      deps.rateLimit === false
        ? { enabled: false }
        : { trustProxy, ...deps.rateLimit },
    ),
    config,
    trustProxy,
    backup: deps.backup,
    eventsAndCompetitionsEnabled:
      deps.eventsAndCompetitionsEnabled ?? defaultEventsAndCompetitionsEnabled,
    releaseTag: deps.releaseTag ?? (async () => null),
  };
}

/** 공개 HTTP API. 모든 성공 응답은 명시한 status로 Hono RPC 타입을 만든다. */
export function createPublicRoutes(ctx: AppContext) {
  const { services, limiter } = ctx;
  const { rooms, events, competitions } = services;
  const guardEventsAndCompetitions: MiddlewareHandler = async (_c, next) => {
    if (!ctx.eventsAndCompetitionsEnabled) {
      throw new ApiFailure("not_found", "API 경로를 찾을 수 없습니다.");
    }
    await next();
  };
  return new Hono()
    .get("/health", (c) => {
      const lastBackupAt = ctx.backup?.lastBackupAt() ?? null;
      try {
        ctx.db.get(sql`select 1`);
        return c.json(
          { status: "ok" as const, db: "ok" as const, lastBackupAt },
          200,
        );
      } catch {
        return c.json(
          { status: "error" as const, db: "error" as const, lastBackupAt },
          503,
        );
      }
    })
    .get("/api/version", async (c) => {
      const body: VersionResponse = { tag: await ctx.releaseTag() };
      return c.json(body, 200);
    })
    .post(
      "/api/rooms",
      limiter.middleware("room:create"),
      json(createRoomBodySchema),
      (c) => c.json(rooms.createRoom(c.req.valid("json")), 201),
    )
    .get("/api/rooms/:code", (c) =>
      c.json(
        rooms.getRoomBootstrap(
          c.req.param("code"),
          requestOrigin(c.req.raw, ctx.trustProxy),
        ),
        200,
      ),
    )
    .post(
      "/api/events",
      guardEventsAndCompetitions,
      limiter.middleware("resource:create"),
      json(createEventBodySchema),
      (c) => c.json(events.createEvent(c.req.valid("json").name), 201),
    )
    .get("/api/events/:code", (c) =>
      c.json(events.getEventPageModel(c.req.param("code")), 200),
    )
    .patch(
      "/api/events/:code",
      guardEventsAndCompetitions,
      limiter.middleware("resource:event-write", codeParam),
      json(updateEventNameBodySchema),
      (c) => {
        const body = c.req.valid("json");
        return c.json(
          events.updateEventName(
            c.req.param("code"),
            body.expectedRevision,
            body.name,
          ),
          200,
        );
      },
    )
    .post(
      "/api/events/:code/competitions",
      guardEventsAndCompetitions,
      limiter.middleware("resource:event-create", codeParam),
      json(createEventCompetitionBodySchema),
      (c) =>
        c.json(
          events.createEventCompetition(
            c.req.param("code"),
            c.req.valid("json").name,
          ),
          201,
        ),
    )
    .post(
      "/api/events/:code/competitions/reorder",
      guardEventsAndCompetitions,
      limiter.middleware("resource:event-write", codeParam),
      json(reorderEventCompetitionBodySchema),
      (c) =>
        c.json(
          events.reorderEventCompetition(
            c.req.param("code"),
            c.req.valid("json"),
          ),
          200,
        ),
    )
    .post(
      "/api/competitions",
      guardEventsAndCompetitions,
      limiter.middleware("resource:create"),
      json(createCompetitionBodySchema),
      (c) =>
        c.json(
          competitions.createStandaloneCompetition(c.req.valid("json").name),
          201,
        ),
    )
    .get("/api/competitions/:code", (c) =>
      c.json(competitions.getCompetitionPageModel(c.req.param("code")), 200),
    )
    .patch(
      "/api/competitions/:code",
      guardEventsAndCompetitions,
      limiter.middleware("resource:competition-name", codeParam),
      json(competitionRenameBodySchema),
      (c) => {
        const body = c.req.valid("json");
        return c.json(
          competitions.renameCompetition(
            c.req.param("code"),
            body.expectedRevision,
            body.name,
          ),
          200,
        );
      },
    )
    .put(
      "/api/competitions/:code/dsl",
      guardEventsAndCompetitions,
      limiter.middleware("resource:competition-dsl", codeParam),
      json(competitionDslBodySchema),
      (c) => {
        const body = c.req.valid("json");
        return c.json(
          competitions.saveCompetitionDsl(
            c.req.param("code"),
            body.expectedRevision,
            body.dslText,
          ),
          200,
        );
      },
    )
    .post(
      "/api/competitions/:code/dsl/compile",
      guardEventsAndCompetitions,
      limiter.middleware("resource:competition-compile", codeParam),
      json(competitionDslBodySchema),
      (c) => {
        const body = c.req.valid("json");
        return c.json(
          competitions.compileCompetitionDsl(
            c.req.param("code"),
            body.expectedRevision,
            body.dslText,
          ),
          200,
        );
      },
    )
    .put(
      "/api/competitions/:code/entries",
      guardEventsAndCompetitions,
      limiter.middleware("resource:competition-entries", codeParam),
      json(competitionEntriesBodySchema),
      (c) => {
        const body = c.req.valid("json");
        return c.json(
          competitions.saveCompetitionEntries(
            c.req.param("code"),
            body.expectedRevision,
            body.entriesText,
          ),
          200,
        );
      },
    )
    .post(
      "/api/competitions/:code/start",
      guardEventsAndCompetitions,
      limiter.middleware("resource:competition-start", codeParam),
      json(competitionStartBodySchema),
      (c) =>
        c.json(
          competitions.startCompetition(
            c.req.param("code"),
            c.req.valid("json").expectedRevision,
          ),
          200,
        ),
    )
    .post(
      "/api/competitions/:code/nodes/:nodeKey/advance",
      guardEventsAndCompetitions,
      limiter.middleware("resource:competition-advance", codeParam),
      json(competitionAdvanceBodySchema),
      (c) => {
        const body = c.req.valid("json");
        return c.json(
          competitions.advanceCompetitionByCode(
            c.req.param("code"),
            c.req.param("nodeKey"),
            body.expectedRevision,
            body.roomRevision,
          ),
          200,
        );
      },
    );
}

/** realtime 서버 전용 내부 API(bearer token). */
export function createInternalRoutes(ctx: AppContext) {
  const { services } = ctx;
  return new Hono()
    .use(
      "/internal/*",
      internalAuth({
        internalToken: ctx.config.internalToken,
        adminToken: ctx.config.adminToken,
      }),
    )
    .post("/internal/access/resolve", json(accessResolveBodySchema), (c) =>
      c.json(services.resolveAccess(c.req.valid("json").code), 200),
    )
    .get("/internal/rooms/:roomId/state", (c) =>
      c.json(services.rooms.getInternalRoomState(c.req.param("roomId")), 200),
    )
    .post(
      "/internal/rooms/:roomId/commands",
      json(internalRoomCommandBodySchema),
      (c) =>
        c.json(
          services.rooms.executeInternalRoomCommand(
            c.req.param("roomId"),
            c.req.valid("json"),
          ),
          200,
        ),
    )
    .put(
      "/internal/rooms/:roomId/live",
      json(internalLiveFlushBodySchema),
      (c) =>
        c.json(
          services.rooms.flushInternalLive(
            c.req.param("roomId"),
            c.req.valid("json"),
          ),
          200,
        ),
    )
    .post("/internal/admin/backup", async (c) => {
      if (!ctx.backup) {
        throw new ApiFailure("internal", "백업이 설정되지 않았습니다.", {
          status: 503,
        });
      }
      const result = await ctx.backup.runNow();
      return c.json(result, 200);
    });
}

function errorResponse(c: Context, error: unknown) {
  const failure = toApiFailure(error);
  if (failure.code === "internal" && failure.status === 500) {
    console.error("API 요청 처리 실패", error);
  }
  const body = apiErrorBody(failure);
  // internal room command CAS 실패는 actor가 다시 hydrate하도록 현재 revision을 함께 준다.
  const payload =
    failure.revision === undefined
      ? body
      : { ...body, code: failure.code, revision: failure.revision };
  return c.json(payload, failure.status);
}

/**
 * 전체 앱: 공개 API, 내부 API, 정적 자산, SPA HTML shell(OG 메타 + CSP nonce).
 * 테스트는 임시 SQLite와 기록용 notifier를 주입해 `app.request(...)`로 호출한다.
 */
export function createApp(deps: AppDeps) {
  const ctx = createContext(deps);
  const nodeEnv = ctx.config.nodeEnv ?? "development";
  const headers = securityHeaders(nodeEnv);
  const webDist = ctx.config.webDist ?? "";
  const shell = createShellRenderer({
    webDist,
    nodeEnv,
    eventsAndCompetitionsEnabled: ctx.eventsAndCompetitionsEnabled,
  });

  const app = new Hono()
    .use("*", async (c, next) => {
      await next();
      for (const [name, value] of Object.entries(headers)) {
        c.res.headers.set(name, value);
      }
    })
    .use("/api/*", bodyLimit({ maxSize: maximumBodyBytes }))
    .use("/internal/*", bodyLimit({ maxSize: maximumBodyBytes }))
    .route("/", createPublicRoutes(ctx))
    .route("/", createInternalRoutes(ctx))
    .route(
      "/",
      createAdminRoutes({
        db: ctx.db,
        adminToken: ctx.config.adminToken,
        nodeEnv,
        trustProxy: ctx.trustProxy,
        now: deps.now ?? Date.now,
        clientKey: (requestHeaders) => ctx.limiter.clientKey(requestHeaders),
        realtime: deps.realtimeAdmin ?? unavailableRealtimeAdmin,
        ...deps.admin,
      }),
    );

  app.onError((error, c) => errorResponse(c, error));

  const serveStatic = (cacheControl: string) => (c: Context) => {
    const file = webDist ? readStaticFile(webDist, c.req.path) : null;
    if (!file) return c.text("Not Found", 404);
    c.header("Content-Type", file.contentType);
    c.header("Cache-Control", cacheControl);
    return c.body(new Uint8Array(file.body), 200);
  };
  app.get("/assets/*", serveStatic("public, max-age=31536000, immutable"));
  app.get("/fonts/*", serveStatic("public, max-age=604800"));
  app.get("/favicon.ico", serveStatic("public, max-age=86400"));
  app.all("/assets/*", (c) => c.text("Not Found", 404));
  app.all("/api/*", (c) =>
    errorResponse(
      c,
      new ApiFailure("not_found", "API 경로를 찾을 수 없습니다."),
    ),
  );
  app.all("/internal/*", (c) =>
    errorResponse(
      c,
      new ApiFailure("not_found", "API 경로를 찾을 수 없습니다."),
    ),
  );
  app.get("*", (c) => {
    const rendered = shell.render({
      ex: ctx.db,
      pathname: c.req.path,
      origin: requestOrigin(c.req.raw, ctx.trustProxy),
    });
    c.header("Content-Security-Policy", rendered.csp);
    c.header("Cache-Control", "no-store");
    return c.html(rendered.html, rendered.status);
  });
  app.notFound((c) => c.text("Not Found", 404));

  return app;
}

export type AppType = ReturnType<typeof createApp>;
export type PublicApiType = ReturnType<typeof createPublicRoutes>;
export type InternalApiType = ReturnType<typeof createInternalRoutes>;
