import { nowIso, withTransaction } from "./db.ts";
import { assertRoomIsOpen } from "./room-db-helpers.ts";
import {
  matchStartingSetScore,
  memberSkillLevelsById,
} from "./room-handicap.ts";
import {
  matchDraftPersistenceDecision,
  matchDraftRoomRefreshNeeded,
} from "./room-match-draft-decision.ts";
import { createMatchDraftSnapshot } from "./room-match-draft-snapshot.ts";
import {
  clearMatchProgress,
  saveFinalMatchSets,
  saveInProgressDraft,
} from "./room-match-draft-storage.ts";
import { currentMatchDraftSets, getMatch } from "./room-match-queries.ts";
import { loadRoomMembers } from "./room-members.ts";
import { roomMessages } from "./room-messages.ts";
import { parseHandicapSettings, parseScoringRule } from "./room-model.ts";
import {
  applyDraftScoreChangeResult,
  clampDraftIndex,
  type DraftScoreChange,
  sanitizeDraftSets,
} from "./room-scoring.ts";
import type { MatchDraftSnapshot, MatchRow, RoomRow } from "./room-types.ts";
import type { ScoringRule, SetScore } from "./tournament.ts";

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
    throw new Error(roomMessages.matchNotFound);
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
    throw new Error(roomMessages.missingProgressScore);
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
  const decision = matchDraftPersistenceDecision({
    matchFormat: room.match_format,
    scoringRule,
    sets,
  });

  return withTransaction(() => {
    return persistMatchDraftDecision({
      activeSetIndex,
      decision,
      draft,
      match,
      sets,
      updatedAt,
    });
  });
}

function persistMatchDraftDecision({
  activeSetIndex,
  decision,
  draft,
  match,
  sets,
  updatedAt,
}: {
  activeSetIndex: number;
  decision: ReturnType<typeof matchDraftPersistenceDecision>;
  draft: MatchDraftSnapshot;
  match: MatchRow;
  sets: SetScore[];
  updatedAt: string;
}): MatchDraftSaveResult {
  if (decision.kind === "final") {
    saveFinalMatchSets(match.id, decision.finalSets, match.status);
    return { kind: "final", draft, matchId: match.id };
  }

  if (decision.kind === "clear") {
    clearMatchProgress(match.id);
    return {
      kind: "clear",
      matchId: match.id,
      refreshRoom: matchDraftRoomRefreshNeeded({
        currentStatus: match.status,
        decisionKind: decision.kind,
      }),
    };
  }

  saveInProgressDraft({
    activeSetIndex,
    matchId: match.id,
    sets,
    updatedAt,
  });
  return {
    kind: "draft",
    draft,
    refreshRoom: matchDraftRoomRefreshNeeded({
      currentStatus: match.status,
      decisionKind: decision.kind,
    }),
  };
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
  const currentSets = currentMatchDraftSets(match.id);
  const { activeSetIndex, sets } = applyDraftScoreChangeResult(
    seedHandicapStartingSet(room, match, currentSets),
    input,
    scoringRule,
  );

  return saveMatchDraftForMatch(room, match, scoringRule, {
    activeSetIndex,
    sets,
  });
}

function seedHandicapStartingSet(
  room: RoomRow,
  match: MatchRow,
  sets: SetScore[],
) {
  if (!shouldSeedHandicapStartingSet(sets)) {
    return sets;
  }

  return [
    matchStartingSetScore({
      match,
      settings: parseHandicapSettings(room),
      skillLevelsById: memberSkillLevelsById(
        loadRoomMembers(room).map((member) => ({
          id: member.id,
          displayName: member.display_name,
          skillLevel: member.skill_level,
        })),
      ),
    }),
  ];
}

function shouldSeedHandicapStartingSet(sets: SetScore[]) {
  return (
    sets.length === 0 ||
    (sets.length === 1 &&
      sets[0].playerAScore === 0 &&
      sets[0].playerBScore === 0)
  );
}
