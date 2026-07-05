import { currentProgressSetIndex } from "@/lib/match-progress";
import type { RoomSnapshot } from "@/server/rooms";
import {
  effectiveCompletedSets,
  effectiveProgressSet,
  hasEffectiveProgress,
  isFinalMatch,
} from "./room-match-utils";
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
  const rawDraft = completed
    ? undefined
    : (matchDrafts[match.id] ?? match.draft);
  const sourceSets = rawDraft?.sets ?? match.sets;
  const displaySets = effectiveCompletedSets(sourceSets, scoringRule);
  const activeSet = rawDraft
    ? effectiveProgressSet(rawDraft.sets, scoringRule)
    : undefined;
  const hasProgress =
    displaySets.length > 0 ||
    (rawDraft ? hasEffectiveProgress(rawDraft.sets, scoringRule) : false);
  const draft = rawDraft && hasProgress ? rawDraft : undefined;
  const progressSetIndex = draft
    ? currentProgressSetIndex(draft.sets, scoringRule)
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
    : hasProgress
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
