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
  if (decisionKind === "draft") {
    return currentStatus !== "in_progress";
  }

  if (decisionKind === "clear") {
    return currentStatus !== "scheduled";
  }

  return false;
}
