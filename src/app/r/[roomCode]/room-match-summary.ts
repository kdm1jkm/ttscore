import {
  countSets,
  type MatchStatus,
  type ScoringRule,
  type SetScore,
  validSetWindow,
  winnerSideFromSets,
} from "../../../server/tournament.ts";
import {
  isFinalMatch,
  type MatchDrafts,
  type MatchWithSets,
  sourceSetsForMatch,
} from "./room-match-utils.ts";

export function matchDisplay(
  match: MatchWithSets,
  matchDrafts: MatchDrafts,
  scoringRule: ScoringRule,
) {
  const status = matchDisplayStatus(match, matchDrafts, scoringRule);

  return {
    isDone: isFinalMatch(status),
    setDisplay: matchSetDisplay(match, matchDrafts, scoringRule),
    status,
  };
}

export function matchDisplayStatus(
  match: MatchWithSets,
  matchDrafts: MatchDrafts,
  scoringRule: ScoringRule,
): MatchStatus {
  if (isFinalMatch(match.status)) {
    return match.status;
  }

  const draft = matchDrafts[match.id] ?? match.draft;

  if (!draft) {
    return "scheduled";
  }

  const setWindow = validSetWindow(draft.sets, scoringRule);

  if (winnerSideFromSets(setWindow.completedSets, scoringRule)) {
    return "completed";
  }

  return setWindow.hasProgress ? "in_progress" : "scheduled";
}

export function matchSetDisplay(
  match: MatchWithSets,
  matchDrafts: MatchDrafts,
  scoringRule: ScoringRule,
) {
  const sourceSets = sourceSetsForMatch(match, matchDrafts);
  const setWindow = validSetWindow(sourceSets, scoringRule);
  const completedSets = setWindow.completedSets;
  const setCounts = countSets(completedSets);
  const setCards = setWindow.validSets.map((set: SetScore, index: number) => ({
    index,
    playerAScore: set.playerAScore,
    playerBScore: set.playerBScore,
  }));

  return {
    setScore:
      completedSets.length > 0
        ? `${setCounts.playerASets}:${setCounts.playerBSets}`
        : setWindow.hasProgress
          ? "0:0"
          : "-",
    sets: setCards,
  };
}
