import { serve } from "@hono/node-server";
import {
  createHttpRealtimeAdmin,
  unavailableRealtimeAdmin,
} from "./admin/realtime-client.ts";
import { createApp } from "./app.ts";
import { createBackupScheduler } from "./backup/scheduler.ts";
import { loadConfig } from "./config.ts";
import { createDatabase } from "./db/client.ts";
import { createHttpNotifier, type Notifier, noopNotifier } from "./notify.ts";
import { createReleaseTagResolver } from "./release-tag.ts";
import { createServices } from "./services.ts";

const hourMs = 60 * 60 * 1000;

const config = loadConfig();
const database = createDatabase(config.dbPath);
const notifier: Notifier & { drain?: () => Promise<void> } =
  config.realtimeInternalUrl && config.internalToken
    ? createHttpNotifier({
        realtimeInternalUrl: config.realtimeInternalUrl,
        internalToken: config.internalToken,
      })
    : noopNotifier;
const realtimeAdmin =
  config.realtimeInternalUrl && config.internalToken
    ? createHttpRealtimeAdmin({
        realtimeInternalUrl: config.realtimeInternalUrl,
        internalToken: config.internalToken,
      })
    : unavailableRealtimeAdmin;
if (!config.adminToken) {
  console.warn(
    "ADMIN_TOKEN이 없어 관리 패널의 첫 설정과 로그인을 모두 거절합니다.",
  );
}
if (!config.internalToken) {
  console.warn("INTERNAL_TOKEN이 없어 /internal/* 요청을 모두 거절합니다.");
}

const backup = createBackupScheduler({
  dbPath: config.dbPath,
  backupDir: config.backupDir,
  intervalMs: config.backupIntervalMs,
  keep: config.backupKeep,
});
if (config.dbPath !== ":memory:") backup.start();

const app = createApp({
  db: database.db,
  notifier,
  config,
  backup,
  releaseTag: createReleaseTagResolver({ sourceCommit: config.sourceCommit }),
  realtimeAdmin,
});

// 7일이 지난 room 명령 로그를 매시간 정리한다.
const maintenance = createServices({ db: database.db, notifier: noopNotifier });
const pruneTimer = setInterval(() => {
  try {
    maintenance.rooms.pruneCommandLog();
  } catch (error) {
    console.error("명령 로그 정리 실패", error);
  }
}, hourMs);
pruneTimer.unref();

const server = serve(
  { fetch: app.fetch, port: config.port, hostname: config.hostname },
  (info) => {
    console.log(`TTScore API listening on http://${info.address}:${info.port}`);
  },
);

let shuttingDown = false;
async function shutdown(signal: string) {
  if (shuttingDown) return;
  shuttingDown = true;
  console.log(`${signal} 수신, 종료합니다.`);
  clearInterval(pruneTimer);
  await new Promise<void>((resolve) => server.close(() => resolve()));
  await backup.stop();
  await notifier.drain?.();
  database.close();
  process.exit(0);
}

process.on("SIGTERM", () => void shutdown("SIGTERM"));
process.on("SIGINT", () => void shutdown("SIGINT"));
