import path from "node:path";

export type ApiConfig = {
  port: number;
  hostname: string;
  nodeEnv: string;
  dbPath: string;
  webDist: string;
  backupDir: string;
  backupIntervalMs: number;
  backupKeep: number;
  internalToken: string | undefined;
  adminToken: string | undefined;
  realtimeInternalUrl: string | undefined;
  trustProxy: boolean;
  sourceCommit: string | undefined;
};

const sixHoursMs = 6 * 60 * 60 * 1000;

export function loadConfig(env: NodeJS.ProcessEnv = process.env): ApiConfig {
  const dataDir = env.DATA_DIR ?? path.resolve(".data");
  return {
    port: positiveInt(env.PORT, 3001),
    hostname: env.HOST ?? "127.0.0.1",
    nodeEnv: env.NODE_ENV ?? "development",
    dbPath: env.DB_PATH ?? path.join(dataDir, "ttscore.sqlite"),
    webDist: env.WEB_DIST ?? path.resolve("../web/build/client"),
    backupDir: env.BACKUP_DIR ?? path.join(dataDir, "backups"),
    backupIntervalMs: positiveInt(env.BACKUP_INTERVAL_MS, sixHoursMs),
    backupKeep: positiveInt(env.BACKUP_KEEP, 28),
    internalToken: nonEmpty(env.INTERNAL_TOKEN),
    adminToken: nonEmpty(env.ADMIN_TOKEN),
    realtimeInternalUrl: nonEmpty(env.REALTIME_INTERNAL_URL),
    trustProxy: env.TRUST_PROXY === "true",
    sourceCommit: nonEmpty(env.SOURCE_COMMIT?.trim()),
  };
}

function positiveInt(value: string | undefined, fallback: number) {
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : fallback;
}

function nonEmpty(value: string | undefined) {
  return value && value.length > 0 ? value : undefined;
}
