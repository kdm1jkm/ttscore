import { getAll, getOne } from "./db.ts";
import { roomIdParam } from "./room-db-helpers.ts";
import { createPersistedMatchDraftSnapshot } from "./room-match-draft-snapshot.ts";
import { draftSetsOrFallback } from "./room-scoring.ts";
import type {
  MatchDraftSnapshot,
  MatchRow,
  MatchSnapshot,
  RoomRow,
} from "./room-types.ts";
import type { SetScore } from "./tournament.ts";

type MatchSetRow = {
  player_a_score: number | null;
  player_b_score: number | null;
  winner_side: "A" | "B" | null;
};

type MatchSetWithIdRow = MatchSetRow & {
  match_id: string;
};

type MatchDraftRow = {
  active_set_index: number;
  match_id: string;
  sets_json: string;
  updated_at: string;
};

type DraftSetsRow = {
  sets_json: string;
};

const matchSelect = `SELECT m.*, a.display_name AS player_a_name, b.display_name AS player_b_name
 FROM matches m
 JOIN room_members a ON a.id = m.player_a_member_id
 JOIN room_members b ON b.id = m.player_b_member_id`;

export function getMatch(room: RoomRow, matchId: string) {
  return getOne<MatchRow>(
    `${matchSelect}
     WHERE m.room_id = ? AND m.id = ?`,
    roomIdParam(room),
    matchId,
  );
}

function getMatches(room: RoomRow) {
  return getAll<MatchRow>(
    `${matchSelect}
     WHERE m.room_id = ?
     ORDER BY m.round_index ASC, m.sequence_index ASC`,
    roomIdParam(room),
  );
}

function getMatchSets(matchId: string) {
  return getAll<MatchSetRow>(
    `SELECT player_a_score, player_b_score, winner_side
     FROM match_sets
     WHERE match_id = ?
     ORDER BY set_index ASC`,
    matchId,
  ).map(setScoreFromRow);
}

export function currentMatchDraftSets(matchId: string) {
  const draft = getOne<DraftSetsRow>(
    "SELECT sets_json FROM match_drafts WHERE match_id = ?",
    matchId,
  );
  return draftSetsOrFallback(draft?.sets_json ?? null, getMatchSets(matchId));
}

export function loadMatchSnapshots(room: RoomRow): MatchSnapshot[] {
  const setsByMatchId = loadMatchSetsByMatchId(room);
  const draftsByMatchId = loadMatchDraftsByMatchId(room);

  return getMatches(room).map((match) =>
    matchSnapshotFromRow({ draftsByMatchId, match, setsByMatchId }),
  );
}

function matchSnapshotFromRow({
  draftsByMatchId,
  match,
  setsByMatchId,
}: {
  draftsByMatchId: Map<string, MatchDraftSnapshot>;
  match: MatchRow;
  setsByMatchId: Map<string, SetScore[]>;
}): MatchSnapshot {
  const { room_id: _roomId, ...snapshot } = match;

  return {
    ...snapshot,
    sets: setsByMatchId.get(match.id) ?? [],
    draft: draftsByMatchId.get(match.id) ?? null,
  };
}

function loadMatchSetsByMatchId(room: RoomRow) {
  const setsByMatchId = new Map<string, SetScore[]>();

  for (const set of getAll<MatchSetWithIdRow>(
    `SELECT ms.match_id, ms.player_a_score, ms.player_b_score, ms.winner_side
     FROM match_sets ms
     JOIN matches m ON m.id = ms.match_id
     WHERE m.room_id = ?
     ORDER BY ms.match_id ASC, ms.set_index ASC`,
    roomIdParam(room),
  )) {
    const sets = setsByMatchId.get(set.match_id) ?? [];
    sets.push(setScoreFromRow(set));
    setsByMatchId.set(set.match_id, sets);
  }

  return setsByMatchId;
}

function loadMatchDraftsByMatchId(room: RoomRow) {
  const draftsByMatchId = new Map<string, MatchDraftSnapshot>();

  for (const draft of getAll<MatchDraftRow>(
    `SELECT md.match_id, md.active_set_index, md.sets_json, md.updated_at
     FROM match_drafts md
     JOIN matches m ON m.id = md.match_id
     WHERE m.room_id = ?`,
    roomIdParam(room),
  )) {
    const snapshot = createPersistedMatchDraftSnapshot({
      activeSetIndex: draft.active_set_index,
      matchId: draft.match_id,
      roomCode: room.code,
      setsJson: draft.sets_json,
      updatedAt: draft.updated_at,
    });

    if (snapshot) {
      draftsByMatchId.set(draft.match_id, snapshot);
    }
  }

  return draftsByMatchId;
}

function setScoreFromRow(row: MatchSetRow) {
  return {
    playerAScore: row.player_a_score ?? 0,
    playerBScore: row.player_b_score ?? 0,
    ...(row.winner_side ? { winner: row.winner_side } : {}),
  };
}
