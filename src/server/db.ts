import { mkdirSync } from "node:fs";
import { dirname } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { drizzle } from "drizzle-orm/node-sqlite";
import { resolveDatabasePath } from "./database-path.ts";
import { initialSchemaSql } from "./db-schema.ts";

function createDrizzle(client: DatabaseSync) {
  return drizzle({ client });
}

let db: ReturnType<typeof createDrizzle> | undefined;

const databasePath = resolveDatabasePath();

export function getDb() {
  if (!db) {
    mkdirSync(dirname(databasePath), { recursive: true });
    const sqlite = new DatabaseSync(databasePath);
    sqlite.exec("PRAGMA foreign_keys = ON;");
    sqlite.exec("PRAGMA journal_mode = WAL;");
    sqlite.exec("PRAGMA busy_timeout = 5000;");
    initializeSchema(sqlite);
    db = createDrizzle(sqlite);
  }

  return db;
}

export function nowIso() {
  return new Date().toISOString();
}

export function getOne<T>(sql: string, ...params: unknown[]) {
  return getDb()
    .$client.prepare(sql)
    .get(...params) as T | undefined;
}

export function getAll<T>(sql: string, ...params: unknown[]) {
  return getDb()
    .$client.prepare(sql)
    .all(...params) as T[];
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
    "rooms",
    "detailed_score_enabled",
    "INTEGER NOT NULL DEFAULT 1 CHECK(detailed_score_enabled IN (0, 1))",
  );
  addColumnIfMissing(
    database,
    "room_members",
    "skill_level",
    "INTEGER NOT NULL DEFAULT 10 CHECK(skill_level BETWEEN 1 AND 10)",
  );
  migrateMatchSetsForOptionalScores(database);
}

function migrateMatchSetsForOptionalScores(database: DatabaseSync) {
  const columns = database.prepare("PRAGMA table_info(match_sets)").all() as {
    name: string;
    notnull: number;
  }[];
  const scoreColumn = columns.find(
    (column) => column.name === "player_a_score",
  );
  if (
    columns.some((column) => column.name === "winner_side") &&
    scoreColumn?.notnull === 0
  ) {
    return;
  }

  database.exec(`
    ALTER TABLE match_sets RENAME TO match_sets_legacy;
    CREATE TABLE match_sets (
      match_id TEXT NOT NULL REFERENCES matches(id) ON DELETE CASCADE
        CHECK(length(match_id) = 36 AND substr(match_id, 15, 1) = '7' AND substr(match_id, 20, 1) IN ('8', '9', 'a', 'b')),
      set_index INTEGER NOT NULL CHECK(set_index BETWEEN 1 AND 7),
      player_a_score INTEGER CHECK(player_a_score BETWEEN 0 AND 99),
      player_b_score INTEGER CHECK(player_b_score BETWEEN 0 AND 99),
      winner_side TEXT CHECK(winner_side IN ('A', 'B')),
      CHECK(
        (winner_side IS NULL AND player_a_score IS NOT NULL AND player_b_score IS NOT NULL)
        OR (winner_side IS NOT NULL AND player_a_score IS NULL AND player_b_score IS NULL)
      ),
      UNIQUE(match_id, set_index)
    );
    INSERT INTO match_sets (
      match_id, set_index, player_a_score, player_b_score, winner_side
    )
    SELECT match_id, set_index, player_a_score, player_b_score, NULL
    FROM match_sets_legacy;
    DROP TABLE match_sets_legacy;
  `);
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

export function withTransaction<T>(work: () => T) {
  getDb().$client.exec("BEGIN");
  try {
    const result = work();
    getDb().$client.exec("COMMIT");
    return result;
  } catch (error) {
    getDb().$client.exec("ROLLBACK");
    throw error;
  }
}
