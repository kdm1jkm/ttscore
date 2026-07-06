import { randomInt } from "node:crypto";
import {
  hasValidDisplayNameLength,
  maximumDisplayNameLength,
  minimumDisplayNameLength,
} from "../lib/room-rules.ts";
import { getAll, getDb, getOne, withTransaction } from "./db.ts";
import { createUuidV7String, isUuidV7String } from "./ids.ts";
import {
  assertParticipantSetupOpen,
  assertRoomIsOpen,
  roomIdParam,
} from "./room-db-helpers.ts";
import type { MemberRow, RoomRow } from "./room-types.ts";

type NextSortOrderRow = { nextSortOrder: number };

export function loadRoomMembers(room: RoomRow) {
  return getAll<MemberRow>(
    `SELECT * FROM room_members
     WHERE room_id = ?
     ORDER BY sort_order ASC, id ASC`,
    roomIdParam(room),
  );
}

export async function addMember(room: RoomRow, displayName: string) {
  assertMemberSetupEditable(room);

  const trimmedName = displayName.trim();

  if (!hasValidDisplayNameLength(trimmedName)) {
    throw new Error(
      `참가자 이름을 ${minimumDisplayNameLength}-${maximumDisplayNameLength}자로 입력해 주세요.`,
    );
  }

  const existingByName = getOne<MemberRow>(
    `SELECT * FROM room_members
     WHERE room_id = ? AND display_name = ?
     ORDER BY sort_order ASC, id ASC`,
    roomIdParam(room),
    trimmedName,
  );

  if (existingByName) {
    throw new Error("이미 같은 이름의 참가자가 있습니다.");
  }

  getDb()
    .prepare(
      `INSERT INTO room_members (
        id, room_id, display_name, sort_order
      ) VALUES (?, ?, ?, ?)`,
    )
    .run(
      createUuidV7String(),
      roomIdParam(room),
      trimmedName,
      nextMemberSortOrder(room),
    );
}

export async function deleteMember(room: RoomRow, memberId: string) {
  assertMemberSetupEditable(room);

  assertMemberExists(room, memberId);

  getDb()
    .prepare("DELETE FROM room_members WHERE room_id = ? AND id = ?")
    .run(roomIdParam(room), memberId);
}

export async function moveMember(
  room: RoomRow,
  memberId: string,
  direction: "up" | "down",
) {
  assertMemberSetupEditable(room);

  const members = loadRoomMembers(room);
  const currentIndex = memberIndexById(members, memberId);

  const targetIndex = direction === "up" ? currentIndex - 1 : currentIndex + 1;
  const current = members[currentIndex];
  const target = members[targetIndex];

  if (!current || !target) {
    return;
  }

  withTransaction(() => {
    updateMemberSortOrder(room, current.id, target.sort_order);
    updateMemberSortOrder(room, target.id, current.sort_order);
  });
}

export async function shuffleMembers(room: RoomRow) {
  assertMemberSetupEditable(room);

  const members = loadRoomMembers(room);

  if (members.length < 2) {
    return;
  }

  const shuffled = [...members];

  for (let index = shuffled.length - 1; index > 0; index -= 1) {
    const targetIndex = randomInt(index + 1);
    const current = shuffled[index];
    const target = shuffled[targetIndex];

    if (current && target) {
      shuffled[index] = target;
      shuffled[targetIndex] = current;
    }
  }

  if (shuffled.every((member, index) => member.id === members[index]?.id)) {
    const first = shuffled.shift();

    if (first) {
      shuffled.push(first);
    }
  }

  withTransaction(() => {
    shuffled.forEach((member, index) => {
      updateMemberSortOrder(room, member.id, index + 1);
    });
  });
}

function assertMemberSetupEditable(room: RoomRow) {
  assertRoomIsOpen(room);
  assertParticipantSetupOpen(room);
}

function nextMemberSortOrder(room: RoomRow) {
  return (
    getOne<NextSortOrderRow>(
      "SELECT COALESCE(MAX(sort_order), 0) + 1 AS nextSortOrder FROM room_members WHERE room_id = ?",
      roomIdParam(room),
    )?.nextSortOrder ?? 1
  );
}

function assertMemberExists(room: RoomRow, memberId: string) {
  requireMemberId(memberId);

  const member = getOne<MemberRow>(
    "SELECT * FROM room_members WHERE room_id = ? AND id = ?",
    roomIdParam(room),
    memberId,
  );

  if (!member) {
    throw new Error("참가자를 찾을 수 없습니다.");
  }
}

function memberIndexById(members: MemberRow[], memberId: string) {
  requireMemberId(memberId);

  const currentIndex = members.findIndex((member) => member.id === memberId);

  if (currentIndex < 0) {
    throw new Error("참가자를 찾을 수 없습니다.");
  }

  return currentIndex;
}

function requireMemberId(memberId: string) {
  if (!isUuidV7String(memberId)) {
    throw new Error("참가자를 찾을 수 없습니다.");
  }
}

function updateMemberSortOrder(
  room: RoomRow,
  memberId: string,
  sortOrder: number,
) {
  getDb()
    .prepare(
      "UPDATE room_members SET sort_order = ? WHERE room_id = ? AND id = ?",
    )
    .run(sortOrder, roomIdParam(room), memberId);
}
