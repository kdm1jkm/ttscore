import fs from "node:fs";
import path from "node:path";
import { isMainThread, parentPort, workerData } from "node:worker_threads";
import Database from "better-sqlite3";

export type BackupOptions = {
  dbPath: string;
  backupDir: string;
  /** 남길 최신 백업 수. 기본 28. */
  keep?: number;
  now?: Date;
};

export type BackupResult = { file: string; bytes: number; durationMs: number };

export type BackupWorkerMessage =
  | { ok: true; result: BackupResult }
  | { ok: false; error: string };

export const backupFilePattern = /^ttscore-\d{8}T\d{6}Z(?:-\d+)?\.sqlite$/;

/** YYYYMMDDTHHmmssZ */
export function backupTimestamp(date: Date) {
  return date
    .toISOString()
    .replace(/\.\d{3}Z$/, "Z")
    .replaceAll("-", "")
    .replaceAll(":", "");
}

/**
 * 읽기 전용 연결로 `VACUUM INTO` 임시 파일을 만들고 `PRAGMA quick_check`로 검증한 뒤
 * 원자적으로 rename한다. 오래된 백업은 최신 `keep`개만 남기고 지운다.
 */
export function runBackup(options: BackupOptions): BackupResult {
  const started = performance.now();
  const keep = options.keep ?? 28;
  fs.mkdirSync(options.backupDir, { recursive: true });
  const stamp = backupTimestamp(options.now ?? new Date());
  let name = `ttscore-${stamp}.sqlite`;
  for (
    let suffix = 1;
    fs.existsSync(path.join(options.backupDir, name));
    suffix += 1
  ) {
    name = `ttscore-${stamp}-${suffix}.sqlite`;
  }
  const finalPath = path.join(options.backupDir, name);
  const tempPath = `${finalPath}.tmp`;
  fs.rmSync(tempPath, { force: true });

  const source = new Database(options.dbPath, {
    readonly: true,
    fileMustExist: true,
  });
  try {
    source.pragma("busy_timeout = 5000");
    source.prepare("VACUUM INTO ?").run(tempPath);
  } finally {
    source.close();
  }

  try {
    const check = new Database(tempPath, {
      readonly: true,
      fileMustExist: true,
    });
    try {
      const status = check.pragma("quick_check", { simple: true });
      if (status !== "ok") {
        throw new Error(`backup quick_check failed: ${String(status)}`);
      }
    } finally {
      check.close();
    }
    fs.renameSync(tempPath, finalPath);
  } catch (error) {
    fs.rmSync(tempPath, { force: true });
    throw error;
  }

  pruneBackups(options.backupDir, keep);
  return {
    file: finalPath,
    bytes: fs.statSync(finalPath).size,
    durationMs: Math.max(0, performance.now() - started),
  };
}

/** 최신 `keep`개만 남긴다. 이름이 시각 순서이므로 사전순 정렬을 쓴다. */
export function pruneBackups(backupDir: string, keep: number) {
  const files = listBackups(backupDir);
  for (const file of files.slice(0, Math.max(0, files.length - keep))) {
    fs.rmSync(path.join(backupDir, file), { force: true });
  }
}

/** 오래된 순으로 정렬한 백업 파일 이름. */
export function listBackups(backupDir: string) {
  if (!fs.existsSync(backupDir)) return [];
  return fs
    .readdirSync(backupDir)
    .filter((file) => backupFilePattern.test(file))
    .sort();
}

if (!isMainThread && parentPort && workerData?.kind === "ttscore-backup") {
  const port = parentPort;
  try {
    const result = runBackup(workerData.options as BackupOptions);
    port.postMessage({ ok: true, result } satisfies BackupWorkerMessage);
  } catch (error) {
    port.postMessage({
      ok: false,
      error: error instanceof Error ? error.message : String(error),
    } satisfies BackupWorkerMessage);
  }
}
