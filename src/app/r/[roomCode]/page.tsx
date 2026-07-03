import { notFound } from "next/navigation";
import { getRoomByCode, loadRoomSnapshot } from "@/server/rooms";
import { RoomClient } from "./room-client";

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

  const snapshot = await loadRoomSnapshot(roomCode);

  if (!snapshot) {
    notFound();
  }

  return <RoomClient initialSnapshot={snapshot} />;
}
