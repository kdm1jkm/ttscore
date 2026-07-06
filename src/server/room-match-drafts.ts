import { getDb, nowIso, withTransaction } from "./db.ts";
import { assertRoomIsOpen } from "./room-db-helpers.ts";
import { currentMatchDraftSets, getMatch } from "./room-match-queries.ts";
import { parseScoringRule } from "./room-model.ts";
import {
  activeDraftSetIndex,
  applyDraftScoreChange,
  clampDraftIndex,
  type DraftScoreChange,
  sanitizeDraftSets,
} from "./room-scoring.ts";
import type { MatchDraftSnapshot, MatchRow, RoomRow } from "./room-types.ts";
import {
  isFinalMatchStatus,
  type MatchStatus,
  type ScoringRule,
  type SetScore,
  validateResult,
  validSetWindow,
} from "./tournament.ts";

export type SaveMatchDraftInput = {
  activeSetIndex: number;
  matchId: string;
  sets: SetScore[];
};

export type ChangeMatchDraftScoreInput = DraftScoreChange & {
  matchId: string;
};

export type MatchDraftSaveResult =
  | {
      draft: MatchDraftSnapshot;
      kind: "draft";
      refreshRoom: boolean;
    }
  | {
      draft: MatchDraftSnapshot;
      kind: "final";
      matchId: string;
    }
  | {
      kind: "clear";
      matchId: string;
      refreshRoom: boolean;
    };

type MatchDraftSnapshotInput = {
  activeSetIndex: number;
  matchId: string;
  roomCode: string;
  sets: SetScore[];
  updatedAt: string;
};

// ponytail: single-process SQLite app; replace with per-match locks if this becomes multi-process.
let draftChangeQueue = Promise.resolve();

export async function saveMatchDraft(
  room: RoomRow,
  input: SaveMatchDraftInput,
) {
  assertRoomIsOpen(room);

  const match = requireMatch(room, input.matchId);
  const scoringRule = parseScoringRule(room);
  const sets = sanitizeDraftSets(input.sets, scoringRule);

  return saveMatchDraftForMatch(room, match, scoringRule, {
    activeSetIndex: input.activeSetIndex,
    sets,
  });
}

function requireMatch(room: RoomRow, matchId: string) {
  const match = getMatch(room, matchId);
  if (!match) {
    throw new Error("경기를 찾을 수 없습니다.");
  }

  return match;
}

function saveMatchDraftForMatch(
  room: RoomRow,
  match: MatchRow,
  scoringRule: ScoringRule,
  input: {
    activeSetIndex: number;
    sets: SetScore[];
  },
): MatchDraftSaveResult {
  const sets = input.sets;
  if (sets.length === 0) {
    throw new Error("진행 점수를 찾을 수 없습니다.");
  }

  const activeSetIndex = clampDraftIndex(input.activeSetIndex, sets.length);
  const updatedAt = nowIso();
  const draft = createMatchDraftSnapshot({
    activeSetIndex,
    matchId: match.id,
    roomCode: room.code,
    sets,
    updatedAt,
  });
  const setWindow = validSetWindow(sets, scoringRule);
  const finalSets = setWindow.completedSets;
  const validation = validateResult(room.match_format, finalSets, scoringRule);

  return withTransaction(() => {
    if (validation.ok) {
      saveFinalMatchSets(match.id, finalSets, match.status);
      return { kind: "final", draft, matchId: match.id };
    }

    if (!setWindow.hasProgress) {
      clearMatchProgress(match.id);
      return {
        kind: "clear",
        matchId: match.id,
        refreshRoom: match.status !== "scheduled",
      };
    }

    saveInProgressDraft(match.id, activeSetIndex, sets, updatedAt);
    return {
      kind: "draft",
      draft,
      refreshRoom: match.status !== "in_progress",
    };
  });
}

function createMatchDraftSnapshot(input: MatchDraftSnapshotInput) {
  return {
    roomCode: input.roomCode,
    matchId: input.matchId,
    activeSetIndex: input.activeSetIndex,
    sets: input.sets,
    updatedAt: Date.parse(input.updatedAt),
  } satisfies MatchDraftSnapshot;
}

export async function changeMatchDraftScore(
  room: RoomRow,
  input: ChangeMatchDraftScoreInput,
) {
  const nextChange = draftChangeQueue.then(
    () => changeMatchDraftScoreNow(room, input),
    () => changeMatchDraftScoreNow(room, input),
  );

  draftChangeQueue = nextChange.then(
    () => {},
    () => {},
  );

  return nextChange;
}

async function changeMatchDraftScoreNow(
  room: RoomRow,
  input: ChangeMatchDraftScoreInput,
) {
  assertRoomIsOpen(room);

  const match = requireMatch(room, input.matchId);
  const scoringRule = parseScoringRule(room);
  const sets = applyDraftScoreChange(
    currentMatchDraftSets(match.id),
    input,
    scoringRule,
  );
  const activeSetIndex = activeDraftSetIndex(sets, scoringRule);

  return saveMatchDraftForMatch(room, match, scoringRule, {
    activeSetIndex,
    sets,
  });
}

function saveFinalMatchSets(
  matchId: string,
  finalSets: SetScore[],
  currentStatus: MatchStatus,
) {
  replaceSavedMatchResult(matchId, finalSets);
  updateMatchStatus(
    matchId,
    isFinalMatchStatus(currentStatus) ? "corrected" : "completed",
  );
}

function clearMatchProgress(matchId: string) {
  replaceSavedMatchResult(matchId, []);
  updateMatchStatus(matchId, "scheduled");
}

function saveInProgressDraft(
  matchId: string,
  activeSetIndex: number,
  sets: SetScore[],
  updatedAt: string,
) {
  replaceConfirmedSets(matchId, []);
  getDb()
    .prepare(
      `INSERT INTO match_drafts (
        match_id, active_set_index, sets_json, updated_at
      ) VALUES (?, ?, ?, ?)
      ON CONFLICT(match_id) DO UPDATE SET
        active_set_index = excluded.active_set_index,
        sets_json = excluded.sets_json,
        updated_at = excluded.updated_at`,
    )
    .run(matchId, activeSetIndex, JSON.stringify(sets), updatedAt);
  updateMatchStatus(matchId, "in_progress");
}

function updateMatchStatus(matchId: string, status: MatchStatus) {
  getDb()
    .prepare("UPDATE matches SET status = ? WHERE id = ?")
    .run(status, matchId);
}

function replaceSavedMatchResult(matchId: string, sets: SetScore[]) {
  replaceConfirmedSets(matchId, sets);
  deleteMatchDraft(matchId);
}

function replaceConfirmedSets(matchId: string, sets: SetScore[]) {
  getDb().prepare("DELETE FROM match_sets WHERE match_id = ?").run(matchId);

  const insertSet = getDb().prepare(
    `INSERT INTO match_sets (
      match_id, set_index, player_a_score, player_b_score
    ) VALUES (?, ?, ?, ?)`,
  );

  sets.forEach((set, index) => {
    insertSet.run(matchId, index + 1, set.playerAScore, set.playerBScore);
  });
}

function deleteMatchDraft(matchId: string) {
  getDb().prepare("DELETE FROM match_drafts WHERE match_id = ?").run(matchId);
}
