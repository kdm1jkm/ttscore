import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { after, before, describe, test } from "node:test";
import { internalBackupResponseSchema } from "@ttscore/protocol/http/internal";
import Database from "better-sqlite3";
import { createApp } from "../src/app.ts";
import {
  createBackupScheduler,
  runBackupInWorker,
} from "../src/backup/scheduler.ts";
import {
  backupTimestamp,
  listBackups,
  runBackup,
} from "../src/backup/worker.ts";
import { createDatabase, type DatabaseHandle } from "../src/db/client.ts";
import {
  createRecordingNotifier,
  createTempDir,
  internalToken,
} from "./helpers.ts";

describe("SQLite backup", () => {
  let dir: string;
  let backupDir: string;
  let handle: DatabaseHandle;

  before(() => {
    dir = createTempDir();
    backupDir = path.join(dir, "backups");
    handle = createDatabase(path.join(dir, "source.sqlite"));
    handle.sqlite
      .prepare(
        "INSERT INTO events (id, name, revision, created_at, updated_at) VALUES ('0195f8a0-0000-7000-8000-000000000001', '백업 행사', 1, 0, 0)",
      )
      .run();
  });
  after(() => {
    handle.close();
    fs.rmSync(dir, { recursive: true, force: true });
  });

  test("formats backup timestamps as YYYYMMDDTHHmmssZ", () => {
    assert.equal(
      backupTimestamp(new Date("2026-12-06T01:02:03.456Z")),
      "20261206T010203Z",
    );
  });

  test("VACUUM INTO creates a verified backup while the source stays open", () => {
    const result = runBackup({
      dbPath: handle.path,
      backupDir,
      now: new Date("2026-01-01T00:00:00Z"),
    });
    assert.equal(path.basename(result.file), "ttscore-20260101T000000Z.sqlite");
    assert.ok(result.bytes > 0);
    assert.ok(result.durationMs >= 0);
    assert.equal(fs.existsSync(`${result.file}.tmp`), false);

    const copy = new Database(result.file, { readonly: true });
    try {
      assert.equal(copy.pragma("quick_check", { simple: true }), "ok");
      assert.equal(
        copy.prepare("SELECT name FROM events").pluck().get(),
        "백업 행사",
      );
    } finally {
      copy.close();
    }
  });

  test("prunes old backups keeping the newest N", () => {
    for (let second = 1; second <= 4; second += 1) {
      runBackup({
        dbPath: handle.path,
        backupDir,
        keep: 3,
        now: new Date(`2026-01-01T00:00:0${second}Z`),
      });
    }
    assert.deepEqual(listBackups(backupDir), [
      "ttscore-20260101T000002Z.sqlite",
      "ttscore-20260101T000003Z.sqlite",
      "ttscore-20260101T000004Z.sqlite",
    ]);
  });

  test("runs in a worker thread", async () => {
    const result = await runBackupInWorker({
      dbPath: handle.path,
      backupDir,
      keep: 28,
    });
    internalBackupResponseSchema.parse(result);
    assert.ok(fs.existsSync(result.file));
  });

  test("scheduler is single-flight and tracks lastBackupAt", async () => {
    let calls = 0;
    let release: () => void = () => {};
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    const scheduler = createBackupScheduler({
      dbPath: handle.path,
      backupDir: path.join(dir, "scheduled"),
      intervalMs: 60_000,
      now: () => Date.parse("2026-02-02T00:00:00Z"),
      runner: async (options) => {
        calls += 1;
        await gate;
        return runBackup(options);
      },
    });
    assert.equal(scheduler.lastBackupAt(), null);
    const first = scheduler.runNow();
    const second = scheduler.runNow();
    assert.equal(first, second);
    release();
    await first;
    assert.equal(calls, 1);
    assert.equal(scheduler.lastBackupAt(), "2026-02-02T00:00:00.000Z");
    scheduler.start();
    await scheduler.stop();
  });

  test("POST /internal/admin/backup runs the scheduler and reports lastBackupAt", async () => {
    const scheduler = createBackupScheduler({
      dbPath: handle.path,
      backupDir: path.join(dir, "admin"),
      intervalMs: 60_000,
      runner: async (options) => runBackup(options),
    });
    const app = createApp({
      db: handle.db,
      notifier: createRecordingNotifier(),
      backup: scheduler,
      rateLimit: false,
      config: { nodeEnv: "test", internalToken, adminToken: "admin-token" },
    });
    const denied = await app.request("http://localhost/internal/admin/backup", {
      method: "POST",
      headers: { authorization: `Bearer ${internalToken}` },
    });
    assert.equal(denied.status, 401);
    const response = await app.request(
      "http://localhost/internal/admin/backup",
      {
        method: "POST",
        headers: { authorization: "Bearer admin-token" },
      },
    );
    assert.equal(response.status, 200);
    const body = internalBackupResponseSchema.parse(await response.json());
    assert.ok(fs.existsSync(body.file));

    const health = await app.request("http://localhost/health");
    const healthBody = (await health.json()) as { lastBackupAt: string | null };
    assert.ok(healthBody.lastBackupAt);
    await scheduler.stop();
  });
});
