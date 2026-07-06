import {
  hasEnoughMembersForSchedule,
  minimumScheduleMemberCount,
} from "../lib/room-rules.ts";
import { getDb, withTransaction } from "./db.ts";
import {
  assertRoomIsOpen,
  insertScheduledMatch,
  roomHasMatches,
  roomIdParam,
} from "./room-db-helpers.ts";
import { loadRoomMembers } from "./room-members.ts";
import type { RoomRow } from "./room-types.ts";
import { generateRoundRobin } from "./tournament.ts";

export async function generateSchedule(
  room: RoomRow,
  input: { scheduleVariant?: number } = {},
) {
  assertRoomIsOpen(room);

  if (roomHasMatches(room)) {
    throw new Error("이미 대진이 생성되었습니다.");
  }

  const members = loadRoomMembers(room);

  if (!hasEnoughMembersForSchedule(members.length)) {
    throw new Error(
      `참가자가 ${minimumScheduleMemberCount}명 이상 필요합니다.`,
    );
  }

  const generated = generateRoundRobin(
    members.map((member) => member.id),
    input.scheduleVariant,
  );

  withTransaction(() => {
    getDb()
      .prepare("DELETE FROM matches WHERE room_id = ?")
      .run(roomIdParam(room));

    for (const match of generated) {
      insertScheduledMatch(room, {
        roundIndex: match.roundIndex,
        sequenceIndex: match.sequenceIndex,
        playerAId: match.playerAId,
        playerBId: match.playerBId,
      });
    }

    getDb()
      .prepare("UPDATE rooms SET phase = 'league' WHERE id = ?")
      .run(roomIdParam(room));
  });
}
