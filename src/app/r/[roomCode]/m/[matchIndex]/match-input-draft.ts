import {
  activeDraftSetIndex,
  clampDraftIndex,
} from "../../../../../server/room-scoring.ts";
import type { RoomSnapshot } from "../../../../../server/rooms.ts";
import {
  paddedSetSlots,
  type ScoringRule,
  type SetScore,
} from "../../../../../server/tournament.ts";

type Match = RoomSnapshot["matches"][number];
export type PlayerKey = "A" | "B";
export type DisplaySide = "left" | "right";

export type { SetScore };
export type { MatchDraft } from "../../room-match-utils";

export type SetDraft = SetScore & { key: string };

let setDraftCounter = 0;

export function createSetDraft(set: SetScore): SetDraft {
  setDraftCounter += 1;
  return { ...set, key: `set-${setDraftCounter}` };
}

export function createEmptySetDraft(): SetDraft {
  return { key: "pending-set", playerAScore: 0, playerBScore: 0 };
}

export function initialMatchSets(match: Match, isFinal: boolean) {
  if (!isFinal && match.draft?.sets.length) {
    return match.draft.sets;
  }

  return match.sets.length > 0
    ? match.sets
    : [{ playerAScore: 0, playerBScore: 0 }];
}

export function initialActiveSetIndex(
  sets: SetScore[],
  isFinal: boolean,
  scoringRule: RoomSnapshot["room"]["scoringRule"],
) {
  if (isFinal) {
    return clampActiveSetIndex(sets.length - 1, scoringRule);
  }

  return activeDraftSetIndex(sets, scoringRule);
}

export function clampActiveSetIndex(
  value: unknown,
  scoringRule: RoomSnapshot["room"]["scoringRule"],
) {
  return clampDraftIndex(value, scoringRule.bestOfSets);
}

export function setDraftsToScores(sets: SetDraft[]) {
  return sets.map((set) => ({
    playerAScore: set.playerAScore,
    playerBScore: set.playerBScore,
  }));
}

export function playerForDisplaySide(
  swapped: boolean,
  side: DisplaySide,
): PlayerKey {
  if (swapped) {
    return side === "left" ? "B" : "A";
  }

  return side === "left" ? "A" : "B";
}

export function displayScore(
  set: SetScore,
  swapped: boolean,
  side: DisplaySide,
) {
  const player = playerForDisplaySide(swapped, side);

  return player === "A" ? set.playerAScore : set.playerBScore;
}

export function displayName(match: Match, swapped: boolean, side: DisplaySide) {
  const player = playerForDisplaySide(swapped, side);

  return player === "A" ? match.player_a_name : match.player_b_name;
}

export function matchInputDisplay({
  currentSet,
  match,
  scoringRule,
  sets,
  swapped,
}: {
  currentSet: SetScore;
  match: Match;
  scoringRule: ScoringRule;
  sets: SetScore[];
  swapped: boolean;
}) {
  return {
    leftName: displayName(match, swapped, "left"),
    leftScore: displayScore(currentSet, swapped, "left"),
    rightName: displayName(match, swapped, "right"),
    rightScore: displayScore(currentSet, swapped, "right"),
    setCards: paddedSetSlots(sets, scoringRule).map((set, index) => ({
      index,
      leftScore: displayScore(set, swapped, "left"),
      rightScore: displayScore(set, swapped, "right"),
    })),
  };
}

export function sanitizeScore(score: number) {
  if (!Number.isFinite(score)) {
    return 0;
  }

  return Math.max(0, Math.trunc(score));
}
