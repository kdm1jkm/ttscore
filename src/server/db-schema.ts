export const defaultScoringRuleJson =
  '{"targetPoints":11,"winBy":2,"bestOfSets":3}';

export const initialSchemaSql = `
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
`;
