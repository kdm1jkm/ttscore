import type { RoomSnapshot } from "@/server/rooms";
import { countSets, paddedSetSlots, type SetScore } from "@/server/tournament";
import {
  effectiveCompletedSets,
  effectiveDisplaySets,
  effectiveWinnerId,
  hasEffectiveProgress,
  isFinalMatch,
  type MatchDraft,
  sourceSetsForMatch,
} from "./room-match-utils";

export type MatchSortMode = "index" | "status";

type Match = RoomSnapshot["matches"][number];
type ScoringRule = RoomSnapshot["room"]["scoringRule"];

export function editableSetsForMatch(
  match: Match,
  matchDrafts: Record<string, MatchDraft>,
  scoringRule: ScoringRule,
) {
  return paddedSetSlots(
    sourceSetsForMatch(match, matchDrafts, { preferEmptyDraft: false }),
    scoringRule,
  );
}

export function matchSortValue(
  sortMode: MatchSortMode,
  match: Match,
  matchDrafts: Record<string, MatchDraft>,
  scoringRule: ScoringRule,
) {
  if (sortMode === "index") {
    return 0;
  }

  const status = matchDisplayStatus(match, matchDrafts, scoringRule);

  if (status === "in_progress") {
    return 0;
  }

  if (isFinalMatch(status)) {
    return 2;
  }

  return 1;
}

export function matchDisplayStatus(
  match: Match,
  matchDrafts: Record<string, MatchDraft>,
  scoringRule: ScoringRule,
) {
  if (isFinalMatch(match.status)) {
    return match.status;
  }

  const draft = matchDrafts[match.id] ?? match.draft;

  if (draft && effectiveWinnerId(match, draft.sets, scoringRule)) {
    return "completed";
  }

  return draft && hasEffectiveProgress(draft.sets, scoringRule)
    ? "in_progress"
    : "scheduled";
}

export function matchSetDisplay(
  match: Match,
  matchDrafts: Record<string, MatchDraft>,
  scoringRule: ScoringRule,
) {
  const sourceSets = sourceSetsForMatch(match, matchDrafts);
  const completedSets = effectiveCompletedSets(sourceSets, scoringRule);
  const displaySets = effectiveDisplaySets(sourceSets, scoringRule);
  const hasProgress = hasEffectiveProgress(sourceSets, scoringRule);
  const setCounts = countSets(completedSets);
  const setCards = displaySets.map((set: SetScore, index: number) => ({
    index,
    playerAScore: set.playerAScore,
    playerBScore: set.playerBScore,
  }));

  return {
    setScore:
      completedSets.length > 0
        ? `${setCounts.playerASets}:${setCounts.playerBSets}`
        : hasProgress
          ? "0:0"
          : "-",
    sets: setCards,
  };
}
