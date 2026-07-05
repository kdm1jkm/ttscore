import Link from "next/link";
import type { RoomSnapshot } from "@/server/rooms";
import type { MatchDraft } from "./room-matrix-aggregates";
import { matrixCellDisplay } from "./room-matrix-cell-display";
import {
  matchToneClass,
  matrixCellMarkerClass,
  matrixCellScoreClass,
  matrixCellStatusLabel,
} from "./room-matrix-cell-styles";

export function RoundRobinCell({
  rowMember,
  columnMember,
  match,
  matchDrafts,
  matchIndex,
  roomCode,
  scoringRule,
  showInput,
}: {
  rowMember: RoomSnapshot["members"][number];
  columnMember: RoomSnapshot["members"][number];
  match?: RoomSnapshot["matches"][number];
  matchDrafts: Record<string, MatchDraft>;
  matchIndex: number;
  roomCode: string;
  scoringRule: RoomSnapshot["room"]["scoringRule"];
  showInput: boolean;
}) {
  if (rowMember.id === columnMember.id) {
    return <DiagonalMatrixCell />;
  }

  if (!match) {
    return <EmptyMatrixCell />;
  }

  const display = matrixCellDisplay({
    match,
    matchDrafts,
    rowMemberId: rowMember.id,
    scoringRule,
  });

  return (
    <td
      aria-label={matrixCellStatusLabel(display.state)}
      className={`h-[96px] px-2 py-1.5 align-middle max-[620px]:h-[56px] max-[620px]:px-1 max-[620px]:py-0.5 ${matchToneClass(
        display.state,
      )}`}
    >
      <div className="relative grid h-full place-items-center">
        <span className="absolute right-0 top-0 font-mono text-[11px] font-extrabold leading-none text-muted-foreground/65 max-[620px]:text-[8px]">
          {display.draft
            ? `S${(display.progressSetIndex ?? 0) + 1}`
            : `M${matchIndex}`}
        </span>
        <strong
          className={`font-mono text-3xl font-black leading-none max-[620px]:text-xl ${matrixCellScoreClass(
            display.state,
          )}`}
        >
          {display.displaySets.length > 0 || display.draft
            ? `${display.rowSets}:${display.columnSets}`
            : "-"}
        </strong>
        <MatrixSetDetails
          match={match}
          rowMemberId={rowMember.id}
          set={display.activeSet}
        />
        {showInput ? (
          <Link
            aria-label={`M${matchIndex} 경기 입력`}
            className="absolute right-0 bottom-0 rounded-sm border border-border/70 bg-background/55 px-1 font-bold text-[10px] leading-4 text-muted-foreground transition hover:border-primary/40 hover:bg-background/80 hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/25 max-[620px]:text-[8px] max-[620px]:leading-3.5"
            href={`/r/${roomCode}/m/${matchIndex}`}
          >
            입력
          </Link>
        ) : null}
      </div>
    </td>
  );
}

function DiagonalMatrixCell() {
  return (
    <td className="h-[96px] bg-muted px-2 py-1.5 text-center font-mono text-base font-black text-muted-foreground/45 max-[620px]:h-[56px] max-[620px]:px-1 max-[620px]:py-0.5 max-[620px]:text-[11px]">
      X
    </td>
  );
}

function MatrixSetDetails({
  match,
  rowMemberId,
  set,
}: {
  match: RoomSnapshot["matches"][number];
  rowMemberId: string;
  set?: { playerAScore: number; playerBScore: number };
}) {
  if (!set) {
    return null;
  }

  const rowScore =
    match.player_a_member_id === rowMemberId
      ? set.playerAScore
      : set.playerBScore;
  const columnScore =
    match.player_a_member_id === rowMemberId
      ? set.playerBScore
      : set.playerAScore;

  return (
    <span className="absolute bottom-0 left-0 font-mono text-[10px] font-extrabold leading-4 text-score max-[620px]:text-[8px] max-[620px]:leading-3.5">
      {rowScore}-{columnScore}
    </span>
  );
}

function EmptyMatrixCell() {
  return (
    <td
      aria-label="미실시"
      className="h-[96px] bg-card px-2 py-1.5 text-center max-[620px]:h-[56px] max-[620px]:px-1 max-[620px]:py-0.5"
    >
      <div className="grid h-full place-items-center gap-1">
        <span
          aria-hidden="true"
          className={matrixCellMarkerClass("not-played")}
        />
        <span className="font-mono text-base font-black text-muted-foreground/45 max-[620px]:text-[11px]">
          -
        </span>
      </div>
    </td>
  );
}
