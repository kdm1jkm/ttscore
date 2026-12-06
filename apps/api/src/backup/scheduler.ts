import fs from "node:fs";
import path from "node:path";
import { Worker } from "node:worker_threads";
import type {
  BackupOptions,
  BackupResult,
  BackupWorkerMessage,
} from "./worker.ts";
import { listBackups } from "./worker.ts";

export type BackupRunner = (options: BackupOptions) => Promise<BackupResult>;

/** worker_threads에서 백업을 실행해 이벤트 루프를 막지 않는다. */
export const runBackupInWorker: BackupRunner = (options) =>
  new Promise((resolve, reject) => {
    const worker = new Worker(new URL("./worker.ts", import.meta.url), {
      workerData: { kind: "ttscore-backup", options },
    });
    let settled = false;
    worker.once("message", (message: BackupWorkerMessage) => {
      settled = true;
      if (message.ok) resolve(message.result);
      else reject(new Error(message.error));
    });
    worker.once("error", (error) => {
      settled = true;
      reject(error);
    });
    worker.once("exit", (code) => {
      if (!settled) reject(new Error(`backup worker exited with code ${code}`));
    });
  });

export type BackupSchedulerOptions = {
  dbPath: string;
  backupDir: string;
  intervalMs: number;
  keep?: number;
  /** 부팅 후 백업이 오래되었을 때 첫 백업까지 기다리는 시간. 기본 60초. */
  catchUpDelayMs?: number;
  runner?: BackupRunner;
  now?: () => number;
  onError?: (error: unknown) => void;
};

export type BackupScheduler = {
  start(): void;
  /** 진행 중인 백업이 있으면 같은 결과를 기다린다(single-flight). */
  runNow(): Promise<BackupResult>;
  lastBackupAt(): string | null;
  stop(): Promise<void>;
};

export function createBackupScheduler(
  options: BackupSchedulerOptions,
): BackupScheduler {
  const runner = options.runner ?? runBackupInWorker;
  const now = options.now ?? Date.now;
  let inFlight: Promise<BackupResult> | null = null;
  let lastBackupMs: number | null = latestBackupMs(options.backupDir);
  let interval: NodeJS.Timeout | null = null;
  let catchUp: NodeJS.Timeout | null = null;

  function runNow() {
    if (inFlight) return inFlight;
    inFlight = runner({
      dbPath: options.dbPath,
      backupDir: options.backupDir,
      keep: options.keep,
    })
      .then((result) => {
        lastBackupMs = now();
        return result;
      })
      .finally(() => {
        inFlight = null;
      });
    return inFlight;
  }

  function scheduled() {
    runNow().catch((error) => {
      if (options.onError) options.onError(error);
      else console.error("SQLite 백업 실패", error);
    });
  }

  return {
    start() {
      if (interval) return;
      interval = setInterval(scheduled, options.intervalMs);
      interval.unref();
      const stale =
        lastBackupMs === null || now() - lastBackupMs >= options.intervalMs;
      if (stale) {
        catchUp = setTimeout(scheduled, options.catchUpDelayMs ?? 60_000);
        catchUp.unref();
      }
    },
    runNow,
    lastBackupAt() {
      return lastBackupMs === null
        ? null
        : new Date(lastBackupMs).toISOString();
    },
    async stop() {
      if (interval) clearInterval(interval);
      if (catchUp) clearTimeout(catchUp);
      interval = null;
      catchUp = null;
      await inFlight?.catch(() => {});
    },
  };
}

function latestBackupMs(backupDir: string) {
  const latest = listBackups(backupDir).at(-1);
  if (!latest) return null;
  return fs.statSync(path.join(backupDir, latest)).mtimeMs;
}
