import type { AggregateSortMode } from "@/lib/room-sort-modes";
import type { MemberSnapshot } from "@/server/room-types";
import type { ScoringRule } from "@/server/tournament";
import type { MemberIndexById } from "./room-aggregate-ranking.ts";
import { sortMembersForAggregate } from "./room-aggregate-ranking.ts";
import type { MatchDrafts, MatchWithSets } from "./room-match-utils.ts";
import {
  createMatrixMatchLookup,
  matrixAggregateResult,
} from "./room-matrix-aggregates.ts";
import { matrixTableSize } from "./room-matrix-layout.ts";

export type MatrixMember = MemberSnapshot;

export type MatrixSnapshot = {
  matches: MatchWithSets[];
  members: MatrixMember[];
  room: {
    code: string;
    isCompleted: boolean;
    scoringRule: ScoringRule;
  };
};

export function matrixViewData({
  matchDrafts,
  memberIndexById,
  members,
  showAggregateColumns,
  snapshot,
  sortMode,
}: {
  matchDrafts: MatchDrafts;
  memberIndexById: MemberIndexById;
  members: MatrixMember[];
  showAggregateColumns: boolean;
  snapshot: MatrixSnapshot;
  sortMode: AggregateSortMode;
}) {
  const { pointTotals, setTotals, standingsByMemberId } = matrixAggregateResult(
    {
      matches: snapshot.matches,
      members: snapshot.members,
      scoringRule: snapshot.room.scoringRule,
    },
    matchDrafts,
  );

  return {
    findMatch: createMatrixMatchLookup(snapshot.matches),
    pointTotals,
    setTotals,
    standingsByMemberId,
    sortedMembers: sortMembersForAggregate({
      memberIndexById,
      members,
      sortMode,
      standingsByMemberId,
    }),
    tableSize: matrixTableSize(members.length, showAggregateColumns),
  };
}
