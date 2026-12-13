import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import Database from "better-sqlite3";
import {
  type BetterSQLite3Database,
  drizzle,
} from "drizzle-orm/better-sqlite3";
import { migrate } from "drizzle-orm/better-sqlite3/migrator";
import { schema } from "./schema.ts";

export const migrationsFolder = fileURLToPath(
  new URL("../../drizzle", import.meta.url),
);

export type Db = BetterSQLite3Database<typeof schema>;
/** Drizzle 트랜잭션 핸들. better-sqlite3에서는 동기적으로만 쓴다. */
export type Tx = Parameters<Parameters<Db["transaction"]>[0]>[0];
/** 읽기·쓰기 모두 db 또는 tx를 받는다. */
export type Executor = Db | Tx;

export type DatabaseHandle = {
  db: Db;
  sqlite: Database.Database;
  path: string;
  close(): void;
};

const pragmas = [
  "journal_mode = WAL",
  "synchronous = FULL",
  "foreign_keys = ON",
  "busy_timeout = 5000",
  "temp_store = MEMORY",
  "cache_size = -20000",
  "wal_autocheckpoint = 1000",
  "journal_size_limit = 67108864",
];

/**
 * SQLite 파일(또는 `:memory:`)을 열고 PRAGMA와 마이그레이션을 적용한다.
 * 전역 상태가 없으므로 테스트마다 임시 경로로 독립된 DB를 만들 수 있다.
 */
export function createDatabase(
  dbPath: string,
  options: { migrate?: boolean } = {},
): DatabaseHandle {
  if (dbPath !== ":memory:") {
    fs.mkdirSync(path.dirname(path.resolve(dbPath)), { recursive: true });
  }
  const sqlite = new Database(dbPath);
  for (const pragma of pragmas) sqlite.pragma(pragma);
  const db = drizzle(sqlite, { schema });
  if (options.migrate !== false) {
    try {
      sqlite.pragma("foreign_keys = OFF");
      migrate(db, { migrationsFolder });
      const violations = sqlite.pragma("foreign_key_check") as unknown[];
      if (violations.length > 0) {
        throw new Error(
          `마이그레이션 후 외래 키 제약 위반이 발견되었습니다: ${JSON.stringify(violations[0])}`,
        );
      }
      sqlite.pragma("foreign_keys = ON");
    } catch (error) {
      if (sqlite.open) sqlite.close();
      throw error;
    }
  }
  return {
    db,
    sqlite,
    path: dbPath,
    close() {
      if (sqlite.open) sqlite.close();
    },
  };
}

/** SQLite 제약 위반 중 PK/UNIQUE 충돌인지 확인한다(접근 코드 재발급 판단용). */
export function isUniqueViolation(error: unknown) {
  return (
    error instanceof Database.SqliteError &&
    (error.code === "SQLITE_CONSTRAINT_PRIMARYKEY" ||
      error.code === "SQLITE_CONSTRAINT_UNIQUE")
  );
}

/** 충돌 시 전체 작업을 다시 시도한다(접근 코드·ID 충돌은 사실상 일어나지 않지만 방어한다). */
export function retryOnUniqueViolation<T>(attempts: number, run: () => T): T {
  let lastError: unknown;
  for (let attempt = 0; attempt < attempts; attempt += 1) {
    try {
      return run();
    } catch (error) {
      if (!isUniqueViolation(error)) throw error;
      lastError = error;
    }
  }
  throw lastError;
}

/** 큰 배열을 나눠 삽입한다(SQLite 변수 개수 제한 회피). */
export function chunked<T>(rows: readonly T[], size = 200): T[][] {
  const chunks: T[][] = [];
  for (let index = 0; index < rows.length; index += size) {
    chunks.push(rows.slice(index, index + size));
  }
  return chunks;
}
