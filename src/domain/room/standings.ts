import { countSets, winnerSideFromSets } from "../match/scoring.ts";
import { validSetWindow } from "../match/set-window.ts";
import {
  isFinalMatchStatus,
  type MatchStatus,
  type ScoringRule,
  type SetScore,
} from "../match/types.ts";
import type { DraftSetScore } from "./scoring.ts";
import type { MatchPlayers } from "./types.ts";

type MatchForStandings = MatchPlayers & {
  sets: SetScore[];
  status: MatchStatus;
};

function standingInputFromMatch(
  match: MatchPlayers,
  sets: SetScore[],
  winnerSide?: "A" | "B" | null,
) {
  return {
    playerAId: match.player_a_member_id,
    playerBId: match.player_b_member_id,
    winnerId:
      winnerSide === undefined
        ? winnerFromSets(match, sets)
        : winnerMemberIdForSide(match, winnerSide),
    sets,
  };
}

export function standingInputsFromMatches(matches: MatchForStandings[]) {
  return matches
    .filter(isFinalMatchForStandings)
    .map((match) => standingInputFromMatch(match, match.sets));
}

export function standingInputsFromEffectiveMatches(
  matches: Array<
    MatchForStandings & { draft: { sets: DraftSetScore[] } | null }
  >,
  scoringRule: ScoringRule,
) {
  return matches.flatMap((match) => {
    const sourceSets = isFinalMatchStatus(match.status)
      ? match.sets
      : (match.draft?.sets ?? []);
    const sets = validSetWindow(sourceSets, scoringRule).completedSets;
    if (sets.length === 0) {
      return [];
    }
    return [
      standingInputFromMatch(
        match,
        sets,
        winnerSideFromSets(sets, scoringRule),
      ),
    ];
  });
}

function isFinalMatchForStandings(match: MatchForStandings) {
  return isFinalMatchStatus(match.status);
}

export function winnerMemberIdForSide(
  match: MatchPlayers,
  winnerSide: "A" | "B" | null,
) {
  if (winnerSide === "A") {
    return match.player_a_member_id;
  }

  if (winnerSide === "B") {
    return match.player_b_member_id;
  }

  return null;
}

function winnerFromSets(match: MatchPlayers, sets: SetScore[]) {
  const counts = countSets(sets);

  return winnerMemberIdForSide(
    match,
    counts.playerASets > counts.playerBSets ? "A" : "B",
  );
}
