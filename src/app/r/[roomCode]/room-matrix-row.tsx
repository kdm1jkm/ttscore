import type { RoomSnapshot } from "@/server/rooms";
import {
  AggregateDiffCell,
  AggregateRankCell,
  type AggregateTotals,
  AggregateWinLossCell,
  type RankedStanding,
} from "./room-aggregate-cells";
import { matchOrderIndex } from "./room-match-utils";
import { findMatrixMatch, type MatchDraft } from "./room-matrix-aggregates";
import { RoundRobinCell } from "./room-matrix-cell";

type Member = RoomSnapshot["members"][number];

export function RoundRobinMatrixRow({
  memberIndexById,
  matchDrafts,
  pointTotals,
  rowMember,
  showAggregateColumns,
  snapshot,
  sortedMembers,
  standingsByMemberId,
  setTotals,
}: {
  memberIndexById: Map<string, number>;
  matchDrafts: Record<string, MatchDraft>;
  pointTotals: AggregateTotals;
  rowMember: Member;
  showAggregateColumns: boolean;
  snapshot: RoomSnapshot;
  sortedMembers: Member[];
  standingsByMemberId: Map<string, RankedStanding>;
  setTotals: AggregateTotals;
}) {
  return (
    <tr>
      <th className="sticky left-0 z-10 whitespace-nowrap bg-muted px-1 py-1 text-left text-[11px] font-black text-foreground min-[621px]:px-1.5 min-[621px]:py-1.5 min-[621px]:text-sm">
        <span className="inline-flex items-baseline gap-1 whitespace-nowrap">
          <span className="font-mono text-[10px] text-primary min-[621px]:text-[11px]">
            #{memberIndexById.get(rowMember.id)}
          </span>
          <span>{rowMember.displayName}</span>
        </span>
      </th>
      {sortedMembers.map((columnMember) => {
        const match = findMatrixMatch(snapshot, rowMember.id, columnMember.id);

        return (
          <RoundRobinCell
            columnMember={columnMember}
            key={`${rowMember.id}-${columnMember.id}`}
            match={match}
            matchDrafts={matchDrafts}
            matchIndex={match ? matchOrderIndex(snapshot, match) : 0}
            rowMember={rowMember}
            roomCode={snapshot.room.code}
            scoringRule={snapshot.room.scoringRule}
            showInput={!snapshot.room.isCompleted}
          />
        );
      })}
      {showAggregateColumns ? (
        <RoundRobinAggregateCells
          member={rowMember}
          pointTotals={pointTotals}
          standingsByMemberId={standingsByMemberId}
          setTotals={setTotals}
        />
      ) : null}
    </tr>
  );
}

function RoundRobinAggregateCells({
  member,
  pointTotals,
  standingsByMemberId,
  setTotals,
}: {
  member: Member;
  pointTotals: AggregateTotals;
  standingsByMemberId: Map<string, RankedStanding>;
  setTotals: AggregateTotals;
}) {
  const standing = standingsByMemberId.get(member.id);
  const totals = setTotals.get(member.id) ?? { won: 0, lost: 0 };
  const points = pointTotals.get(member.id) ?? { won: 0, lost: 0 };
  const wins = standing?.wins ?? 0;
  const losses = standing?.losses ?? 0;

  return (
    <>
      <AggregateRankCell
        className="hidden bg-card px-2 text-center font-mono font-extrabold text-foreground min-[960px]:table-cell"
        standing={standing}
      />
      <AggregateWinLossCell
        className="hidden bg-card px-2 text-center min-[960px]:table-cell"
        losses={losses}
        wins={wins}
      />
      <AggregateDiffCell
        className="hidden bg-card px-2 text-center min-[960px]:table-cell"
        totals={totals}
      />
      <AggregateDiffCell
        className="hidden bg-card px-2 text-center min-[960px]:table-cell"
        totals={points}
      />
    </>
  );
}
