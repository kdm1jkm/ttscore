import type { WithId } from "../../../lib/id-index.ts";
import {
  appendScoreDigit,
  backspaceScoreText,
  scoreTextValue,
} from "../../../lib/score-keypad.ts";
import { clampScoreValue } from "../../../lib/score-values.ts";
import { activeDraftSetIndex } from "../../../server/room-scoring.ts";
import {
  paddedSetSlots,
  type ScoringRule,
  type SetScore,
} from "../../../server/tournament.ts";
import {
  type MatchDrafts,
  type MatchTableMatch,
  sourceSetsForMatch,
} from "./room-match-utils.ts";

export type MatchSetEditPlayer = "A" | "B";
type MatchSetTarget = {
  match: WithId;
  setIndex: number;
};
type MatchSetEditState = MatchSetTarget & {
  sets: SetScore[];
};

export function editableSetsForMatch(
  match: MatchTableMatch,
  matchDrafts: MatchDrafts,
  scoringRule: ScoringRule,
) {
  return paddedSetSlots(
    sourceSetsForMatch(match, matchDrafts, { preferEmptyDraft: false }),
    scoringRule,
  );
}

export function updateSetScore(
  sets: SetScore[],
  {
    player,
    setIndex,
    nextValue,
  }: {
    player: MatchSetEditPlayer;
    setIndex: number;
    nextValue: (current: number) => number;
  },
) {
  return sets.map((set, index) => {
    if (index !== setIndex) {
      return set;
    }

    return updatePlayerSetScore(set, player, nextValue);
  });
}

export function updatedEditedSetTargetScore<Target extends MatchSetEditState>(
  current: Target | null,
  player: MatchSetEditPlayer,
  nextValue: (current: number) => number,
) {
  return current
    ? {
        ...current,
        sets: updateSetScore(current.sets, {
          nextValue,
          player,
          setIndex: current.setIndex,
        }),
      }
    : current;
}

function updatePlayerSetScore(
  set: SetScore,
  player: MatchSetEditPlayer,
  nextValue: (current: number) => number,
) {
  if (player === "A") {
    return {
      ...set,
      playerAScore: clampScoreValue(nextValue(set.playerAScore)),
    };
  }

  return {
    ...set,
    playerBScore: clampScoreValue(nextValue(set.playerBScore)),
  };
}

export function matchDraftSaveInput({
  match,
  roomCode,
  scoringRule,
  sets,
}: {
  match: WithId;
  roomCode: string;
  scoringRule: ScoringRule;
  sets: SetScore[];
}) {
  return {
    roomCode,
    matchId: match.id,
    activeSetIndex: activeDraftSetIndex(sets, scoringRule),
    sets,
  };
}

export function pushedScoreDigit(current: number, digit: string) {
  return scoreTextValue(appendScoreDigit(String(current), digit, 2));
}

export function backspacedScore(current: number) {
  return scoreTextValue(backspaceScoreText(String(current)));
}

export function keptEditedTargetAfterSave<Target extends MatchSetTarget>(
  current: Target | null,
  saved: Target,
) {
  return current?.match.id === saved.match.id &&
    current.setIndex === saved.setIndex
    ? saved
    : current;
}
