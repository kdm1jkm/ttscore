import type { RoomSnapshot } from "@/server/rooms";
import { AggregateValue, WinLossValue } from "./room-aggregate-value";

export type RankedStanding = RoomSnapshot["standings"][number] & {
  rank: number;
};

export type AggregateTotals = Map<string, { won: number; lost: number }>;

export function aggregateValuesForMember({
  memberId,
  pointTotals,
  standingsByMemberId,
  setTotals,
}: {
  memberId: string;
  pointTotals: AggregateTotals;
  standingsByMemberId: Map<string, RankedStanding>;
  setTotals: AggregateTotals;
}) {
  const standing = standingsByMemberId.get(memberId);

  return {
    losses: standing?.losses ?? 0,
    pointTotals: pointTotals.get(memberId) ?? { won: 0, lost: 0 },
    setTotals: setTotals.get(memberId) ?? { won: 0, lost: 0 },
    standing,
    wins: standing?.wins ?? 0,
  };
}

export function AggregateRankCell({
  standing,
  className,
}: {
  standing?: RankedStanding;
  className?: string;
}) {
  return (
    <td
      className={
        className ??
        "px-1 py-1.5 text-center font-mono font-extrabold text-foreground min-[621px]:px-1.5 min-[621px]:py-2"
      }
    >
      {standing ? standing.rank : "-"}
    </td>
  );
}

export function AggregateWinLossCell({
  losses,
  wins,
  className,
}: {
  losses: number;
  wins: number;
  className?: string;
}) {
  return (
    <td
      className={
        className ??
        "px-1 py-1.5 text-center min-[621px]:px-1.5 min-[621px]:py-2"
      }
    >
      <WinLossValue losses={losses} wins={wins} />
    </td>
  );
}

export function AggregateDiffCell({
  totals,
  className,
}: {
  totals: { won: number; lost: number };
  className?: string;
}) {
  return (
    <td
      className={
        className ??
        "px-1 py-1.5 text-center min-[621px]:px-1.5 min-[621px]:py-2"
      }
    >
      <AggregateValue
        detail={`${totals.won} - ${totals.lost}`}
        value={totals.won - totals.lost}
      />
    </td>
  );
}
