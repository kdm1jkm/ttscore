import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { requestOriginFromHeaders } from "@/server/request-origin";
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

  const snapshot = await loadRoomSnapshot(
    roomCode,
    requestOriginFromHeaders(await headers()),
  );

  if (!snapshot) {
    notFound();
  }

  return <RoomClient initialSnapshot={snapshot} />;
}
