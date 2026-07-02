import "server-only";

import { mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { DatabaseSync } from "node:sqlite";

let db: DatabaseSync | undefined;

const databasePath =
  process.env.TTSCORE_DB_PATH || join(process.cwd(), ".data", "ttscore.sqlite");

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

export function normalizeEmail(email: string) {
  return email.trim().toLowerCase();
}

function initializeSchema(database: DatabaseSync) {
  database.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      email TEXT NOT NULL UNIQUE,
      display_name TEXT NOT NULL,
      password_hash TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS sessions (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      expires_at TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS rooms (
      id BLOB PRIMARY KEY,
      code TEXT NOT NULL UNIQUE,
      creator_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      name TEXT NOT NULL DEFAULT '',
      password_hash TEXT,
      max_players INTEGER,
      allow_guests INTEGER NOT NULL DEFAULT 1,
      auto_approve INTEGER NOT NULL DEFAULT 1,
      match_format TEXT NOT NULL DEFAULT 'FT2',
      result_policy TEXT NOT NULL DEFAULT 'confirm',
      table_count INTEGER NOT NULL DEFAULT 1,
      table_numbers_json TEXT NOT NULL DEFAULT '["1"]',
      status TEXT NOT NULL DEFAULT 'setup',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS room_members (
      id TEXT PRIMARY KEY,
      room_id BLOB NOT NULL REFERENCES rooms(id) ON DELETE CASCADE,
      user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
      guest_token TEXT,
      display_name TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'player',
      status TEXT NOT NULL DEFAULT 'pending',
      created_at TEXT NOT NULL,
      UNIQUE(room_id, user_id),
      UNIQUE(room_id, guest_token)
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

    CREATE TABLE IF NOT EXISTS room_events (
      id TEXT PRIMARY KEY,
      room_id BLOB NOT NULL REFERENCES rooms(id) ON DELETE CASCADE,
      type TEXT NOT NULL,
      payload_json TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_sessions_user_id ON sessions(user_id);
    CREATE INDEX IF NOT EXISTS idx_room_members_room_id ON room_members(room_id);
    CREATE INDEX IF NOT EXISTS idx_matches_room_id ON matches(room_id);
    CREATE INDEX IF NOT EXISTS idx_submissions_match_id ON result_submissions(match_id);
    CREATE INDEX IF NOT EXISTS idx_room_events_room_id ON room_events(room_id);
  `);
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
