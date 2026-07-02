import { notFound } from "next/navigation";
import {
  getRoomByCode,
  getViewerMember,
  loadRoomSnapshot,
} from "@/server/rooms";
import { RoomClient } from "./room-client";
import { RoomJoinGate } from "./room-join-gate";

export default async function RoomPage({
  params,
}: {
  params: Promise<{ roomCode: string }>;
}) {
  const { roomCode } = await params;
  const room = getRoomByCode(roomCode);

  if (!room) {
    notFound();
  }

  const { member } = await getViewerMember(room);

  if (room.password_hash && !member) {
    return <RoomJoinGate roomCode={roomCode} hasPassword />;
  }

  const snapshot = await loadRoomSnapshot(roomCode);

  if (!snapshot) {
    notFound();
  }

  return <RoomClient initialSnapshot={snapshot} />;
}
