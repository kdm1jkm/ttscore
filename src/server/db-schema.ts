import { sql } from "drizzle-orm";
import {
  blob,
  check,
  index,
  integer,
  sqliteTable,
  text,
  uniqueIndex,
} from "drizzle-orm/sqlite-core";
import {
  maximumDisplayNameLength,
  minimumDisplayNameLength,
} from "../lib/room-rules.ts";

export const rooms = sqliteTable(
  "rooms",
  {
    id: blob("id", { mode: "buffer" }).primaryKey(),
    name: text("name").notNull().default(""),
    matchFormat: text("match_format", { enum: ["FT1", "FT2", "FT3", "FT4"] })
      .notNull()
      .default("FT2"),
    phase: text("phase", { enum: ["setup", "league", "completed"] })
      .notNull()
      .default("setup"),
    scoringRuleJson: text("scoring_rule_json")
      .notNull()
      .default('{"targetPoints":11,"winBy":2,"bestOfSets":3}'),
    handicapEnabled: integer("handicap_enabled").notNull().default(0),
    handicapFormula: text("handicap_formula", { enum: ["1+1", "2+1"] })
      .notNull()
      .default("1+1"),
    maxHandicap: integer("max_handicap").notNull().default(5),
  },
  (table) => [
    check(
      "rooms_id_uuid_v7",
      sql`length(${table.id}) = 16 and substr(hex(${table.id}), 13, 1) = '7' and substr(hex(${table.id}), 17, 1) in ('8', '9', 'A', 'B')`,
    ),
    check(
      "rooms_match_format",
      sql`${table.matchFormat} in ('FT1', 'FT2', 'FT3', 'FT4')`,
    ),
    check(
      "rooms_phase",
      sql`${table.phase} in ('setup', 'league', 'completed')`,
    ),
    check("rooms_handicap_enabled", sql`${table.handicapEnabled} in (0, 1)`),
    check("rooms_max_handicap", sql`${table.maxHandicap} between 0 and 10`),
  ],
);

export const roomMembers = sqliteTable(
  "room_members",
  {
    id: text("id").primaryKey(),
    roomId: blob("room_id", { mode: "buffer" })
      .notNull()
      .references(() => rooms.id, { onDelete: "cascade" }),
    displayName: text("display_name").notNull(),
    skillLevel: integer("skill_level").notNull().default(10),
    sortOrder: integer("sort_order").notNull().default(0),
  },
  (table) => [
    check(
      "room_members_id_uuid_v7",
      sql`length(${table.id}) = 36 and substr(${table.id}, 15, 1) = '7' and substr(${table.id}, 20, 1) in ('8', '9', 'a', 'b')`,
    ),
    check("room_members_room_id_length", sql`length(${table.roomId}) = 16`),
    check(
      "room_members_display_name_length",
      sql`length(${table.displayName}) between ${minimumDisplayNameLength} and ${maximumDisplayNameLength}`,
    ),
    check(
      "room_members_skill_level",
      sql`${table.skillLevel} between 1 and 10`,
    ),
    check("room_members_sort_order", sql`${table.sortOrder} >= 0`),
    uniqueIndex("room_members_room_id_display_name_unique").on(
      table.roomId,
      table.displayName,
    ),
    index("idx_room_members_room_id").on(table.roomId),
  ],
);

export const matches = sqliteTable(
  "matches",
  {
    id: text("id").primaryKey(),
    roomId: blob("room_id", { mode: "buffer" })
      .notNull()
      .references(() => rooms.id, { onDelete: "cascade" }),
    roundIndex: integer("round_index").notNull(),
    sequenceIndex: integer("sequence_index").notNull(),
    playerAMemberId: text("player_a_member_id")
      .notNull()
      .references(() => roomMembers.id, { onDelete: "cascade" }),
    playerBMemberId: text("player_b_member_id")
      .notNull()
      .references(() => roomMembers.id, { onDelete: "cascade" }),
    status: text("status", {
      enum: ["scheduled", "in_progress", "completed", "corrected"],
    })
      .notNull()
      .default("scheduled"),
  },
  (table) => [
    check(
      "matches_id_uuid_v7",
      sql`length(${table.id}) = 36 and substr(${table.id}, 15, 1) = '7' and substr(${table.id}, 20, 1) in ('8', '9', 'a', 'b')`,
    ),
    check("matches_room_id_length", sql`length(${table.roomId}) = 16`),
    check("matches_round_index", sql`${table.roundIndex} >= 1`),
    check("matches_sequence_index", sql`${table.sequenceIndex} >= 1`),
    check(
      "matches_distinct_players",
      sql`${table.playerAMemberId} <> ${table.playerBMemberId}`,
    ),
    check(
      "matches_status",
      sql`${table.status} in ('scheduled', 'in_progress', 'completed', 'corrected')`,
    ),
    uniqueIndex("matches_room_id_players_unique").on(
      table.roomId,
      table.playerAMemberId,
      table.playerBMemberId,
    ),
    index("idx_matches_room_id").on(table.roomId),
  ],
);

export const matchSets = sqliteTable(
  "match_sets",
  {
    matchId: text("match_id")
      .notNull()
      .references(() => matches.id, { onDelete: "cascade" }),
    setIndex: integer("set_index").notNull(),
    playerAScore: integer("player_a_score").notNull(),
    playerBScore: integer("player_b_score").notNull(),
  },
  (table) => [
    check(
      "match_sets_match_id_uuid_v7",
      sql`length(${table.matchId}) = 36 and substr(${table.matchId}, 15, 1) = '7' and substr(${table.matchId}, 20, 1) in ('8', '9', 'a', 'b')`,
    ),
    check("match_sets_set_index", sql`${table.setIndex} between 1 and 7`),
    check(
      "match_sets_player_a_score",
      sql`${table.playerAScore} between 0 and 99`,
    ),
    check(
      "match_sets_player_b_score",
      sql`${table.playerBScore} between 0 and 99`,
    ),
    uniqueIndex("match_sets_match_id_set_index_unique").on(
      table.matchId,
      table.setIndex,
    ),
  ],
);

export const matchDrafts = sqliteTable(
  "match_drafts",
  {
    matchId: text("match_id")
      .primaryKey()
      .references(() => matches.id, { onDelete: "cascade" }),
    activeSetIndex: integer("active_set_index").notNull().default(0),
    setsJson: text("sets_json").notNull(),
    updatedAt: text("updated_at").notNull(),
  },
  (table) => [
    check(
      "match_drafts_match_id_uuid_v7",
      sql`length(${table.matchId}) = 36 and substr(${table.matchId}, 15, 1) = '7' and substr(${table.matchId}, 20, 1) in ('8', '9', 'a', 'b')`,
    ),
    check(
      "match_drafts_active_set_index",
      sql`${table.activeSetIndex} between 0 and 6`,
    ),
    check(
      "match_drafts_sets_json_length",
      sql`length(${table.setsJson}) <= 2048`,
    ),
    index("idx_match_drafts_updated_at").on(table.updatedAt),
  ],
);

export const initialSchemaSql = `
  CREATE TABLE IF NOT EXISTS rooms (
    id BLOB PRIMARY KEY
      CHECK(
        length(id) = 16
        AND substr(hex(id), 13, 1) = '7'
        AND substr(hex(id), 17, 1) IN ('8', '9', 'A', 'B')
      ),
    name TEXT NOT NULL DEFAULT '',
    match_format TEXT NOT NULL DEFAULT 'FT2'
      CHECK(match_format IN ('FT1', 'FT2', 'FT3', 'FT4')),
    phase TEXT NOT NULL DEFAULT 'setup'
      CHECK(phase IN ('setup', 'league', 'completed')),
    scoring_rule_json TEXT NOT NULL DEFAULT '{"targetPoints":11,"winBy":2,"bestOfSets":3}',
    handicap_enabled INTEGER NOT NULL DEFAULT 0 CHECK(handicap_enabled IN (0, 1)),
    handicap_formula TEXT NOT NULL DEFAULT '1+1'
      CHECK(handicap_formula IN ('1+1', '2+1')),
    max_handicap INTEGER NOT NULL DEFAULT 5 CHECK(max_handicap BETWEEN 0 AND 10),
    detailed_score_enabled INTEGER NOT NULL DEFAULT 1
      CHECK(detailed_score_enabled IN (0, 1))
  );

  CREATE TABLE IF NOT EXISTS room_members (
    id TEXT PRIMARY KEY
      CHECK(length(id) = 36 AND substr(id, 15, 1) = '7' AND substr(id, 20, 1) IN ('8', '9', 'a', 'b')),
    room_id BLOB NOT NULL REFERENCES rooms(id) ON DELETE CASCADE
      CHECK(length(room_id) = 16),
    display_name TEXT NOT NULL CHECK(length(display_name) BETWEEN ${minimumDisplayNameLength} AND ${maximumDisplayNameLength}),
    skill_level INTEGER NOT NULL DEFAULT 10 CHECK(skill_level BETWEEN 1 AND 10),
    sort_order INTEGER NOT NULL DEFAULT 0 CHECK(sort_order >= 0),
    UNIQUE(room_id, display_name)
  );

  CREATE TABLE IF NOT EXISTS matches (
    id TEXT PRIMARY KEY
      CHECK(length(id) = 36 AND substr(id, 15, 1) = '7' AND substr(id, 20, 1) IN ('8', '9', 'a', 'b')),
    room_id BLOB NOT NULL REFERENCES rooms(id) ON DELETE CASCADE
      CHECK(length(room_id) = 16),
    round_index INTEGER NOT NULL CHECK(round_index >= 1),
    sequence_index INTEGER NOT NULL CHECK(sequence_index >= 1),
    player_a_member_id TEXT NOT NULL REFERENCES room_members(id) ON DELETE CASCADE,
    player_b_member_id TEXT NOT NULL REFERENCES room_members(id) ON DELETE CASCADE,
    status TEXT NOT NULL DEFAULT 'scheduled'
      CHECK(status IN ('scheduled', 'in_progress', 'completed', 'corrected')),
    CHECK(player_a_member_id <> player_b_member_id),
    UNIQUE(room_id, player_a_member_id, player_b_member_id)
  );

  CREATE TABLE IF NOT EXISTS match_sets (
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

  CREATE TABLE IF NOT EXISTS match_drafts (
    match_id TEXT PRIMARY KEY REFERENCES matches(id) ON DELETE CASCADE
      CHECK(length(match_id) = 36 AND substr(match_id, 15, 1) = '7' AND substr(match_id, 20, 1) IN ('8', '9', 'a', 'b')),
    active_set_index INTEGER NOT NULL DEFAULT 0 CHECK(active_set_index BETWEEN 0 AND 6),
    sets_json TEXT NOT NULL CHECK(length(sets_json) <= 2048),
    updated_at TEXT NOT NULL
  );

  CREATE INDEX IF NOT EXISTS idx_room_members_room_id ON room_members(room_id);
  CREATE INDEX IF NOT EXISTS idx_matches_room_id ON matches(room_id);
  CREATE INDEX IF NOT EXISTS idx_match_drafts_updated_at ON match_drafts(updated_at);
`;
