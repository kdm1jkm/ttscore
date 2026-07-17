import type { MemberSnapshot, RoomPhase, ScoreMode } from "@/domain/room-types";
import type { ScoringRule } from "@/domain/tournament";
import type { AggregateSortMode } from "@/lib/room-sort-modes";
import type {
  MatchDrafts,
  MatchWithSets,
} from "../_matches/room-match-utils.ts";
import type { MemberIndexById } from "./room-aggregate-ranking.ts";
import { sortMembersForAggregate } from "./room-aggregate-ranking.ts";
import {
  createMatrixMatchLookup,
  matrixAggregateResult,
} from "./room-matrix-aggregates.ts";

export type MatrixSnapshot = {
  matches: MatchWithSets[];
  members: MemberSnapshot[];
  room: {
    code: string;
    phase: RoomPhase;
    scoringRule: ScoringRule;
    scoreMode: ScoreMode;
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
  members: MemberSnapshot[];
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

function matrixTableSize(memberCount: number, showAggregateColumns: boolean) {
  const aggregateMinWidth = showAggregateColumns ? 304 : 0;

  return {
    comfortWidth: 48 + memberCount * 136 + aggregateMinWidth + 56,
    minWidth: 44 + memberCount * 72,
    wideMinWidth: 48 + memberCount * 112 + aggregateMinWidth,
  };
}
