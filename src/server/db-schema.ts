export const defaultScoringRuleJson =
  '{"targetPoints":11,"winBy":2,"bestOfSets":3}';

export const initialSchemaSql = `
  CREATE TABLE IF NOT EXISTS rooms (
    id BLOB PRIMARY KEY,
    name TEXT NOT NULL DEFAULT '',
    match_format TEXT NOT NULL DEFAULT 'FT2',
    phase TEXT NOT NULL DEFAULT 'setup',
    scoring_rule_json TEXT NOT NULL DEFAULT '{"targetPoints":11,"winBy":2,"bestOfSets":3}'
  );

  CREATE TABLE IF NOT EXISTS room_members (
    id TEXT PRIMARY KEY,
    room_id BLOB NOT NULL REFERENCES rooms(id) ON DELETE CASCADE,
    display_name TEXT NOT NULL,
    sort_order INTEGER NOT NULL DEFAULT 0
  );

  CREATE TABLE IF NOT EXISTS matches (
    id TEXT PRIMARY KEY,
    room_id BLOB NOT NULL REFERENCES rooms(id) ON DELETE CASCADE,
    round_index INTEGER NOT NULL,
    sequence_index INTEGER NOT NULL,
    player_a_member_id TEXT NOT NULL REFERENCES room_members(id) ON DELETE CASCADE,
    player_b_member_id TEXT NOT NULL REFERENCES room_members(id) ON DELETE CASCADE,
    status TEXT NOT NULL DEFAULT 'scheduled'
  );

  CREATE TABLE IF NOT EXISTS match_sets (
    match_id TEXT NOT NULL REFERENCES matches(id) ON DELETE CASCADE,
    set_index INTEGER NOT NULL,
    player_a_score INTEGER NOT NULL,
    player_b_score INTEGER NOT NULL,
    UNIQUE(match_id, set_index)
  );

  CREATE TABLE IF NOT EXISTS match_drafts (
    match_id TEXT PRIMARY KEY REFERENCES matches(id) ON DELETE CASCADE,
    active_set_index INTEGER NOT NULL DEFAULT 0,
    sets_json TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );

  CREATE INDEX IF NOT EXISTS idx_room_members_room_id ON room_members(room_id);
  CREATE INDEX IF NOT EXISTS idx_matches_room_id ON matches(room_id);
  CREATE INDEX IF NOT EXISTS idx_match_drafts_updated_at ON match_drafts(updated_at);
`;
