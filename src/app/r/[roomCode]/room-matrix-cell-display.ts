import {
  currentProgressSet,
  currentProgressSetIndex,
} from "@/lib/match-progress";
import type { RoomSnapshot } from "@/server/rooms";
import { completedSetPrefix } from "@/server/tournament";
import { isFinalMatch } from "./room-match-utils";
import { countSetsForMember, type MatchDraft } from "./room-matrix-aggregates";

export type MatrixCellState =
  | "not-played"
  | "in-progress"
  | "completed-win"
  | "completed-loss";

export type MatrixCellDisplay = {
  state: MatrixCellState;
  draft?: MatchDraft;
  displaySets: Array<{ playerAScore: number; playerBScore: number }>;
  progressSetIndex?: number;
  activeSet?: { playerAScore: number; playerBScore: number };
  rowSets: number;
  columnSets: number;
};

export function matrixCellDisplay({
  match,
  rowMemberId,
  matchDrafts,
  scoringRule,
}: {
  match: RoomSnapshot["matches"][number];
  rowMemberId: string;
  matchDrafts: Record<string, MatchDraft>;
  scoringRule: RoomSnapshot["room"]["scoringRule"];
}): MatrixCellDisplay {
  const completed = isFinalMatch(match.status);
  const draft = completed ? undefined : (matchDrafts[match.id] ?? match.draft);
  const displaySets = completedSetPrefix(
    draft?.sets ?? match.sets,
    scoringRule,
  );
  const progressSetIndex = draft
    ? currentProgressSetIndex(draft.sets, scoringRule)
    : undefined;
  const activeSet = draft
    ? currentProgressSet(draft.sets, scoringRule)
    : undefined;
  const rowSets = countSetsForMember(match, rowMemberId, displaySets);
  const columnSets = countSetsForMember(
    match,
    match.player_a_member_id === rowMemberId
      ? match.player_b_member_id
      : match.player_a_member_id,
    displaySets,
  );
  const state: MatrixCellState = completed
    ? rowSets > columnSets
      ? "completed-win"
      : "completed-loss"
    : draft
      ? "in-progress"
      : "not-played";

  return {
    state,
    draft,
    displaySets,
    progressSetIndex,
    activeSet,
    rowSets,
    columnSets,
  };
}
