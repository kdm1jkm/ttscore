import { randomInt } from "node:crypto";
import {
  displayNameLengthMessage,
  hasValidDisplayNameLength,
  normalizedDisplayName,
} from "../lib/room-rules.ts";
import { getAll, getDb, getOne, withTransaction } from "./db.ts";
import { createUuidV7String, isUuidV7String } from "./ids.ts";
import {
  assertParticipantSetupOpen,
  assertRoomIsOpen,
  roomIdParam,
} from "./room-db-helpers.ts";
import {
  type MemberMoveDirection,
  memberMoveSwap,
  memberSortOrderUpdates,
  shuffledMemberOrder,
} from "./room-member-order.ts";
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

  const trimmedName = normalizedDisplayName(displayName);

  if (!hasValidDisplayNameLength(trimmedName)) {
    throw new Error(displayNameLengthMessage());
  }

  assertDisplayNameAvailable(room, trimmedName);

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

function assertDisplayNameAvailable(room: RoomRow, displayName: string) {
  const existingByName = getOne<MemberRow>(
    `SELECT * FROM room_members
     WHERE room_id = ? AND display_name = ?
     ORDER BY sort_order ASC, id ASC`,
    roomIdParam(room),
    displayName,
  );

  if (existingByName) {
    throw new Error("이미 같은 이름의 참가자가 있습니다.");
  }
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
  direction: MemberMoveDirection,
) {
  assertMemberSetupEditable(room);
  assertMemberExists(room, memberId);

  const members = loadRoomMembers(room);

  const swap = memberMoveSwap(members, memberId, direction);

  if (!swap) {
    return;
  }

  withTransaction(() => {
    updateMemberSortOrder(room, swap.current.id, swap.target.sort_order);
    updateMemberSortOrder(room, swap.target.id, swap.current.sort_order);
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
