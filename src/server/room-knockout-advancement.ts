import { getAll, getDb, getOne } from "./db.ts";
import { insertScheduledMatch, roomIdParam } from "./room-db-helpers.ts";
import type { MatchRow, RoomRow } from "./room-types.ts";
import {
  generateKnockoutFirstRound,
  pairKnockoutWinners,
} from "./tournament.ts";

export function advanceKnockoutWinner(room: RoomRow, completedMatch: MatchRow) {
  if (!completedMatch.bracket_round || !completedMatch.winner_member_id) {
    return;
  }

  const nextRound = completedMatch.bracket_round + 1;
  const existingNextRound = getOne<{ count: number }>(
    `SELECT COUNT(*) AS count
     FROM matches
     WHERE room_id = ? AND stage = 'knockout' AND bracket_round = ?`,
    roomIdParam(room),
    nextRound,
  )?.count;

  if (existingNextRound) {
    return;
  }

  const roundMatches = getAll<MatchRow>(
    `SELECT m.*, a.display_name AS player_a_name, b.display_name AS player_b_name
     FROM matches m
     JOIN room_members a ON a.id = m.player_a_member_id
     JOIN room_members b ON b.id = m.player_b_member_id
     WHERE m.room_id = ? AND m.stage = 'knockout' AND m.bracket_round = ?
     ORDER BY m.bracket_position ASC`,
    roomIdParam(room),
    completedMatch.bracket_round,
  ).map((match) => (match.id === completedMatch.id ? completedMatch : match));

  if (roundMatches.some((match) => !match.winner_member_id)) {
    return;
  }

  const winners = roundMatches
    .map((match) => match.winner_member_id)
    .filter((winnerId): winnerId is string => Boolean(winnerId));
  const entrants =
    completedMatch.bracket_round === 1
      ? [...firstRoundByeMemberIds(room), ...winners]
      : winners;

  if (entrants.length < 2) {
    return;
  }

  getDb().exec("BEGIN");
  try {
    for (const match of pairKnockoutWinners(entrants, nextRound)) {
      insertScheduledMatch(room, {
        roundIndex: match.roundIndex,
        sequenceIndex: match.roundIndex * 100 + match.positionIndex,
        playerAId: match.playerAId,
        playerBId: match.playerBId,
        stage: "knockout",
        bracketRound: match.roundIndex,
        bracketPosition: match.positionIndex,
      });
    }

    getDb().exec("COMMIT");
  } catch (error) {
    getDb().exec("ROLLBACK");
    throw error;
  }
}

function firstRoundByeMemberIds(room: RoomRow) {
  const seedMemberIds = getAll<{ member_id: string | null }>(
    `SELECT member_id
     FROM bracket_seeds
     WHERE room_id = ?
     ORDER BY seed_index ASC`,
    roomIdParam(room),
  )
    .map((seed) => seed.member_id)
    .filter((memberId): memberId is string => Boolean(memberId));

  if (seedMemberIds.length === 0) {
    return [];
  }

  return generateKnockoutFirstRound(seedMemberIds).byes.map(
    (bye) => bye.memberId,
  );
}
