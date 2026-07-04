import { isFinalMatchStatus } from "./room-model.ts";
import { winnerFromSets } from "./room-scoring.ts";
import type { MatchRow } from "./room-types.ts";
import type { SetScore } from "./tournament.ts";

export function standingInputFromMatch(
  match: Pick<MatchRow, "player_a_member_id" | "player_b_member_id">,
  sets: SetScore[],
) {
  return {
    playerAId: match.player_a_member_id,
    playerBId: match.player_b_member_id,
    winnerId: winnerFromSets(match, sets),
    sets,
  };
}

export function standingInputsFromMatches<
  TMatch extends Pick<
    MatchRow,
    "player_a_member_id" | "player_b_member_id" | "status"
  > & { sets: SetScore[] },
>(matches: TMatch[]) {
  return matches
    .filter((match) => isFinalMatchStatus(match.status))
    .map((match) => standingInputFromMatch(match, match.sets));
}
