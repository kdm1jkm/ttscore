import type { WithId } from "../lib/id-index.ts";
import {
  hasEnoughMembersForSchedule,
  scheduleMemberCountMessage,
} from "../lib/room-rules.ts";
import { getDb, withTransaction } from "./db.ts";
import {
  assertRoomIsOpen,
  insertScheduledMatch,
  roomHasMatches,
  roomIdParam,
} from "./room-db-helpers.ts";
import { loadRoomMembers } from "./room-members.ts";
import { roomMessages } from "./room-messages.ts";
import type { RoomRow } from "./room-types.ts";
import { generateRoundRobin } from "./tournament.ts";

export async function generateSchedule(
  room: RoomRow,
  input: { scheduleVariant?: number } = {},
) {
  assertRoomIsOpen(room);

  if (roomHasMatches(room)) {
    throw new Error(roomMessages.duplicateSchedule);
  }

  const members = loadRoomMembers(room);

  if (!hasEnoughMembersForSchedule(members.length)) {
    throw new Error(scheduleMemberCountMessage());
  }

  const generated = scheduledMatchesForMembers(members, input.scheduleVariant);

  withTransaction(() => {
    getDb()
      .$client.prepare("DELETE FROM matches WHERE room_id = ?")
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
      .$client.prepare("UPDATE rooms SET phase = 'league' WHERE id = ?")
      .run(roomIdParam(room));
  });
}

function scheduledMatchesForMembers(
  members: WithId[],
  scheduleVariant?: number,
) {
  return generateRoundRobin(
    members.map((member) => member.id),
    scheduleVariant,
  );
}
