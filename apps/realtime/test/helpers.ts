import fs from "node:fs";
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import os from "node:os";
import path from "node:path";
import { createApp } from "@ttscore/api/app-type";
import { createBrowserUuidV7String } from "@ttscore/domain/lib/uuid-v7";
import type { InternalNotifyBody } from "@ttscore/protocol/http/internal";
import { roomBootstrapResponseSchema } from "@ttscore/protocol/http/rooms";
import { WebSocket } from "ws";
import { createDatabase } from "../../api/src/db/client.ts";
import { createHttpNotifier, type Notifier } from "../../api/src/notify.ts";
import { twoPlayerSetup } from "../../api/test/room-setup.ts";
import {
  createRealtimeServer,
  type RealtimeServer,
  type RealtimeServerOptions,
} from "../src/server.ts";

export const internalToken = "test-internal-token";
export const silentLogger = { warn() {}, error() {} };
export const uuid = () => createBrowserUuidV7String();

// biome-ignore lint/suspicious/noExplicitAny: 테스트는 수신 frame을 느슨하게 다룬다.
export type Frame = any;

/** Hono fetch 핸들러를 node:http로 연다(@hono/node-server와 같은 역할). */
function serveFetch(
  handler: (request: Request) => Response | Promise<Response>,
) {
  return createServer(async (req, res) => {
    const chunks: Buffer[] = [];
    for await (const chunk of req) chunks.push(chunk as Buffer);
    const headers = new Headers();
    for (const [key, value] of Object.entries(req.headers)) {
      if (value === undefined) continue;
      headers.set(key, Array.isArray(value) ? value.join(", ") : value);
    }
    const method = req.method ?? "GET";
    const response = await handler(
      new Request(`http://${req.headers.host}${req.url}`, {
        method,
        headers,
        body:
          method === "GET" || method === "HEAD"
            ? undefined
            : Buffer.concat(chunks),
      }),
    );
    res.writeHead(response.status, Object.fromEntries(response.headers));
    res.end(Buffer.from(await response.arrayBuffer()));
  });
}

function listen(server: Server) {
  return new Promise<string>((resolve) => {
    server.listen(0, "127.0.0.1", () => {
      const { port } = server.address() as AddressInfo;
      resolve(`http://127.0.0.1:${port}`);
    });
  });
}

export type ApiHandle = Awaited<ReturnType<typeof startApi>>;

/** 임시 SQLite 파일을 쓰는 실제 apps/api를 임의 포트로 띄운다. */
export async function startApi(
  options: { eventsAndCompetitionsEnabled?: boolean } = {},
) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "ttscore-rt-"));
  const database = createDatabase(path.join(dir, "ttscore.sqlite"));
  let target: (Notifier & { drain(): Promise<void> }) | undefined;
  const notifier: Notifier = {
    publish(body: InternalNotifyBody) {
      target?.publish(body);
    },
  };
  const app = createApp({
    db: database.db,
    notifier,
    rateLimit: false,
    config: { nodeEnv: "test", internalToken },
    onAutoAdvanceError: () => {},
    eventsAndCompetitionsEnabled: options.eventsAndCompetitionsEnabled,
  });
  const server = serveFetch(app.fetch);
  const url = await listen(server);

  async function request(method: string, target: string, body?: unknown) {
    const response = await fetch(`${url}${target}`, {
      method,
      headers: body === undefined ? {} : { "content-type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const text = await response.text();
    return {
      status: response.status,
      body: text ? (JSON.parse(text) as Frame) : undefined,
    };
  }

  return {
    url,
    database,
    request,
    /** realtime 주소가 정해진 뒤 /internal/notify 전송 대상을 바꾼다. */
    setRealtime(realtimeUrl: string) {
      target = createHttpNotifier({
        realtimeInternalUrl: realtimeUrl,
        internalToken,
        retryDelaysMs: [50, 100],
        onFailure: () => {},
      });
    },
    async createRoom(body: unknown = twoPlayerSetup) {
      const created = await request("POST", "/api/rooms", body);
      if (created.status !== 201) {
        throw new Error(`room create failed: ${JSON.stringify(created.body)}`);
      }
      return created.body as {
        editCode: string;
        viewCode: string;
        roomId: string;
      };
    },
    async bootstrap(code: string) {
      const response = await request("GET", `/api/rooms/${code}`);
      return roomBootstrapResponseSchema.parse(response.body);
    },
    async close() {
      await target?.drain();
      await new Promise<void>((resolve) => {
        server.close(() => resolve());
        server.closeAllConnections();
      });
      database.close();
      fs.rmSync(dir, { recursive: true, force: true });
    },
  };
}

/** in-process realtime 서버를 임의 포트로 띄우고 API notify 대상을 연결한다. */
export async function startRealtime(
  api: ApiHandle,
  options: RealtimeServerOptions = {},
): Promise<RealtimeServer & { url: string }> {
  const realtime = createRealtimeServer({
    apiInternalUrl: api.url,
    internalToken,
    host: "127.0.0.1",
    port: 0,
    log: silentLogger,
    retryDelaysMs: [20, 40, 80],
    ...options,
  });
  const { url } = await realtime.listen(0, "127.0.0.1");
  api.setRealtime(url);
  return Object.assign(realtime, { url });
}

/** 수신 frame을 모두 기록하는 ttscore.v1 WebSocket 클라이언트. */
export class TestClient {
  readonly ws: WebSocket;
  readonly messages: Frame[] = [];
  readonly receivedAt: number[] = [];
  readonly closed: Promise<{ code: number; reason: string }>;
  private listeners = new Set<() => void>();

  private constructor(ws: WebSocket) {
    this.ws = ws;
    ws.on("message", (data) => {
      this.messages.push(JSON.parse(String(data)));
      this.receivedAt.push(performance.now());
      for (const listener of [...this.listeners]) listener();
    });
    this.closed = new Promise((resolve) => {
      ws.on("close", (code, reason) => {
        resolve({ code, reason: String(reason) });
        for (const listener of [...this.listeners]) listener();
      });
    });
    ws.on("error", () => {});
  }

  static connect(baseUrl: string, target: string, protocol = "ttscore.v1") {
    const ws = new WebSocket(
      `${baseUrl.replace(/^http/, "ws")}${target}`,
      protocol,
    );
    const client = new TestClient(ws);
    return new Promise<TestClient>((resolve, reject) => {
      ws.once("open", () => resolve(client));
      ws.once("unexpected-response", (_request, response) =>
        reject(new Error(`upgrade rejected: ${response.statusCode}`)),
      );
      ws.once("error", reject);
    });
  }

  send(frame: unknown) {
    this.ws.send(JSON.stringify(frame));
  }

  mark() {
    return this.messages.length;
  }

  /** since 이후 수신한(또는 앞으로 받을) frame 중 조건에 맞는 첫 frame. */
  waitFor(
    predicate: (frame: Frame) => boolean,
    {
      since = 0,
      timeoutMs = 3000,
    }: { since?: number; timeoutMs?: number } = {},
  ): Promise<Frame> {
    return new Promise((resolve, reject) => {
      let index = since;
      const check = () => {
        for (; index < this.messages.length; index += 1) {
          if (predicate(this.messages[index])) {
            cleanup();
            resolve(this.messages[index]);
            return true;
          }
        }
        return false;
      };
      const timer = setTimeout(() => {
        cleanup();
        reject(
          new Error(
            `waitFor timeout; received: ${JSON.stringify(this.messages.slice(since).map((m) => m.t + (m.d ? `:${m.d.k}` : "")))}`,
          ),
        );
      }, timeoutMs);
      const cleanup = () => {
        clearTimeout(timer);
        this.listeners.delete(listener);
      };
      const listener = () => {
        check();
      };
      if (check()) return;
      this.listeners.add(listener);
    });
  }

  /** room hello 후 welcome을 기다린다. */
  async hello(
    code: string,
    extra: Record<string, unknown> = {},
  ): Promise<Frame> {
    const since = this.mark();
    this.send({ t: "hello", v: 1, code, clientId: uuid(), ...extra });
    return this.waitFor((frame) => frame.t === "welcome", { since });
  }

  /** 마지막으로 받은 sequenced frame(key/d)의 epoch·seq. */
  position() {
    for (let index = this.messages.length - 1; index >= 0; index -= 1) {
      const frame = this.messages[index];
      if (frame.t === "key" || frame.t === "d") {
        return { epoch: frame.epoch as string, seq: frame.seq as number };
      }
    }
    return undefined;
  }

  async close() {
    if (this.ws.readyState === WebSocket.OPEN) this.ws.close(1000);
    await this.closed;
  }
}

export type LiveMirror = Record<
  string,
  {
    committedSetCount: number;
    cells: Record<number, { a?: number; b?: number; s?: string }>;
  }
>;

/** key/live delta만으로 클라이언트 쪽 live 상태를 재구성한다. */
export function mirrorLive(messages: Frame[]): LiveMirror {
  let live: LiveMirror = {};
  for (const frame of messages) {
    if (frame.t === "key") {
      live = {};
      for (const [matchId, match] of Object.entries(
        frame.state.live as Record<string, Frame>,
      )) {
        live[matchId] = {
          committedSetCount: match.committedSetCount,
          cells: Object.fromEntries(
            match.cells.map((cell: Frame) => [
              cell.setIndex,
              {
                ...(cell.aRaw === undefined ? {} : { a: cell.aRaw }),
                ...(cell.bRaw === undefined ? {} : { b: cell.bRaw }),
                ...(cell.initialServer ? { s: cell.initialServer } : {}),
              },
            ]),
          ),
        };
      }
    } else if (frame.t === "d" && frame.d.k === "live") {
      const entry = live[frame.d.matchId] ?? {
        committedSetCount: 0,
        cells: {},
      };
      entry.committedSetCount = frame.d.committedSetCount;
      for (const cell of frame.d.cells) {
        entry.cells[cell.i] = {
          ...(cell.a === undefined ? {} : { a: cell.a }),
          ...(cell.b === undefined ? {} : { b: cell.b }),
          ...(cell.s ? { s: cell.s } : {}),
        };
      }
      live[frame.d.matchId] = entry;
    }
  }
  return live;
}

export async function eventually<T>(
  check: () => Promise<T | undefined> | T | undefined,
  timeoutMs = 3000,
): Promise<T> {
  const deadline = Date.now() + timeoutMs;
  let last: unknown;
  while (Date.now() < deadline) {
    try {
      const value = await check();
      if (value !== undefined && value !== false) return value as T;
    } catch (error) {
      last = error;
    }
    await new Promise((resolve) => setTimeout(resolve, 25));
  }
  throw new Error(`eventually timeout${last ? `: ${String(last)}` : ""}`);
}

export const delay = (ms: number) =>
  new Promise((resolve) => setTimeout(resolve, ms));
