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
      className={`h-[96px] px-2 py-1.5 align-middle max-[620px]:h-[68px] max-[620px]:px-1.5 max-[620px]:py-1 ${matchToneClass(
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
        <MatrixSetDetails
          activeSetIndex={display.draft?.activeSetIndex}
          match={match}
          rowMemberId={rowMember.id}
          sets={display.displaySets}
        />
      </div>
    </td>
  );
}

function DiagonalMatrixCell() {
  return (
    <td className="h-[96px] bg-muted px-2 py-1.5 text-center font-mono text-base font-black text-muted-foreground/45 max-[620px]:h-[68px] max-[620px]:px-1.5 max-[620px]:py-1 max-[620px]:text-xs">
      X
    </td>
  );
}

function MatrixSetDetails({
  activeSetIndex,
  match,
  rowMemberId,
  sets,
}: {
  activeSetIndex?: number;
  match: RoomSnapshot["matches"][number];
  rowMemberId: string;
  sets: Array<{ playerAScore: number; playerBScore: number }>;
}) {
  if (sets.length === 0) {
    return null;
  }

  return (
    <div className="absolute bottom-0 left-0 flex max-w-full flex-wrap gap-x-1 overflow-hidden font-mono text-[10px] font-extrabold leading-none max-[620px]:text-[8px]">
      {sets.map((set, index) => {
        const rowScore =
          match.player_a_member_id === rowMemberId
            ? set.playerAScore
            : set.playerBScore;
        const columnScore =
          match.player_a_member_id === rowMemberId
            ? set.playerBScore
            : set.playerAScore;
        const tone =
          index === activeSetIndex
            ? "text-score"
            : rowScore > columnScore
              ? "text-primary"
              : rowScore < columnScore
                ? "text-ui-danger"
                : "text-muted-foreground/55";

        return (
          <span className={tone} key={`${match.id}-${index}`}>
            {rowScore}-{columnScore}
          </span>
        );
      })}
    </div>
  );
}

function EmptyMatrixCell() {
  return (
    <td
      aria-label="미실시"
      className="h-[96px] bg-card px-2 py-1.5 text-center max-[620px]:h-[68px] max-[620px]:px-1.5 max-[620px]:py-1"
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
