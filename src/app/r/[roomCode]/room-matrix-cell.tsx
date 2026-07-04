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
  scoringRule,
}: {
  rowMember: RoomSnapshot["members"][number];
  columnMember: RoomSnapshot["members"][number];
  match?: RoomSnapshot["matches"][number];
  matchDrafts: Record<string, MatchDraft>;
  matchIndex: number;
  scoringRule: RoomSnapshot["room"]["scoringRule"];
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
      className={`h-[104px] w-36 min-w-36 p-2 align-middle max-[620px]:h-[78px] max-[620px]:w-24 max-[620px]:min-w-24 max-[620px]:p-1 ${matchToneClass(
        display.state,
      )}`}
    >
      <div className="relative grid h-full place-items-center">
        <span className="absolute right-0 top-0 font-mono text-[11px] font-extrabold leading-none text-muted-foreground/65 max-[620px]:text-[9px]">
          {display.draft
            ? `S${display.draft.activeSetIndex + 1}`
            : `M${matchIndex}`}
        </span>
        <strong
          className={`font-mono text-3xl font-black leading-none max-[620px]:text-2xl ${matrixCellScoreClass(
            display.state,
          )}`}
        >
          {display.displaySets.length > 0 || display.draft
            ? `${display.rowSets}:${display.columnSets}`
            : "-"}
        </strong>
      </div>
    </td>
  );
}

function DiagonalMatrixCell() {
  return (
    <td className="h-[104px] w-36 min-w-36 bg-muted p-2 text-center font-mono text-base font-black text-muted-foreground/45 max-[620px]:h-[78px] max-[620px]:w-24 max-[620px]:min-w-24 max-[620px]:p-1 max-[620px]:text-xs">
      X
    </td>
  );
}

function EmptyMatrixCell() {
  return (
    <td
      aria-label="미실시"
      className="h-[104px] w-36 min-w-36 bg-card p-2 text-center max-[620px]:h-[78px] max-[620px]:w-24 max-[620px]:min-w-24 max-[620px]:p-1"
    >
      <div className="grid h-full place-items-center gap-1">
        <span
          aria-hidden="true"
          className={matrixCellMarkerClass("not-played")}
        />
        <span className="font-mono text-base font-black text-muted-foreground/45 max-[620px]:text-xs">
          -
        </span>
      </div>
    </td>
  );
}
