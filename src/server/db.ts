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
    initializeSchema(db);
  }

  return db;
}

export function nowIso() {
  return new Date().toISOString();
}

function initializeSchema(database: DatabaseSync) {
  resetLegacySchema(database);
  database.exec(initialSchemaSql);
}

function resetLegacySchema(database: DatabaseSync) {
  if (
    !hasTable(database, "schema_migrations") &&
    !hasColumn(database, "rooms", "code")
  ) {
    return;
  }

  database.exec(`
    PRAGMA foreign_keys = OFF;
    DROP TABLE IF EXISTS bracket_seeds;
    DROP TABLE IF EXISTS room_events;
    DROP TABLE IF EXISTS result_submissions;
    DROP TABLE IF EXISTS match_drafts;
    DROP TABLE IF EXISTS match_sets;
    DROP TABLE IF EXISTS matches;
    DROP TABLE IF EXISTS room_members;
    DROP TABLE IF EXISTS rooms;
    DROP TABLE IF EXISTS schema_migrations;
    PRAGMA foreign_keys = ON;
  `);
}

function hasTable(database: DatabaseSync, tableName: string) {
  return Boolean(
    database
      .prepare(
        "SELECT name FROM sqlite_master WHERE type = 'table' AND name = ?",
      )
      .get(tableName),
  );
}

function hasColumn(
  database: DatabaseSync,
  tableName: string,
  columnName: string,
) {
  if (!hasTable(database, tableName)) {
    return false;
  }

  return database
    .prepare(`PRAGMA table_info(${tableName})`)
    .all()
    .some((column) => (column as { name: string }).name === columnName);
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
