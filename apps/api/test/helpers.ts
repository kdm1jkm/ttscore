import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import type { InternalNotifyBody } from "@ttscore/protocol/http/internal";
import { type AppDeps, createApp } from "../src/app.ts";
import { createDatabase, type DatabaseHandle } from "../src/db/client.ts";
import { createUuidV7String } from "../src/ids.ts";
import type { Notifier } from "../src/notify.ts";

export const internalToken = "test-internal-token";
export const groupsToKnockoutDsl = JSON.stringify({
  dslVersion: 1,
  root: {
    key: "finals",
    kind: "single_elimination",
    slots: 4,
    participants: ["group-a", "group-b"].map((roomKey) => ({
      source: { kind: "room_result", roomKey },
      selector: { kind: "rank", positions: [1, 2] },
    })),
    children: [0, 1].map((partitionIndex) => ({
      key: partitionIndex === 0 ? "group-a" : "group-b",
      kind: "round_robin",
      slots: 2,
      participants: [
        {
          source: { kind: "competition_entries" },
          selector: {
            kind: "balanced_partition",
            partitionIndex,
            partitionCount: 2,
            partitionSize: 2,
            emptyPolicy: "allow",
          },
        },
      ],
      children: [],
    })),
  },
});

export type RecordingNotifier = Notifier & { calls: InternalNotifyBody[] };

export function createRecordingNotifier(): RecordingNotifier {
  const calls: InternalNotifyBody[] = [];
  return { calls, publish: (body) => void calls.push(body) };
}

export type TestContext = {
  dir: string;
  handle: DatabaseHandle;
  notifier: RecordingNotifier;
  app: ReturnType<typeof createApp>;
  request(
    method: string,
    path: string,
    body?: unknown,
    headers?: Record<string, string>,
  ): Promise<Response>;
  internal(method: string, path: string, body?: unknown): Promise<Response>;
  cleanup(): void;
};

export function createTempDir(prefix = "ttscore-api-") {
  return fs.mkdtempSync(path.join(os.tmpdir(), prefix));
}

/** 임시 파일 SQLite + 기록용 notifier로 앱을 만든다. */
export function createTestContext(
  overrides: Partial<Omit<AppDeps, "db">> = {},
): TestContext {
  const dir = createTempDir();
  const handle = createDatabase(path.join(dir, "ttscore.sqlite"));
  const notifier = createRecordingNotifier();
  const app = createApp({
    db: handle.db,
    notifier,
    rateLimit: false,
    ...overrides,
    config: { nodeEnv: "test", internalToken, ...overrides.config },
  });

  async function request(
    method: string,
    target: string,
    body?: unknown,
    headers: Record<string, string> = {},
  ) {
    return app.request(`http://localhost${target}`, {
      method,
      headers: {
        ...(body === undefined ? {} : { "content-type": "application/json" }),
        ...headers,
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  }

  return {
    dir,
    handle,
    notifier,
    app,
    request,
    internal: (method, target, body) =>
      request(method, target, body, {
        authorization: `Bearer ${internalToken}`,
      }),
    cleanup() {
      handle.close();
      fs.rmSync(dir, { recursive: true, force: true });
    },
  };
}

export async function readJson<T = unknown>(response: Response): Promise<T> {
  return (await response.json()) as T;
}

export function newCommandId() {
  return createUuidV7String();
}
