import type {
  MatchFormat,
  MatchStatus,
  ScoringRule,
  SetScore,
} from "./tournament.ts";
import { validateResult, validSetWindow } from "./tournament.ts";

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
  sets: SetScore[];
}): MatchDraftPersistenceDecision {
  const setWindow = validSetWindow(sets, scoringRule);
  const finalSets = setWindow.completedSets;
  const validation = validateResult(matchFormat, finalSets, scoringRule);

  if (validation.ok) {
    return { finalSets, kind: "final" };
  }

  return setWindow.hasProgress ? { kind: "draft" } : { kind: "clear" };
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

export function matchDraftDecisionStatus(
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
