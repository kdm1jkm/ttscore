import { getDb, nowIso } from "./db.ts";
import {
  insertBracketSeed,
  insertScheduledMatch,
  logRoomEvent,
  roomIdParam,
} from "./room-db-helpers.ts";
import type { MemberRow, RoomRow } from "./room-types.ts";
import { generateKnockoutFirstRound } from "./tournament.ts";

export function createSingleEliminationSchedule(
  room: RoomRow,
  members: MemberRow[],
) {
  const bracket = generateKnockoutFirstRound(
    members.map((member) => member.id),
  );

  getDb().exec("BEGIN");
  try {
    getDb()
      .prepare("DELETE FROM matches WHERE room_id = ?")
      .run(roomIdParam(room));
    getDb()
      .prepare("DELETE FROM bracket_seeds WHERE room_id = ?")
      .run(roomIdParam(room));

    for (const [index, member] of members.entries()) {
      insertBracketSeed(room, {
        seedIndex: index + 1,
        memberId: member.id,
        sourceLabel: `#${index + 1}`,
      });
    }

    for (const match of bracket.pairs) {
      insertScheduledMatch(room, {
        roundIndex: match.roundIndex,
        sequenceIndex: match.positionIndex,
        playerAId: match.playerAId,
        playerBId: match.playerBId,
        stage: "knockout",
        bracketRound: match.roundIndex,
        bracketPosition: match.positionIndex,
      });
    }

    getDb()
      .prepare(
        "UPDATE rooms SET status = 'running', phase = 'knockout', updated_at = ? WHERE code = ?",
      )
      .run(nowIso(), room.code);
    logRoomEvent(room, "knockout.created", {
      seedMemberIds: members.map((member) => member.id),
      byes: bracket.byes,
    });
    getDb().exec("COMMIT");
  } catch (error) {
    getDb().exec("ROLLBACK");
    throw error;
  }
}
