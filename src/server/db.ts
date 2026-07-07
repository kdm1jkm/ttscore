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
  migrateExistingSchema(database);
}

function migrateExistingSchema(database: DatabaseSync) {
  addColumnIfMissing(
    database,
    "rooms",
    "handicap_enabled",
    "INTEGER NOT NULL DEFAULT 0 CHECK(handicap_enabled IN (0, 1))",
  );
  addColumnIfMissing(
    database,
    "rooms",
    "handicap_formula",
    "TEXT NOT NULL DEFAULT '1+1' CHECK(handicap_formula IN ('1+1', '2+1'))",
  );
  addColumnIfMissing(
    database,
    "rooms",
    "max_handicap",
    "INTEGER NOT NULL DEFAULT 5 CHECK(max_handicap BETWEEN 0 AND 10)",
  );
  addColumnIfMissing(
    database,
    "room_members",
    "skill_level",
    "INTEGER NOT NULL DEFAULT 10 CHECK(skill_level BETWEEN 1 AND 10)",
  );
}

function addColumnIfMissing(
  database: DatabaseSync,
  tableName: string,
  columnName: string,
  columnDefinition: string,
) {
  const columns = database.prepare(`PRAGMA table_info(${tableName})`).all() as {
    name: string;
  }[];

  if (columns.some((column) => column.name === columnName)) {
    return;
  }

  database.exec(
    `ALTER TABLE ${tableName} ADD COLUMN ${columnName} ${columnDefinition}`,
  );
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
