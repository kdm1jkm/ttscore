import type { RankedStanding } from "./room-aggregate-ranking";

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

function signedNumber(value: number) {
  return value > 0 ? `+${value}` : String(value);
}

function AggregateValue({ detail, value }: { detail: string; value: number }) {
  return (
    <span className="inline-grid justify-items-center gap-0.5 whitespace-nowrap font-mono leading-none">
      <strong className="text-sm font-extrabold text-foreground min-[621px]:text-base">
        {signedNumber(value)}
      </strong>
      <span className="text-[11px] font-bold text-muted-foreground/70 min-[621px]:text-xs">
        {detail}
      </span>
    </span>
  );
}

function WinLossValue({ losses, wins }: { losses: number; wins: number }) {
  return (
    <span className="whitespace-nowrap font-mono text-sm font-extrabold text-foreground min-[621px]:text-base">
      {wins} - {losses}
    </span>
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
