import { mkdirSync } from "node:fs";
import { dirname } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { resolveDatabasePath } from "./database-path.ts";
import { initialSchemaSql } from "./db-schema.ts";

let db: DatabaseSync | undefined;

const databasePath = resolveDatabasePath();

export function getDb() {
  if (!db) {
    mkdirSync(dirname(databasePath), { recursive: true });
    db = new DatabaseSync(databasePath);
    db.exec("PRAGMA foreign_keys = ON;");
    db.exec("PRAGMA journal_mode = WAL;");
    db.exec("PRAGMA busy_timeout = 5000;");
    initializeSchema(db);
  }

  return db;
}

export function nowIso() {
  return new Date().toISOString();
}

function initializeSchema(database: DatabaseSync) {
  database.exec(initialSchemaSql);
}

export function getOne<T>(sql: string, ...params: unknown[]) {
  return getDb()
    .prepare(sql)
    .get(...params) as T | undefined;
}

export function getAll<T>(sql: string, ...params: unknown[]) {
  return getDb()
    .prepare(sql)
    .all(...params) as T[];
}

export function withTransaction<T>(work: () => T) {
  getDb().exec("BEGIN");
  try {
    const result = work();
    getDb().exec("COMMIT");
    return result;
  } catch (error) {
    getDb().exec("ROLLBACK");
    throw error;
  }
}
