import { mkdirSync } from "node:fs";
import { dirname } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { resolveDatabasePath } from "./database-path.ts";

let db: DatabaseSync | undefined;

const databasePath = resolveDatabasePath();
const defaultScoringRuleJson = '{"targetPoints":11,"winBy":2,"bestOfSets":3}';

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
  database.exec(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      version INTEGER PRIMARY KEY,
      applied_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS rooms (
      id BLOB PRIMARY KEY,
      code TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL DEFAULT '',
      max_players INTEGER,
      allow_guests INTEGER NOT NULL DEFAULT 1,
      auto_approve INTEGER NOT NULL DEFAULT 1,
      match_format TEXT NOT NULL DEFAULT 'FT2',
      result_policy TEXT NOT NULL DEFAULT 'latest',
      tournament_mode TEXT NOT NULL DEFAULT 'round_robin',
      phase TEXT NOT NULL DEFAULT 'setup',
      scoring_rule_json TEXT NOT NULL DEFAULT '{"targetPoints":11,"winBy":2,"bestOfSets":3}',
      group_count INTEGER NOT NULL DEFAULT 2,
      knockout_qualifiers_per_group INTEGER NOT NULL DEFAULT 2,
      table_count INTEGER NOT NULL DEFAULT 1,
      table_numbers_json TEXT NOT NULL DEFAULT '["1"]',
      status TEXT NOT NULL DEFAULT 'setup',
      is_completed INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS room_members (
      id TEXT PRIMARY KEY,
      room_id BLOB NOT NULL REFERENCES rooms(id) ON DELETE CASCADE,
      display_name TEXT NOT NULL,
      group_label TEXT,
      group_seed INTEGER,
      sort_order INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS matches (
      id TEXT PRIMARY KEY,
      room_id BLOB NOT NULL REFERENCES rooms(id) ON DELETE CASCADE,
      round_index INTEGER NOT NULL,
      sequence_index INTEGER NOT NULL,
      player_a_member_id TEXT NOT NULL REFERENCES room_members(id) ON DELETE CASCADE,
      player_b_member_id TEXT NOT NULL REFERENCES room_members(id) ON DELETE CASCADE,
      table_number TEXT,
      status TEXT NOT NULL DEFAULT 'scheduled',
      stage TEXT NOT NULL DEFAULT 'league',
      group_label TEXT,
      bracket_round INTEGER,
      bracket_position INTEGER,
      next_match_id TEXT,
      next_slot TEXT,
      winner_member_id TEXT REFERENCES room_members(id) ON DELETE SET NULL,
      confirmed_submission_id TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS result_submissions (
      id TEXT PRIMARY KEY,
      match_id TEXT NOT NULL REFERENCES matches(id) ON DELETE CASCADE,
      submitted_by_member_id TEXT NOT NULL REFERENCES room_members(id) ON DELETE CASCADE,
      player_a_sets INTEGER NOT NULL,
      player_b_sets INTEGER NOT NULL,
      sets_json TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'pending',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS match_sets (
      id TEXT PRIMARY KEY,
      match_id TEXT NOT NULL REFERENCES matches(id) ON DELETE CASCADE,
      set_index INTEGER NOT NULL,
      player_a_score INTEGER NOT NULL,
      player_b_score INTEGER NOT NULL,
      UNIQUE(match_id, set_index)
    );

    CREATE TABLE IF NOT EXISTS match_drafts (
      match_id TEXT PRIMARY KEY REFERENCES matches(id) ON DELETE CASCADE,
      active_set_index INTEGER NOT NULL DEFAULT 0,
      swapped INTEGER NOT NULL DEFAULT 0,
      sets_json TEXT NOT NULL,
      updated_by_member_id TEXT REFERENCES room_members(id) ON DELETE SET NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS room_events (
      id TEXT PRIMARY KEY,
      room_id BLOB NOT NULL REFERENCES rooms(id) ON DELETE CASCADE,
      type TEXT NOT NULL,
      payload_json TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS bracket_seeds (
      id TEXT PRIMARY KEY,
      room_id BLOB NOT NULL REFERENCES rooms(id) ON DELETE CASCADE,
      seed_index INTEGER NOT NULL,
      member_id TEXT REFERENCES room_members(id) ON DELETE SET NULL,
      source_label TEXT,
      created_at TEXT NOT NULL,
      UNIQUE(room_id, seed_index)
    );

    CREATE INDEX IF NOT EXISTS idx_room_members_room_id ON room_members(room_id);
    CREATE INDEX IF NOT EXISTS idx_matches_room_id ON matches(room_id);
    CREATE INDEX IF NOT EXISTS idx_submissions_match_id ON result_submissions(match_id);
    CREATE INDEX IF NOT EXISTS idx_match_drafts_updated_at ON match_drafts(updated_at);
    CREATE INDEX IF NOT EXISTS idx_room_events_room_id ON room_events(room_id);
    CREATE INDEX IF NOT EXISTS idx_bracket_seeds_room_id ON bracket_seeds(room_id);
  `);
  runMigrations(database);
}

function runMigrations(database: DatabaseSync) {
  const migrations = [
    {
      version: 1,
      apply: () => {
        ensureColumn(
          database,
          "rooms",
          "tournament_mode",
          "TEXT NOT NULL DEFAULT 'round_robin'",
        );
        ensureColumn(
          database,
          "rooms",
          "phase",
          "TEXT NOT NULL DEFAULT 'setup'",
        );
        ensureColumn(
          database,
          "rooms",
          "scoring_rule_json",
          `TEXT NOT NULL DEFAULT '${defaultScoringRuleJson}'`,
        );
        ensureColumn(
          database,
          "rooms",
          "group_count",
          "INTEGER NOT NULL DEFAULT 2",
        );
        ensureColumn(
          database,
          "rooms",
          "knockout_qualifiers_per_group",
          "INTEGER NOT NULL DEFAULT 2",
        );
        ensureColumn(
          database,
          "rooms",
          "is_completed",
          "INTEGER NOT NULL DEFAULT 0",
        );
        ensureColumn(database, "room_members", "group_label", "TEXT");
        ensureColumn(database, "room_members", "group_seed", "INTEGER");
        ensureColumn(
          database,
          "matches",
          "stage",
          "TEXT NOT NULL DEFAULT 'league'",
        );
        ensureColumn(database, "matches", "group_label", "TEXT");
        ensureColumn(database, "matches", "bracket_round", "INTEGER");
        ensureColumn(database, "matches", "bracket_position", "INTEGER");
        ensureColumn(database, "matches", "next_match_id", "TEXT");
        ensureColumn(database, "matches", "next_slot", "TEXT");
        database.exec(`
          CREATE TABLE IF NOT EXISTS bracket_seeds (
            id TEXT PRIMARY KEY,
            room_id BLOB NOT NULL REFERENCES rooms(id) ON DELETE CASCADE,
            seed_index INTEGER NOT NULL,
            member_id TEXT REFERENCES room_members(id) ON DELETE SET NULL,
            source_label TEXT,
            created_at TEXT NOT NULL,
            UNIQUE(room_id, seed_index)
          );

          CREATE INDEX IF NOT EXISTS idx_bracket_seeds_room_id ON bracket_seeds(room_id);
        `);
      },
    },
    {
      version: 2,
      apply: () => {
        removeAccountSchema(database);
      },
    },
    {
      version: 3,
      apply: () => {
        dropLegacyRoomPassword(database);
      },
    },
    {
      version: 4,
      apply: () => {
        database.exec(`
          CREATE TABLE IF NOT EXISTS match_drafts (
            match_id TEXT PRIMARY KEY REFERENCES matches(id) ON DELETE CASCADE,
            active_set_index INTEGER NOT NULL DEFAULT 0,
            swapped INTEGER NOT NULL DEFAULT 0,
            sets_json TEXT NOT NULL,
            updated_by_member_id TEXT REFERENCES room_members(id) ON DELETE SET NULL,
            updated_at TEXT NOT NULL
          );

          CREATE INDEX IF NOT EXISTS idx_match_drafts_updated_at ON match_drafts(updated_at);
        `);
      },
    },
    {
      version: 5,
      apply: () => {
        removeRoomMemberAccessSchema(database);
      },
    },
    {
      version: 6,
      apply: () => {
        addRoomMemberSortOrder(database);
      },
    },
    {
      version: 7,
      apply: () => {
        ensureColumn(
          database,
          "match_drafts",
          "swapped",
          "INTEGER NOT NULL DEFAULT 0",
        );
      },
    },
  ];

  for (const migration of migrations) {
    const applied = database
      .prepare("SELECT version FROM schema_migrations WHERE version = ?")
      .get(migration.version);

    if (applied) {
      continue;
    }

    migration.apply();
    database
      .prepare(
        "INSERT INTO schema_migrations (version, applied_at) VALUES (?, ?)",
      )
      .run(migration.version, nowIso());
  }
}

function removeAccountSchema(database: DatabaseSync) {
  const roomsHasCreator = hasColumn(database, "rooms", "creator_user_id");
  const membersHasUser = hasColumn(database, "room_members", "user_id");

  if (roomsHasCreator || membersHasUser) {
    database.exec("PRAGMA foreign_keys = OFF;");

    if (roomsHasCreator) {
      database.exec(`
        CREATE TABLE rooms_accountless (
          id BLOB PRIMARY KEY,
          code TEXT NOT NULL UNIQUE,
          name TEXT NOT NULL DEFAULT '',
          max_players INTEGER,
          allow_guests INTEGER NOT NULL DEFAULT 1,
          auto_approve INTEGER NOT NULL DEFAULT 1,
          match_format TEXT NOT NULL DEFAULT 'FT2',
          result_policy TEXT NOT NULL DEFAULT 'latest',
          tournament_mode TEXT NOT NULL DEFAULT 'round_robin',
          phase TEXT NOT NULL DEFAULT 'setup',
          scoring_rule_json TEXT NOT NULL DEFAULT '{"targetPoints":11,"winBy":2,"bestOfSets":3}',
          group_count INTEGER NOT NULL DEFAULT 2,
          knockout_qualifiers_per_group INTEGER NOT NULL DEFAULT 2,
          table_count INTEGER NOT NULL DEFAULT 1,
          table_numbers_json TEXT NOT NULL DEFAULT '["1"]',
          status TEXT NOT NULL DEFAULT 'setup',
          is_completed INTEGER NOT NULL DEFAULT 0,
          created_at TEXT NOT NULL,
          updated_at TEXT NOT NULL
        );

        INSERT INTO rooms_accountless (
          id, code, name, max_players, allow_guests,
          auto_approve, match_format, result_policy, tournament_mode, phase,
          scoring_rule_json, group_count, knockout_qualifiers_per_group,
          table_count, table_numbers_json, status, is_completed, created_at,
          updated_at
        )
        SELECT
          id, code, name, max_players, allow_guests,
          auto_approve, match_format, result_policy, tournament_mode, phase,
          scoring_rule_json, group_count, knockout_qualifiers_per_group,
          table_count, table_numbers_json, status, is_completed, created_at,
          updated_at
        FROM rooms;

        DROP TABLE rooms;
        ALTER TABLE rooms_accountless RENAME TO rooms;
      `);
    }

    if (membersHasUser) {
      database.exec(`
        CREATE TABLE room_members_accountless (
          id TEXT PRIMARY KEY,
          room_id BLOB NOT NULL REFERENCES rooms(id) ON DELETE CASCADE,
          display_name TEXT NOT NULL,
          group_label TEXT,
          group_seed INTEGER,
          sort_order INTEGER NOT NULL DEFAULT 0,
          created_at TEXT NOT NULL
        );

        INSERT INTO room_members_accountless (
          id, room_id, display_name, group_label, group_seed, sort_order, created_at
        )
        SELECT
          id, room_id, display_name, group_label, group_seed, 0, created_at
        FROM room_members;

        DROP TABLE room_members;
        ALTER TABLE room_members_accountless RENAME TO room_members;
      `);
    }

    database.exec("PRAGMA foreign_keys = ON;");
  }

  database.exec(`
    DROP TABLE IF EXISTS sessions;
    DROP TABLE IF EXISTS users;
    CREATE INDEX IF NOT EXISTS idx_room_members_room_id ON room_members(room_id);
    CREATE INDEX IF NOT EXISTS idx_matches_room_id ON matches(room_id);
    CREATE INDEX IF NOT EXISTS idx_submissions_match_id ON result_submissions(match_id);
    CREATE INDEX IF NOT EXISTS idx_room_events_room_id ON room_events(room_id);
    CREATE INDEX IF NOT EXISTS idx_bracket_seeds_room_id ON bracket_seeds(room_id);
  `);
}

function dropLegacyRoomPassword(database: DatabaseSync) {
  if (!hasColumn(database, "rooms", "password_hash")) {
    return;
  }

  database.exec("PRAGMA foreign_keys = OFF;");
  database.exec(`
    CREATE TABLE rooms_without_password (
      id BLOB PRIMARY KEY,
      code TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL DEFAULT '',
      max_players INTEGER,
      allow_guests INTEGER NOT NULL DEFAULT 1,
      auto_approve INTEGER NOT NULL DEFAULT 1,
      match_format TEXT NOT NULL DEFAULT 'FT2',
      result_policy TEXT NOT NULL DEFAULT 'latest',
      tournament_mode TEXT NOT NULL DEFAULT 'round_robin',
      phase TEXT NOT NULL DEFAULT 'setup',
      scoring_rule_json TEXT NOT NULL DEFAULT '{"targetPoints":11,"winBy":2,"bestOfSets":3}',
      group_count INTEGER NOT NULL DEFAULT 2,
      knockout_qualifiers_per_group INTEGER NOT NULL DEFAULT 2,
      table_count INTEGER NOT NULL DEFAULT 1,
      table_numbers_json TEXT NOT NULL DEFAULT '["1"]',
      status TEXT NOT NULL DEFAULT 'setup',
      is_completed INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    INSERT INTO rooms_without_password (
      id, code, name, max_players, allow_guests, auto_approve, match_format,
      result_policy, tournament_mode, phase, scoring_rule_json, group_count,
      knockout_qualifiers_per_group, table_count, table_numbers_json, status,
      is_completed, created_at, updated_at
    )
    SELECT
      id, code, name, max_players, allow_guests, auto_approve, match_format,
      result_policy, tournament_mode, phase, scoring_rule_json, group_count,
      knockout_qualifiers_per_group, table_count, table_numbers_json, status,
      is_completed, created_at, updated_at
    FROM rooms;

    DROP TABLE rooms;
    ALTER TABLE rooms_without_password RENAME TO rooms;
  `);
  database.exec("PRAGMA foreign_keys = ON;");
  database.exec(`
    CREATE INDEX IF NOT EXISTS idx_room_members_room_id ON room_members(room_id);
    CREATE INDEX IF NOT EXISTS idx_matches_room_id ON matches(room_id);
    CREATE INDEX IF NOT EXISTS idx_submissions_match_id ON result_submissions(match_id);
    CREATE INDEX IF NOT EXISTS idx_room_events_room_id ON room_events(room_id);
    CREATE INDEX IF NOT EXISTS idx_bracket_seeds_room_id ON bracket_seeds(room_id);
  `);
}

function removeRoomMemberAccessSchema(database: DatabaseSync) {
  const legacyColumns = ["guest_token", "password_hash", "role", "status"];

  if (
    !legacyColumns.some((columnName) =>
      hasColumn(database, "room_members", columnName),
    )
  ) {
    return;
  }

  database.exec("PRAGMA foreign_keys = OFF;");
  database.exec(`
    CREATE TABLE room_members_accessless (
      id TEXT PRIMARY KEY,
      room_id BLOB NOT NULL REFERENCES rooms(id) ON DELETE CASCADE,
      display_name TEXT NOT NULL,
      group_label TEXT,
      group_seed INTEGER,
      sort_order INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );

    INSERT INTO room_members_accessless (
      id, room_id, display_name, group_label, group_seed, sort_order, created_at
    )
    SELECT
      id, room_id, display_name, group_label, group_seed, 0, created_at
    FROM room_members;

    DROP TABLE room_members;
    ALTER TABLE room_members_accessless RENAME TO room_members;
  `);
  database.exec("PRAGMA foreign_keys = ON;");
  database.exec(`
    CREATE INDEX IF NOT EXISTS idx_room_members_room_id ON room_members(room_id);
    CREATE INDEX IF NOT EXISTS idx_matches_room_id ON matches(room_id);
    CREATE INDEX IF NOT EXISTS idx_submissions_match_id ON result_submissions(match_id);
    CREATE INDEX IF NOT EXISTS idx_match_drafts_updated_at ON match_drafts(updated_at);
    CREATE INDEX IF NOT EXISTS idx_room_events_room_id ON room_events(room_id);
    CREATE INDEX IF NOT EXISTS idx_bracket_seeds_room_id ON bracket_seeds(room_id);
  `);
}

function addRoomMemberSortOrder(database: DatabaseSync) {
  ensureColumn(
    database,
    "room_members",
    "sort_order",
    "INTEGER NOT NULL DEFAULT 0",
  );
  database.exec(`
    WITH ordered_members AS (
      SELECT
        id,
        ROW_NUMBER() OVER (
          PARTITION BY room_id
          ORDER BY created_at ASC, id ASC
        ) AS next_sort_order
      FROM room_members
    )
    UPDATE room_members
    SET sort_order = (
      SELECT next_sort_order
      FROM ordered_members
      WHERE ordered_members.id = room_members.id
    )
    WHERE sort_order = 0;
  `);
}

function hasColumn(
  database: DatabaseSync,
  tableName: string,
  columnName: string,
) {
  return database
    .prepare(`PRAGMA table_info(${tableName})`)
    .all()
    .some((column) => (column as { name: string }).name === columnName);
}

function ensureColumn(
  database: DatabaseSync,
  tableName: string,
  columnName: string,
  definition: string,
) {
  const columns = database
    .prepare(`PRAGMA table_info(${tableName})`)
    .all() as Array<{ name: string }>;

  if (columns.some((column) => column.name === columnName)) {
    return;
  }

  database.exec(
    `ALTER TABLE ${tableName} ADD COLUMN ${columnName} ${definition}`,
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
