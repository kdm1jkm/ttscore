import {
  type DraftSetScore,
  hasDraftInput,
  validDraftSetWindow,
} from "./room-scoring.ts";
import type {
  MatchFormat,
  MatchStatus,
  ScoringRule,
  SetScore,
} from "./tournament.ts";
import { validateResult } from "./tournament.ts";

export type MatchDraftPersistenceDecision =
  | {
      finalSets: SetScore[];
      kind: "final";
    }
  | {
      kind: "clear";
    }
  | {
      kind: "draft";
    };

export function matchDraftPersistenceDecision({
  matchFormat,
  scoringRule,
  sets,
}: {
  matchFormat: MatchFormat;
  scoringRule: ScoringRule;
  sets: DraftSetScore[];
}): MatchDraftPersistenceDecision {
  const setWindow = validDraftSetWindow(sets, scoringRule);
  const finalSets = setWindow.completedSets;
  const validation = validateResult(matchFormat, finalSets, scoringRule);

  if (validation.ok) {
    return { finalSets, kind: "final" };
  }

  return hasDraftInput(sets) ? { kind: "draft" } : { kind: "clear" };
}

export function matchDraftRoomRefreshNeeded({
  currentStatus,
  decisionKind,
}: {
  currentStatus: MatchStatus;
  decisionKind: MatchDraftPersistenceDecision["kind"];
}) {
  const nextStatus = matchDraftDecisionStatus(decisionKind);

  return nextStatus ? currentStatus !== nextStatus : false;
}

function matchDraftDecisionStatus(
  decisionKind: MatchDraftPersistenceDecision["kind"],
): MatchStatus | null {
  if (decisionKind === "draft") {
    return "in_progress";
  }

  if (decisionKind === "clear") {
    return "scheduled";
  }

  return null;
}
