import type { MatchRow } from "./room-types.ts";
import {
  countSets,
  isFinalMatchStatus,
  type MatchStatus,
  type SetScore,
} from "./tournament.ts";

type MatchPlayers = Pick<MatchRow, "player_a_member_id" | "player_b_member_id">;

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

function winnerFromSets(match: MatchPlayers, sets: SetScore[]) {
  const counts = countSets(sets);

  return counts.playerASets > counts.playerBSets
    ? match.player_a_member_id
    : match.player_b_member_id;
}
