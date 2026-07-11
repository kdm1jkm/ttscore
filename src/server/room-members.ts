import { randomInt } from "node:crypto";
import { displayNameInput } from "../lib/room-rules.ts";
import { getAll, getDb, getOne, withTransaction } from "./db.ts";
import { createUuidV7String, isUuidV7String } from "./ids.ts";
import {
  assertParticipantSetupOpen,
  assertRoomIsOpen,
  roomIdParam,
} from "./room-db-helpers.ts";
import { clampSkillLevel } from "./room-handicap.ts";
import {
  type MemberMoveDirection,
  memberMoveSortOrderUpdates,
  memberSortOrderUpdates,
  shuffledMemberOrder,
} from "./room-member-order.ts";
import { roomMessages } from "./room-messages.ts";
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

export async function addMember(
  room: RoomRow,
  displayName: string,
  skillLevel = 10,
) {
  assertMemberSetupEditable(room);

  const input = displayNameInput(displayName);

  if (!input.ok) {
    throw new Error(input.message);
  }

  assertDisplayNameAvailable(room, input.displayName);

  getDb()
    .$client.prepare(
      `INSERT INTO room_members (
        id, room_id, display_name, skill_level, sort_order
      ) VALUES (?, ?, ?, ?, ?)`,
    )
    .run(
      createUuidV7String(),
      roomIdParam(room),
      input.displayName,
      clampSkillLevel(skillLevel),
      nextMemberSortOrder(room),
    );
}

function assertDisplayNameAvailable(room: RoomRow, displayName: string) {
  const existingByName = getOne<MemberRow>(
    `SELECT * FROM room_members
     WHERE room_id = ? AND display_name = ?
     ORDER BY sort_order ASC, id ASC`,
    roomIdParam(room),
    displayName,
  );

  if (existingByName) {
    throw new Error(roomMessages.duplicateMemberName);
  }
}

export async function deleteMember(room: RoomRow, memberId: string) {
  assertMemberSetupEditable(room);

  assertMemberExists(room, memberId);

  getDb()
    .$client.prepare("DELETE FROM room_members WHERE room_id = ? AND id = ?")
    .run(roomIdParam(room), memberId);
}

export async function moveMember(
  room: RoomRow,
  memberId: string,
  direction: MemberMoveDirection,
) {
  assertMemberSetupEditable(room);
  assertMemberExists(room, memberId);

  const members = loadRoomMembers(room);
  const updates = memberMoveSortOrderUpdates(members, memberId, direction);

  if (updates.length === 0) {
    return;
  }

  withTransaction(() => {
    updates.forEach((update) => {
      updateMemberSortOrder(room, update.memberId, update.sortOrder);
    });
  });
}

export async function shuffleMembers(room: RoomRow) {
  assertMemberSetupEditable(room);

  const members = loadRoomMembers(room);

  if (members.length < 2) {
    return;
  }

  const shuffled = shuffledMemberOrder(members, randomInt);

  withTransaction(() => {
    memberSortOrderUpdates(shuffled).forEach((update) => {
      updateMemberSortOrder(room, update.memberId, update.sortOrder);
    });
  });
}

export async function updateMemberSkillLevel(
  room: RoomRow,
  memberId: string,
  skillLevel: number,
) {
  assertMemberSetupEditable(room);
  assertMemberExists(room, memberId);

  getDb()
    .$client.prepare(
      "UPDATE room_members SET skill_level = ? WHERE room_id = ? AND id = ?",
    )
    .run(clampSkillLevel(skillLevel), roomIdParam(room), memberId);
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
    throw new Error(roomMessages.memberNotFound);
  }
}

function requireMemberId(memberId: string) {
  if (!isUuidV7String(memberId)) {
    throw new Error(roomMessages.memberNotFound);
  }
}

function updateMemberSortOrder(
  room: RoomRow,
  memberId: string,
  sortOrder: number,
) {
  getDb()
    .$client.prepare(
      "UPDATE room_members SET sort_order = ? WHERE room_id = ? AND id = ?",
    )
    .run(sortOrder, roomIdParam(room), memberId);
}
