import {
  maximumDisplayNameLength,
  minimumDisplayNameLength,
} from "../lib/room-rules.ts";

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
    max_handicap INTEGER NOT NULL DEFAULT 5 CHECK(max_handicap BETWEEN 0 AND 10)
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
    player_a_score INTEGER NOT NULL CHECK(player_a_score BETWEEN 0 AND 99),
    player_b_score INTEGER NOT NULL CHECK(player_b_score BETWEEN 0 AND 99),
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
