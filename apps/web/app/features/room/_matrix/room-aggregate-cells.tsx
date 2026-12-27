import { cn } from "../../../lib/utils";
import type { RankedStanding } from "./room-aggregate-ranking";

const aggregateHeaders = [
  { label: "순위", secondary: false },
  {
    label: "승패",
    secondary: false,
    title: "승패 기록, 승수 내림차순/패수 오름차순",
  },
  { label: "세트", secondary: true, title: "세트 득실(승 세트 - 패 세트)" },
  { label: "득실", secondary: true, title: "점수 득실(득점 - 실점)" },
];

export function AggregateHeaderCells({
  className,
  includePointDiff = true,
  secondaryDividerClassName,
}: {
  className: string;
  includePointDiff?: boolean;
  secondaryDividerClassName?: string;
}) {
  const headers = includePointDiff
    ? aggregateHeaders
    : aggregateHeaders.slice(0, 3);
  return headers.map((header) => (
    <th
      className={cn(
        className,
        header.secondary
          ? "font-normal text-muted-foreground"
          : "text-foreground",
        header.label === "세트" ? secondaryDividerClassName : undefined,
      )}
      key={header.label}
      title={header.title}
    >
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
        "px-1 py-2 text-center font-mono font-semibold text-foreground min-[621px]:px-2 min-[621px]:py-2"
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
    <span className="inline-grid justify-items-center gap-1 whitespace-nowrap font-mono leading-none">
      <span className="text-xs font-medium text-muted-foreground min-[621px]:text-[13px]">
        {signedNumber(value)}
      </span>
      <span className="text-[11px] font-normal text-muted-foreground">
        {detail}
      </span>
    </span>
  );
}

function WinLossValue({ losses, wins }: { losses: number; wins: number }) {
  return (
    <span className="inline-flex items-baseline justify-center gap-1 whitespace-nowrap font-mono text-sm font-semibold text-foreground min-[621px]:text-base">
      <span>
        {wins}
        <span className="text-[11px] font-medium text-muted-foreground min-[621px]:text-xs">
          승
        </span>
      </span>
      <span>
        {losses}
        <span className="text-[11px] font-medium text-muted-foreground min-[621px]:text-xs">
          패
        </span>
      </span>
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
        className ?? "px-1 py-2 text-center min-[621px]:px-2 min-[621px]:py-2"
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
        className ?? "px-1 py-2 text-center min-[621px]:px-2 min-[621px]:py-2"
      }
    >
      <AggregateValue
        detail={`${totals.won}:${totals.lost}`}
        value={totals.won - totals.lost}
      />
    </td>
  );
}
