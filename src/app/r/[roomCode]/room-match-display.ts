import type { MatchSortMode } from "@/lib/room-sort-modes";
import type { MatchStatus, ScoringRule } from "../../../server/tournament.ts";
import { matchDisplayStatus } from "./room-match-summary.ts";
import type { MatchDrafts, MatchWithSets } from "./room-match-utils.ts";

type SortableMatch = MatchWithSets & {
  sequence_index: number;
};

const matchStatusSortValue = {
  completed: 2,
  corrected: 2,
  in_progress: 0,
  scheduled: 1,
} satisfies Record<MatchStatus, number>;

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

  return matchStatusSortValue[status];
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
