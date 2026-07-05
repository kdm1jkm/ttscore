import { getDb, nowIso } from "./db.ts";
import { assertRoomIsOpen } from "./room-db-helpers.ts";
import { getMatch, getMatchSets } from "./room-match-queries.ts";
import { isFinalMatchStatus, parseScoringRule } from "./room-model.ts";
import { deleteMatchDraft, replaceConfirmedSets } from "./room-result-sets.ts";
import { clampDraftIndex, sanitizeDraftSets } from "./room-scoring.ts";
import type { MatchDraftSnapshot, MatchRow, RoomRow } from "./room-types.ts";
import { type SetScore, validateResult, validSetWindow } from "./tournament.ts";

export type MatchStateSaveResult =
  | { kind: "draft"; draft: MatchDraftSnapshot; refreshRoom: boolean }
  | { kind: "final"; draft: MatchDraftSnapshot; matchId: string }
  | { kind: "clear"; matchId: string; refreshRoom: boolean };

// ponytail: single-process SQLite app; replace with per-match locks if this becomes multi-process.
let draftChangeQueue = Promise.resolve();

export async function saveMatchDraft(
  room: RoomRow,
  input: {
    matchId: string;
    activeSetIndex: number;
    sets: SetScore[];
  },
) {
  assertRoomIsOpen(room);

  const match = getMatch(room, input.matchId);

  if (!match) {
    throw new Error("경기를 찾을 수 없습니다.");
  }

  const scoringRule = parseScoringRule(room);
  const sets = sanitizeDraftSets(input.sets, scoringRule);

  if (sets.length === 0) {
    throw new Error("진행 점수를 찾을 수 없습니다.");
  }

  const activeSetIndex = clampDraftIndex(input.activeSetIndex, sets.length);
  const updatedAt = nowIso();
  const draft = {
    roomCode: room.code,
    matchId: match.id,
    activeSetIndex,
    sets,
    updatedAt: Date.parse(updatedAt),
  } satisfies MatchDraftSnapshot;
  const setWindow = validSetWindow(sets, scoringRule);
  const finalSets = setWindow.completedSets;
  const validation = validateResult(room.match_format, finalSets, scoringRule);

  getDb().exec("BEGIN");
  try {
    if (validation.ok) {
      saveFinalMatchSets(match.id, finalSets, match.status);
      getDb().exec("COMMIT");
      return { kind: "final", draft, matchId: match.id };
    }

    if (!hasEffectiveDraftProgress(sets, scoringRule)) {
      clearMatchProgress(match.id);
      getDb().exec("COMMIT");
      return {
        kind: "clear",
        matchId: match.id,
        refreshRoom: match.status !== "scheduled",
      };
    }

    saveInProgressDraft(match.id, activeSetIndex, sets, updatedAt);
    getDb().exec("COMMIT");
    return {
      kind: "draft",
      draft,
      refreshRoom: match.status !== "in_progress",
    };
  } catch (error) {
    getDb().exec("ROLLBACK");
    throw error;
  }
}

function saveFinalMatchSets(
  matchId: string,
  finalSets: SetScore[],
  currentStatus: MatchRow["status"],
) {
  replaceConfirmedSets(matchId, finalSets);
  deleteMatchDraft(matchId);
  getDb()
    .prepare("UPDATE matches SET status = ? WHERE id = ?")
    .run(
      isFinalMatchStatus(currentStatus) ? "corrected" : "completed",
      matchId,
    );
}

function clearMatchProgress(matchId: string) {
  replaceConfirmedSets(matchId, []);
  deleteMatchDraft(matchId);
  getDb()
    .prepare("UPDATE matches SET status = 'scheduled' WHERE id = ?")
    .run(matchId);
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
  getDb()
    .prepare(
      `UPDATE matches
       SET status = 'in_progress'
       WHERE id = ?`,
    )
    .run(matchId);
}

function hasEffectiveDraftProgress(
  sets: SetScore[],
  scoringRule: ReturnType<typeof parseScoringRule>,
) {
  return validSetWindow(sets, scoringRule).hasProgress;
}

export async function changeMatchDraftScore(
  room: RoomRow,
  input: {
    delta?: number;
    matchId: string;
    player: "A" | "B";
    score?: number;
    setIndex: number;
  },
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
  input: {
    delta?: number;
    matchId: string;
    player: "A" | "B";
    score?: number;
    setIndex: number;
  },
) {
  const match = getMatch(room, input.matchId);

  if (!match) {
    throw new Error("경기를 찾을 수 없습니다.");
  }

  const scoringRule = parseScoringRule(room);
  const sets = currentMatchDraftSets(match.id);
  const setIndex = clampDraftIndex(input.setIndex, scoringRule.bestOfSets);

  while (sets.length <= setIndex) {
    sets.push({ playerAScore: 0, playerBScore: 0 });
  }

  const scoreKey = input.player === "A" ? "playerAScore" : "playerBScore";
  const currentScore = sets[setIndex]?.[scoreKey] ?? 0;
  const nextScore =
    typeof input.delta === "number"
      ? currentScore + Math.trunc(input.delta)
      : (input.score ?? currentScore);

  sets[setIndex] = {
    ...sets[setIndex],
    [scoreKey]: nextScore,
  };
  const sanitizedSets = sanitizeDraftSets(sets, scoringRule);
  const activeSetIndex = Math.min(
    validSetWindow(sanitizedSets, scoringRule).progressSetIndex,
    scoringRule.bestOfSets - 1,
  );

  return saveMatchDraft(room, {
    matchId: match.id,
    activeSetIndex,
    sets,
  });
}

function currentMatchDraftSets(matchId: string) {
  const draft = getDb()
    .prepare("SELECT sets_json FROM match_drafts WHERE match_id = ?")
    .get(matchId) as { sets_json: string } | undefined;

  if (draft) {
    try {
      const sets = JSON.parse(draft.sets_json) as SetScore[];

      if (Array.isArray(sets)) {
        return sets;
      }
    } catch {}
  }

  return getMatchSets(matchId);
}
