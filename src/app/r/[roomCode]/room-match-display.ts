import type { MatchSortMode } from "@/lib/room-sort-modes";
import type { MatchStatus, ScoringRule } from "../../../server/tournament.ts";
import { matchDisplayStatus } from "./room-match-summary.ts";
import {
  isFinalMatch,
  type MatchDrafts,
  type MatchWithSets,
} from "./room-match-utils.ts";

type SortableMatch = MatchWithSets & {
  sequence_index: number;
};

const matchStatusSortValue = {
  completed: 2,
  corrected: 2,
  in_progress: 0,
  scheduled: 1,
} satisfies Record<MatchStatus, number>;

export function matchStatusDisplaySortValue(status: MatchStatus) {
  return matchStatusSortValue[status];
}

function matchSortValue(
  sortMode: MatchSortMode,
  match: MatchWithSets,
  matchDrafts: MatchDrafts,
  scoringRule: ScoringRule,
) {
  if (sortMode === "index") {
    return 0;
  }

  const status = matchDisplayStatus(match, matchDrafts, scoringRule);

  return matchStatusDisplaySortValue(status);
}

export function sortMatchesForDisplay<T extends SortableMatch>({
  matchDrafts,
  matches,
  scoringRule,
  sortMode,
}: {
  matchDrafts: MatchDrafts;
  matches: T[];
  scoringRule: ScoringRule;
  sortMode: MatchSortMode;
}) {
  return [...matches].sort((left, right) =>
    compareMatchesForDisplay({
      left,
      matchDrafts,
      right,
      scoringRule,
      sortMode,
    }),
  );
}

export function displayMatches<T extends SortableMatch>({
  isCompleted,
  matchDrafts,
  matches,
  scoringRule,
  sortMode,
}: {
  isCompleted: boolean;
  matchDrafts: MatchDrafts;
  matches: T[];
  scoringRule: ScoringRule;
  sortMode: MatchSortMode;
}) {
  return sortMatchesForDisplay({
    matchDrafts,
    matches: matches.filter((match) =>
      matchVisibleForRoomCompletion(match, isCompleted),
    ),
    scoringRule,
    sortMode,
  });
}

export function matchVisibleForRoomCompletion(
  match: MatchWithSets,
  isCompleted: boolean,
) {
  return !isCompleted || isFinalMatch(match.status);
}

function compareMatchesForDisplay({
  left,
  matchDrafts,
  right,
  scoringRule,
  sortMode,
}: {
  left: SortableMatch;
  matchDrafts: MatchDrafts;
  right: SortableMatch;
  scoringRule: ScoringRule;
  sortMode: MatchSortMode;
}) {
  return (
    matchSortValue(sortMode, left, matchDrafts, scoringRule) -
      matchSortValue(sortMode, right, matchDrafts, scoringRule) ||
    compareMatchSequence(left, right)
  );
}

function compareMatchSequence(left: SortableMatch, right: SortableMatch) {
  return left.sequence_index - right.sequence_index;
}
