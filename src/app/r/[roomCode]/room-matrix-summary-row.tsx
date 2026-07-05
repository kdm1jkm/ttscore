import type { RoomSnapshot } from "@/server/rooms";
import {
  AggregateDiffCell,
  AggregateRankCell,
  AggregateWinLossCell,
} from "./room-aggregate-cells";
import type { RankedStanding } from "./room-aggregate-ranking";
import {
  type AggregateTotals,
  aggregateValuesForMember,
} from "./room-matrix-aggregates";
import { RoomMemberLabel } from "./room-member-label";

export function RoundRobinAggregateRow({
  member,
  memberIndexById,
  pointTotals,
  standingsByMemberId,
  setTotals,
}: {
  member: RoomSnapshot["members"][number];
  memberIndexById: Map<string, number>;
  pointTotals: AggregateTotals;
  standingsByMemberId: Map<string, RankedStanding>;
  setTotals: AggregateTotals;
}) {
  const aggregate = aggregateValuesForMember({
    memberId: member.id,
    pointTotals,
    standingsByMemberId,
    setTotals,
  });

  return (
    <tr className="bg-card">
      <td className="whitespace-nowrap px-2 py-1.5 font-extrabold min-[621px]:py-2">
        <RoomMemberLabel
          index={memberIndexById.get(member.id)}
          name={member.displayName}
        />
      </td>
      <AggregateRankCell standing={aggregate.standing} />
      <AggregateWinLossCell losses={aggregate.losses} wins={aggregate.wins} />
      <AggregateDiffCell totals={aggregate.setTotals} />
      <AggregateDiffCell totals={aggregate.pointTotals} />
    </tr>
  );
}
