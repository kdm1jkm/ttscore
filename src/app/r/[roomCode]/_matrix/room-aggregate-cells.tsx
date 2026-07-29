import { RoomAggregateCellsAppearance } from "@/components/ui/app/r/[roomCode]/_matrix/room-aggregate-cells";
import type { RankedStanding } from "./room-aggregate-ranking";

const aggregateHeaders = [
  { label: "순위" },
  { label: "승패", title: "승 - 패 기록, 승수 내림차순/패수 오름차순" },
  { label: "세트", title: "세트 득실(승 세트 - 패 세트)" },
  { label: "득실", title: "점수 득실(득점 - 실점)" },
];

export function AggregateHeaderCells({
  includePointDiff = true,
  layout,
}: {
  includePointDiff?: boolean;
  layout: "matrix" | "summary";
}) {
  const headers = includePointDiff
    ? aggregateHeaders
    : aggregateHeaders.slice(0, 3);
  return headers.map((header) => (
    <RoomAggregateCellsAppearance
      as="th"
      part={layout === "matrix" ? "headerMatrix" : "headerSummary"}
      key={header.label}
      title={header.title}
    >
      {header.label}
    </RoomAggregateCellsAppearance>
  ));
}

export function AggregateRankCell({
  standing,
  layout = "summary",
}: {
  standing?: RankedStanding;
  layout?: "matrix" | "summary";
}) {
  return (
    <RoomAggregateCellsAppearance
      as="td"
      part={[layout === "matrix" ? "cellMatrix" : "cellSummary", "rank"]}
    >
      {standing ? standing.rank : "-"}
    </RoomAggregateCellsAppearance>
  );
}

function signedNumber(value: number) {
  return value > 0 ? `+${value}` : String(value);
}

function AggregateValue({ detail, value }: { detail: string; value: number }) {
  return (
    <RoomAggregateCellsAppearance as="span" part="span1">
      <RoomAggregateCellsAppearance as="strong" part="strong">
        {signedNumber(value)}
      </RoomAggregateCellsAppearance>
      <RoomAggregateCellsAppearance as="span" part="span2">
        {detail}
      </RoomAggregateCellsAppearance>
    </RoomAggregateCellsAppearance>
  );
}

function WinLossValue({ losses, wins }: { losses: number; wins: number }) {
  return (
    <RoomAggregateCellsAppearance as="span" part="span3">
      {wins} - {losses}
    </RoomAggregateCellsAppearance>
  );
}

export function AggregateWinLossCell({
  losses,
  wins,
  layout = "summary",
}: {
  losses: number;
  wins: number;
  layout?: "matrix" | "summary";
}) {
  return (
    <RoomAggregateCellsAppearance
      as="td"
      part={layout === "matrix" ? "cellMatrix" : "cellSummary"}
    >
      <WinLossValue losses={losses} wins={wins} />
    </RoomAggregateCellsAppearance>
  );
}

export function AggregateDiffCell({
  totals,
  layout = "summary",
}: {
  totals: { won: number; lost: number };
  layout?: "matrix" | "summary";
}) {
  return (
    <RoomAggregateCellsAppearance
      as="td"
      part={layout === "matrix" ? "cellMatrix" : "cellSummary"}
    >
      <AggregateValue
        detail={`${totals.won} - ${totals.lost}`}
        value={totals.won - totals.lost}
      />
    </RoomAggregateCellsAppearance>
  );
}
