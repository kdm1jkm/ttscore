import { createHash, timingSafeEqual } from "node:crypto";
import {
  createServer,
  type IncomingMessage,
  type Server,
  type ServerResponse,
} from "node:http";
import type { AddressInfo } from "node:net";
import type { Duplex } from "node:stream";
import {
  type internalEvictResponseSchema,
  internalNotifyBodySchema,
  type internalStatsResponseSchema,
} from "@ttscore/protocol/http/internal";
import { resourceIdSchema } from "@ttscore/protocol/primitives";
import {
  channelClientMessageSchema,
  type RoomClientMessage,
  roomClientMessageSchema,
} from "@ttscore/protocol/ws/client";
import { type RawData, type WebSocket, WebSocketServer } from "ws";
import type { z } from "zod";
import { type ApiClient, createApiClient } from "./api-client.ts";
import { InvalidationRegistry } from "./channels/registry.ts";
import { loadConfig, type RealtimeConfig } from "./config.ts";
import { Connection, consoleLogger, type Logger } from "./connection.ts";
import {
  type BucketKind,
  type ConnectionLimitOptions,
  IpConnectionLimiter,
} from "./rate-limit.ts";
import type { DeltaRingOptions } from "./room/delta-ring.ts";
import { RoomActorRegistry } from "./room/registry.ts";

export const subprotocol = "ttscore.v1";

export type RealtimeServerOptions = Partial<RealtimeConfig> & {
  /** 주입하면 apiInternalUrl/fetch 대신 쓴다. */
  api?: ApiClient;
  fetch?: typeof fetch;
  apiTimeoutMs?: number;
  maxSocketsPerIp?: number;
  limits?: ConnectionLimitOptions;
  heartbeatIntervalMs?: number;
  heartbeatTimeoutMs?: number;
  helloTimeoutMs?: number;
  shutdownDrainMs?: number;
  shutdownFlushMs?: number;
  retryDelaysMs?: readonly number[];
  delayedRetryMs?: number;
  ring?: DeltaRingOptions;
  log?: Logger;
};

type Route =
  | { kind: "room"; id: string }
  | { kind: "event"; id: string }
  | { kind: "competition"; id: string };

const maxNotifyBodyBytes = 64 * 1024;

export type RealtimeServer = ReturnType<typeof createRealtimeServer>;

/**
 * Layer 2 realtime 서버. HTTP(`/health`, `/internal/notify`)와 WebSocket
 * (`/rt/rooms/:roomId`, `/rt/events/:eventId`, `/rt/competitions/:competitionId`)을 처리한다.
 */
export function createRealtimeServer(options: RealtimeServerOptions = {}) {
  const defaults = loadConfig({});
  const config: RealtimeConfig = {
    ...defaults,
    ...Object.fromEntries(
      Object.entries(options).filter(
        ([key, value]) => key in defaults && value !== undefined,
      ),
    ),
  };
  const log = options.log ?? consoleLogger;
  const api =
    options.api ??
    createApiClient(
      config.apiInternalUrl,
      config.internalToken ?? "",
      options.fetch,
      { timeoutMs: options.apiTimeoutMs },
    );
  const channels = new InvalidationRegistry(api);
  const actors = new RoomActorRegistry({
    api,
    config,
    log,
    retryDelaysMs: options.retryDelaysMs,
    delayedRetryMs: options.delayedRetryMs,
    ring: options.ring,
    publishInvalidation(target, revision, fromRoomId) {
      const body = {
        resource: { kind: target.kind, id: target.id },
        revision,
        mutation: target.mutation,
      };
      channels.publish(body);
      if (target.mutation === "competition.room-advanced") {
        // 대회 진행으로 바뀌었을 수 있는 같은 대회의 다른 경기방을 다시 hydrate한다.
        actors.onNotify(body, fromRoomId);
      }
    },
  });
  const ipLimiter = new IpConnectionLimiter(options.maxSocketsPerIp ?? 20);
  const connections = new Set<Connection>();
  const helloTimeoutMs = options.helloTimeoutMs ?? 10_000;
  const heartbeatIntervalMs = options.heartbeatIntervalMs ?? 15_000;
  const heartbeatTimeoutMs = options.heartbeatTimeoutMs ?? 30_000;
  let shuttingDown = false;
  let shutdownPromise: Promise<void> | undefined;

  const wss = new WebSocketServer({
    noServer: true,
    maxPayload: 65_536,
    perMessageDeflate: false,
    handleProtocols: (protocols) =>
      protocols.has(subprotocol) ? subprotocol : false,
  });

  const server: Server = createServer((req, res) => {
    void handleHttp(req, res).catch((error) => {
      log.error("HTTP 요청 처리 실패", error);
      if (!res.headersSent) sendJson(res, 500, { error: "internal" });
      else res.end();
    });
  });

  async function handleHttp(req: IncomingMessage, res: ServerResponse) {
    const url = new URL(req.url ?? "/", "http://localhost");
    if (req.method === "GET" && url.pathname === "/health") {
      sendJson(res, 200, {
        status: "ok",
        actors: actors.size,
        sockets: connections.size,
      });
      return;
    }
    if (req.method === "GET" && url.pathname === "/internal/stats") {
      if (!authorized(req.headers.authorization, config.internalToken)) {
        sendJson(res, 401, { error: "unauthorized" });
        return;
      }
      const body: z.infer<typeof internalStatsResponseSchema> = actors.stats();
      sendJson(res, 200, body);
      return;
    }
    const evictMatch = /^\/internal\/rooms\/([^/]+)\/evict$/.exec(url.pathname);
    if (req.method === "POST" && evictMatch) {
      if (!authorized(req.headers.authorization, config.internalToken)) {
        sendJson(res, 401, { error: "unauthorized" });
        return;
      }
      const roomId = resourceIdSchema.safeParse(
        safeDecode(evictMatch[1] ?? ""),
      );
      if (!roomId.success) {
        sendJson(res, 400, { error: "invalid room id" });
        return;
      }
      const body: z.infer<typeof internalEvictResponseSchema> = {
        evicted: actors.evict(roomId.data),
      };
      sendJson(res, 200, body);
      return;
    }
    if (req.method === "POST" && url.pathname === "/internal/notify") {
      if (!authorized(req.headers.authorization, config.internalToken)) {
        sendJson(res, 401, { error: "unauthorized" });
        return;
      }
      const raw = await readBody(req, maxNotifyBodyBytes);
      if (raw === null) {
        sendJson(res, 413, { error: "too large" });
        return;
      }
      let json: unknown;
      try {
        json = JSON.parse(raw);
      } catch {
        sendJson(res, 400, { error: "invalid json" });
        return;
      }
      const parsed = internalNotifyBodySchema.safeParse(json);
      if (!parsed.success) {
        sendJson(res, 400, { error: "invalid body" });
        return;
      }
      channels.publish(parsed.data);
      actors.onNotify(parsed.data);
      sendJson(res, 200, { ok: true });
      return;
    }
    sendJson(res, 404, { error: "not found" });
  }

  server.on("upgrade", (req: IncomingMessage, socket: Duplex, head) => {
    socket.on("error", () => {});
    if (shuttingDown) {
      rejectUpgrade(socket, 503, "Service Unavailable");
      return;
    }
    const route = parseRoute(req.url ?? "/");
    if (!route) {
      rejectUpgrade(socket, 404, "Not Found");
      return;
    }
    const offered = String(req.headers["sec-websocket-protocol"] ?? "")
      .split(",")
      .map((value) => value.trim());
    if (!offered.includes(subprotocol)) {
      rejectUpgrade(socket, 400, "Bad Request");
      return;
    }
    const ip = clientIp(req, config.trustProxy);
    if (!ipLimiter.acquire(ip)) {
      rejectUpgrade(socket, 429, "Too Many Requests");
      return;
    }
    wss.handleUpgrade(req, socket, head, (ws) => {
      if (shuttingDown) {
        ipLimiter.release(ip);
        ws.close(4012, "server restarting");
        return;
      }
      onConnection(ws, route, ip);
    });
  });

  function onConnection(ws: WebSocket, route: Route, ip: string) {
    const conn = new Connection(ws, ip, options.limits);
    connections.add(conn);
    const helloTimer = setTimeout(() => {
      if (conn.phase === "pending") conn.close(4001, "hello timeout");
    }, helloTimeoutMs);
    helloTimer.unref();
    ws.on("pong", () => {
      conn.lastPongAt = Date.now();
    });
    ws.on("message", (data, isBinary) => {
      if (conn.phase === "closed") return;
      handleFrame(conn, route, data, isBinary);
    });
    ws.on("error", () => {});
    ws.on("close", () => {
      clearTimeout(helloTimer);
      conn.phase = "closed";
      connections.delete(conn);
      ipLimiter.release(ip);
      if (route.kind === "room") actors.get(route.id)?.leave(conn);
      else channels.remove(conn);
    });
  }

  function badFrame(conn: Connection, route: Route) {
    if (!conn.limiter.recordBadFrame()) {
      conn.close(4000, "too many bad frames");
      return;
    }
    if (route.kind === "room" && conn.phase === "ready") {
      conn.send({
        t: "nack",
        ref: "",
        code: "validation",
        message: "잘못된 메시지입니다.",
        retryable: false,
      });
    }
  }

  function handleFrame(
    conn: Connection,
    route: Route,
    data: RawData,
    isBinary: boolean,
  ) {
    if (isBinary) {
      badFrame(conn, route);
      return;
    }
    let json: unknown;
    try {
      json = JSON.parse(rawToString(data));
    } catch {
      badFrame(conn, route);
      return;
    }
    const parsed =
      route.kind === "room"
        ? roomClientMessageSchema.safeParse(json)
        : channelClientMessageSchema.safeParse(json);
    if (!parsed.success) {
      badFrame(conn, route);
      return;
    }
    const message = parsed.data;
    if (message.t === "ping") {
      conn.send({ t: "pong", ts: message.ts, serverTime: Date.now() });
      return;
    }
    if (conn.phase === "pending") {
      if (message.t !== "hello") {
        conn.close(4000, "hello required");
        return;
      }
      conn.phase = "authenticating";
      if (route.kind === "room") {
        void roomHello(conn, route.id, message as RoomHello);
      } else {
        void channels
          .hello(conn, route.kind, route.id, message)
          .catch((error) => {
            log.error("채널 hello 처리 실패", error);
            conn.close(1011, "internal error");
          });
      }
      return;
    }
    if (message.t === "hello") {
      badFrame(conn, route);
      return;
    }
    if (route.kind !== "room") return;
    const roomMessage = message as RoomClientMessage;
    if (conn.phase === "authenticating") {
      conn.inbox.push(roomMessage);
      return;
    }
    if (conn.phase !== "ready") return;
    const bucket = bucketFor(roomMessage);
    if (bucket && !conn.limiter.allow(bucket)) {
      const ref =
        "opId" in roomMessage
          ? roomMessage.opId
          : "cmdId" in roomMessage
            ? roomMessage.cmdId
            : undefined;
      if (ref) {
        conn.send({
          t: "nack",
          ref,
          code: "rate_limited",
          message: "입력이 너무 많습니다. 잠시 후 다시 시도해 주세요.",
          retryable: true,
        });
      }
      return;
    }
    actors.get(route.id)?.handle(conn, roomMessage);
  }

  type RoomHello = Extract<RoomClientMessage, { t: "hello" }>;

  async function roomHello(conn: Connection, roomId: string, hello: RoomHello) {
    const result = await api.resolveAccess(hello.code);
    if (conn.phase === "closed") return;
    if (!result.ok) {
      if (result.kind === "rejected") conn.close(4001, "unknown access code");
      else conn.close(1011, "access check failed");
      return;
    }
    if (result.value.kind !== "room" || result.value.resourceId !== roomId) {
      conn.close(4003, "access code mismatch");
      return;
    }
    if (shuttingDown) {
      conn.close(4012, "server restarting");
      return;
    }
    conn.clientId = hello.clientId;
    conn.access = result.value.mode;
    actors.getOrCreate(roomId).join(conn, hello);
  }

  const heartbeat = setInterval(() => {
    const now = Date.now();
    for (const conn of connections) {
      if (now - conn.lastPongAt > heartbeatTimeoutMs) {
        conn.ws.terminate();
        continue;
      }
      try {
        conn.ws.ping();
      } catch {
        // 이미 닫히는 중인 socket.
      }
    }
  }, heartbeatIntervalMs);
  heartbeat.unref();

  async function shutdown() {
    if (shutdownPromise) return shutdownPromise;
    shuttingDown = true;
    shutdownPromise = (async () => {
      clearInterval(heartbeat);
      const roomActors = actors.all();
      for (const actor of roomActors) actor.notice("server-restarting");
      const drainMs = options.shutdownDrainMs ?? 8000;
      await Promise.all(roomActors.map((actor) => actor.drain(drainMs)));
      for (const actor of roomActors) actor.abortPending();
      const flushMs = options.shutdownFlushMs ?? 5000;
      await withTimeout(
        Promise.all(roomActors.map((actor) => actor.flush())),
        flushMs,
      );
      for (const actor of roomActors) {
        actor.closeAll(4012, "server restarting");
        actor.dispose();
      }
      channels.closeAll(4012, "server restarting");
      for (const conn of connections) conn.close(4012, "server restarting");
      await waitForSockets(1000);
      for (const conn of connections) conn.ws.terminate();
      await new Promise<void>((resolve) => wss.close(() => resolve()));
      await new Promise<void>((resolve) => {
        server.close(() => resolve());
        server.closeAllConnections();
      });
    })();
    return shutdownPromise;
  }

  async function waitForSockets(timeoutMs: number) {
    const deadline = Date.now() + timeoutMs;
    while (connections.size > 0 && Date.now() < deadline) {
      await new Promise((resolve) => setTimeout(resolve, 10));
    }
  }

  return {
    server,
    actors,
    channels,
    api,
    config,
    /** 지정한 포트(기본 config.port, 0이면 임의)로 연다. */
    listen(port = config.port, host = config.host) {
      return new Promise<{ port: number; url: string }>((resolve, reject) => {
        server.once("error", reject);
        server.listen(port, host, () => {
          server.off("error", reject);
          const address = server.address() as AddressInfo;
          const hostname =
            host === "0.0.0.0" || host === "::" ? "127.0.0.1" : host;
          resolve({
            port: address.port,
            url: `http://${hostname}:${address.port}`,
          });
        });
      });
    },
    stats() {
      return { actors: actors.size, sockets: connections.size };
    },
    shutdown,
  };
}

function bucketFor(message: RoomClientMessage): BucketKind | undefined {
  switch (message.t) {
    case "point":
    case "server":
      return "point";
    case "cmd":
    case "resync":
      return "cmd";
    case "presence":
      return "presence";
    default:
      return undefined;
  }
}

function parseRoute(rawUrl: string): Route | null {
  const url = new URL(rawUrl, "http://localhost");
  const match = /^\/rt\/(rooms|events|competitions)\/([^/]+)$/.exec(
    url.pathname,
  );
  if (!match) return null;
  const id = decodeURIComponent(match[2]);
  if (!resourceIdSchema.safeParse(id).success) return null;
  const kind =
    match[1] === "rooms"
      ? "room"
      : match[1] === "events"
        ? "event"
        : "competition";
  return { kind, id };
}

function clientIp(req: IncomingMessage, trustProxy: boolean) {
  if (trustProxy) {
    const forwarded = req.headers["x-forwarded-for"];
    const first = (Array.isArray(forwarded) ? forwarded[0] : forwarded)
      ?.split(",")[0]
      ?.trim();
    if (first) return first;
  }
  return req.socket.remoteAddress ?? "unknown";
}

/** 길이 차이도 드러내지 않도록 sha256 digest끼리 상수 시간 비교한다. */
function authorized(header: string | undefined, expected: string | undefined) {
  if (!expected) return false;
  const provided = /^Bearer\s+(.+)$/i.exec(header ?? "")?.[1]?.trim();
  if (!provided) return false;
  const left = createHash("sha256").update(provided, "utf8").digest();
  const right = createHash("sha256").update(expected, "utf8").digest();
  return timingSafeEqual(left, right);
}

function readBody(req: IncomingMessage, limit: number) {
  return new Promise<string | null>((resolve, reject) => {
    const chunks: Buffer[] = [];
    let size = 0;
    let overflow = false;
    req.on("data", (chunk: Buffer) => {
      size += chunk.length;
      if (size > limit) overflow = true;
      else chunks.push(chunk);
    });
    req.on("end", () =>
      resolve(overflow ? null : Buffer.concat(chunks).toString("utf8")),
    );
    req.on("error", reject);
  });
}

function sendJson(res: ServerResponse, status: number, body: unknown) {
  const json = JSON.stringify(body);
  res.writeHead(status, {
    "content-type": "application/json; charset=utf-8",
    "content-length": Buffer.byteLength(json),
  });
  res.end(json);
}

function rejectUpgrade(socket: Duplex, status: number, text: string) {
  if (!socket.writable) {
    socket.destroy();
    return;
  }
  socket.end(
    `HTTP/1.1 ${status} ${text}\r\nConnection: close\r\nContent-Length: 0\r\n\r\n`,
  );
}

function safeDecode(value: string) {
  try {
    return decodeURIComponent(value);
  } catch {
    return "";
  }
}

function rawToString(data: RawData) {
  if (Array.isArray(data)) return Buffer.concat(data).toString("utf8");
  if (data instanceof ArrayBuffer) return Buffer.from(data).toString("utf8");
  return data.toString("utf8");
}

function withTimeout(promise: Promise<unknown>, ms: number) {
  return new Promise<void>((resolve) => {
    const timer = setTimeout(resolve, ms);
    timer.unref();
    promise.then(
      () => {
        clearTimeout(timer);
        resolve();
      },
      () => {
        clearTimeout(timer);
        resolve();
      },
    );
  });
}
