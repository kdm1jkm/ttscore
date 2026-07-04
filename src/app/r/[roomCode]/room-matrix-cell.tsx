import Link from "next/link";
import { Button } from "@/components/ui/button";
import type { RoomSnapshot } from "@/server/rooms";
import type { MatchDraft } from "./room-matrix-aggregates";
import { matrixCellDisplay } from "./room-matrix-cell-display";
import {
  matchToneClass,
  matrixCellMarkerClass,
  matrixCellScoreClass,
  matrixCellStatusLabel,
  matrixSetChipClass,
} from "./room-matrix-cell-styles";

export function RoundRobinCell({
  rowMember,
  columnMember,
  match,
  matchDrafts,
  matchIndex,
  roomCode,
  scoringRule,
  showMatchButton,
}: {
  rowMember: RoomSnapshot["members"][number];
  columnMember: RoomSnapshot["members"][number];
  match?: RoomSnapshot["matches"][number];
  matchDrafts: Record<string, MatchDraft>;
  matchIndex: number;
  roomCode: string;
  scoringRule: RoomSnapshot["room"]["scoringRule"];
  showMatchButton: boolean;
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
  const canEnterMatch = showMatchButton && matchIndex > 0;

  return (
    <td
      aria-label={matrixCellStatusLabel(display.state)}
      className={`h-[104px] w-36 min-w-36 p-2 align-top max-[620px]:h-[78px] max-[620px]:w-24 max-[620px]:min-w-24 max-[620px]:p-1 ${matchToneClass(
        display.state,
      )}`}
    >
      <div className="grid h-full content-between gap-2 max-[620px]:gap-1">
        <div className="flex items-start justify-between gap-2 max-[620px]:gap-1">
          <strong
            className={`font-mono text-[30px] leading-none max-[620px]:text-xl ${matrixCellScoreClass(
              display.state,
            )}`}
          >
            {display.displaySets.length > 0 || display.draft
              ? display.rowSets
              : "-"}
          </strong>
          <span className="grid justify-items-end gap-0.5 text-right font-mono text-[10px] font-extrabold leading-none text-muted-foreground max-[620px]:text-[8px]">
            <span
              aria-hidden="true"
              className={matrixCellMarkerClass(display.state)}
            />
            <span className="text-muted-foreground/70">
              {display.draft
                ? `S${display.draft.activeSetIndex + 1}`
                : `R${match.round_index}`}
            </span>
          </span>
        </div>
        {display.draft ? (
          <span className="font-mono text-[10px] font-black leading-tight text-muted-foreground max-[620px]:text-[8px]">
            <span className="max-[620px]:hidden">
              {display.currentDraftSet
                ? `현재 세트: ${display.rowCurrentScore}:${display.columnCurrentScore}`
                : ""}
            </span>
            <span className="hidden max-[620px]:inline">
              {display.currentDraftSet
                ? `현재 세트: ${display.rowCurrentScore}:${display.columnCurrentScore}`
                : ""}
            </span>
          </span>
        ) : null}
        {display.displaySets.length > 0 || canEnterMatch ? (
          <div className="flex items-end gap-1 max-[620px]:gap-0.5">
            {display.displaySets.length > 0 ? (
              <MatrixSetChips
                activeSetIndex={display.draft?.activeSetIndex}
                match={match}
                rowMemberId={rowMember.id}
                sets={display.displaySets}
              />
            ) : (
              <span className="min-w-0 flex-1" />
            )}
            {canEnterMatch ? (
              <Button
                asChild
                className="h-6 shrink-0 px-1.5 text-[10px] font-black max-[620px]:h-5 max-[620px]:px-1.5 max-[620px]:text-[8px]"
                size="sm"
                variant="outline"
              >
                <Link href={`/r/${roomCode}/m/${matchIndex}`}>
                  <span className="max-[620px]:hidden">경기 들어가기</span>
                  <span className="hidden max-[620px]:inline">입력</span>
                </Link>
              </Button>
            ) : null}
          </div>
        ) : null}
      </div>
    </td>
  );
}

function DiagonalMatrixCell() {
  return (
    <td className="h-[104px] w-36 min-w-36 bg-muted p-2 text-center font-mono text-lg font-black text-muted-foreground/45 max-[620px]:h-[78px] max-[620px]:w-24 max-[620px]:min-w-24 max-[620px]:p-1 max-[620px]:text-xs">
      X
    </td>
  );
}

function EmptyMatrixCell() {
  return (
    <td
      aria-label="미실시"
      className="h-[104px] w-36 min-w-36 bg-card p-2 text-center ring-1 ring-border max-[620px]:h-[78px] max-[620px]:w-24 max-[620px]:min-w-24 max-[620px]:p-1"
    >
      <div className="grid h-full place-items-center gap-1">
        <span
          aria-hidden="true"
          className={matrixCellMarkerClass("not-played")}
        />
        <span className="font-mono text-lg font-black text-muted-foreground/45 max-[620px]:text-xs">
          -
        </span>
      </div>
    </td>
  );
}

function MatrixSetChips({
  match,
  rowMemberId,
  sets,
  activeSetIndex,
}: {
  match: RoomSnapshot["matches"][number];
  rowMemberId: string;
  sets: Array<{ playerAScore: number; playerBScore: number }>;
  activeSetIndex?: number;
}) {
  return (
    <div className="flex min-w-0 flex-1 flex-wrap gap-1 max-[620px]:gap-0.5">
      {sets.map((set, index) => {
        const rowScore =
          match.player_a_member_id === rowMemberId
            ? set.playerAScore
            : set.playerBScore;
        const columnScore =
          match.player_a_member_id === rowMemberId
            ? set.playerBScore
            : set.playerAScore;

        return (
          <span
            className={matrixSetChipClass({
              active: index === activeSetIndex,
              rowWon: rowScore > columnScore,
            })}
            key={`${match.id}-${index}`}
          >
            {rowScore}-{columnScore}
          </span>
        );
      })}
    </div>
  );
}
