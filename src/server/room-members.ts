import { randomInt } from "node:crypto";
import { getAll, getDb, getOne, nowIso } from "./db.ts";
import { createOpaqueId } from "./ids.ts";
import {
  assertParticipantSetupOpen,
  assertRoomIsOpen,
  logRoomEvent,
  roomIdParam,
} from "./room-db-helpers.ts";
import type { MemberRow, RoomRow } from "./room-types.ts";

export async function addMember(room: RoomRow, displayName: string) {
  assertRoomIsOpen(room);
  assertParticipantSetupOpen(room);

  const trimmedName = displayName.trim();

  if (trimmedName.length < 2) {
    throw new Error("참가자 이름을 2자 이상 입력해 주세요.");
  }

  const existingByName = getOne<MemberRow>(
    `SELECT * FROM room_members
     WHERE room_id = ? AND display_name = ?
     ORDER BY sort_order ASC, created_at ASC`,
    roomIdParam(room),
    trimmedName,
  );

  if (existingByName) {
    throw new Error("이미 같은 이름의 참가자가 있습니다.");
  }

  const nextSortOrder =
    getOne<{ nextSortOrder: number }>(
      "SELECT COALESCE(MAX(sort_order), 0) + 1 AS nextSortOrder FROM room_members WHERE room_id = ?",
      roomIdParam(room),
    )?.nextSortOrder ?? 1;

  getDb()
    .prepare(
      `INSERT INTO room_members (
        id, room_id, display_name, sort_order, created_at
      ) VALUES (?, ?, ?, ?, ?)`,
    )
    .run(
      createOpaqueId(),
      roomIdParam(room),
      trimmedName,
      nextSortOrder,
      nowIso(),
    );
  logRoomEvent(room, "member.added", { displayName: trimmedName });
}

export async function deleteMember(room: RoomRow, memberId: string) {
  assertRoomIsOpen(room);
  assertParticipantSetupOpen(room);

  const matchCount = getOne<{ count: number }>(
    "SELECT COUNT(*) AS count FROM matches WHERE room_id = ?",
    roomIdParam(room),
  )?.count;

  if (matchCount) {
    throw new Error("대진 생성 후에는 참가자를 삭제할 수 없습니다.");
  }

  const member = getOne<MemberRow>(
    "SELECT * FROM room_members WHERE room_id = ? AND id = ?",
    roomIdParam(room),
    memberId,
  );

  if (!member) {
    throw new Error("참가자를 찾을 수 없습니다.");
  }

  getDb()
    .prepare("DELETE FROM room_members WHERE room_id = ? AND id = ?")
    .run(roomIdParam(room), memberId);
  logRoomEvent(room, "member.deleted", { memberId });
}

export async function moveMember(
  room: RoomRow,
  memberId: string,
  direction: "up" | "down",
) {
  assertRoomIsOpen(room);
  assertParticipantSetupOpen(room);

  const members = getAll<MemberRow>(
    `SELECT * FROM room_members
     WHERE room_id = ?
     ORDER BY sort_order ASC, created_at ASC, id ASC`,
    roomIdParam(room),
  );
  const currentIndex = members.findIndex((member) => member.id === memberId);

  if (currentIndex < 0) {
    throw new Error("참가자를 찾을 수 없습니다.");
  }

  const targetIndex = direction === "up" ? currentIndex - 1 : currentIndex + 1;
  const current = members[currentIndex];
  const target = members[targetIndex];

  if (!current || !target) {
    return;
  }

  getDb().exec("BEGIN");
  try {
    getDb()
      .prepare(
        "UPDATE room_members SET sort_order = ? WHERE room_id = ? AND id = ?",
      )
      .run(target.sort_order, roomIdParam(room), current.id);
    getDb()
      .prepare(
        "UPDATE room_members SET sort_order = ? WHERE room_id = ? AND id = ?",
      )
      .run(current.sort_order, roomIdParam(room), target.id);
    logRoomEvent(room, "member.moved", {
      memberId,
      direction,
      fromIndex: currentIndex,
      toIndex: targetIndex,
    });
    getDb().exec("COMMIT");
  } catch (error) {
    getDb().exec("ROLLBACK");
    throw error;
  }
}

export async function shuffleMembers(room: RoomRow) {
  assertRoomIsOpen(room);
  assertParticipantSetupOpen(room);

  const members = getAll<MemberRow>(
    `SELECT * FROM room_members
     WHERE room_id = ?
     ORDER BY sort_order ASC, created_at ASC, id ASC`,
    roomIdParam(room),
  );

  if (members.length < 2) {
    return;
  }

  const shuffled = [...members];

  for (let index = shuffled.length - 1; index > 0; index -= 1) {
    const targetIndex = randomInt(index + 1);
    [shuffled[index], shuffled[targetIndex]] = [
      shuffled[targetIndex] as MemberRow,
      shuffled[index] as MemberRow,
    ];
  }

  if (shuffled.every((member, index) => member.id === members[index]?.id)) {
    shuffled.push(shuffled.shift() as MemberRow);
  }

  getDb().exec("BEGIN");
  try {
    const statement = getDb().prepare(
      "UPDATE room_members SET sort_order = ? WHERE room_id = ? AND id = ?",
    );

    shuffled.forEach((member, index) => {
      statement.run(index + 1, roomIdParam(room), member.id);
    });
    logRoomEvent(room, "member.shuffled", {
      memberIds: shuffled.map((member) => member.id),
    });
    getDb().exec("COMMIT");
  } catch (error) {
    getDb().exec("ROLLBACK");
    throw error;
  }
}
