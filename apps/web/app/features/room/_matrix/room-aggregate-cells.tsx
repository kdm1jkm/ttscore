import type { RankedStanding } from "./room-aggregate-ranking";

const aggregateHeaders = [
  { label: "순위" },
  { label: "승패", title: "승 - 패 기록, 승수 내림차순/패수 오름차순" },
  { label: "세트", title: "세트 득실(승 세트 - 패 세트)" },
  { label: "득실", title: "점수 득실(득점 - 실점)" },
];

export function AggregateHeaderCells({
  className,
  includePointDiff = true,
}: {
  className: string;
  includePointDiff?: boolean;
}) {
  const headers = includePointDiff
    ? aggregateHeaders
    : aggregateHeaders.slice(0, 3);
  return headers.map((header) => (
    <th className={className} key={header.label} title={header.title}>
      {header.label}
    </th>
  ));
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
        "px-1 py-1.5 text-center font-mono font-semibold text-foreground min-[621px]:px-1.5 min-[621px]:py-2"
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
      <strong className="text-sm font-semibold text-foreground min-[621px]:text-base">
        {signedNumber(value)}
      </strong>
      <span className="text-[11px] font-semibold text-muted-foreground/70 min-[621px]:text-xs">
        {detail}
      </span>
    </span>
  );
}

function WinLossValue({ losses, wins }: { losses: number; wins: number }) {
  return (
    <span className="whitespace-nowrap font-mono text-sm font-semibold text-foreground min-[621px]:text-base">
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
