import type { MatchPlayers } from "./room-types.ts";
import {
  countSets,
  isFinalMatchStatus,
  type MatchStatus,
  type SetScore,
} from "./tournament.ts";

type MatchForStandings = MatchPlayers & {
  sets: SetScore[];
  status: MatchStatus;
};

export function standingInputFromMatch(match: MatchPlayers, sets: SetScore[]) {
  return {
    playerAId: match.player_a_member_id,
    playerBId: match.player_b_member_id,
    winnerId: winnerFromSets(match, sets),
    sets,
  };
}

export function standingInputsFromMatches(matches: MatchForStandings[]) {
  return matches
    .filter(isFinalMatchForStandings)
    .map((match) => standingInputFromMatch(match, match.sets));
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
