import type { ScoringRule } from "../../../../domain/match/types.ts";
import type {
  MemberSnapshot,
  RoomPhase,
  ScoreMode,
} from "../../../../domain/room/types.ts";
import type {
  MatchDrafts,
  MatchWithSets,
} from "../_matches/room-match-utils.ts";
import type { AggregateSortMode } from "../_room/sort-modes.ts";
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
  snapshot,
  sortMode,
}: {
  matchDrafts: MatchDrafts;
  memberIndexById: MemberIndexById;
  members: MemberSnapshot[];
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
  };
}
