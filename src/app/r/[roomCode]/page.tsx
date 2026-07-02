import { notFound } from "next/navigation";
import { loadRoomSnapshot } from "@/server/rooms";
import { RoomClient } from "./room-client";

export default async function RoomPage({
  params,
}: {
  params: Promise<{ roomCode: string }>;
}) {
  const { roomCode } = await params;
  const snapshot = await loadRoomSnapshot(roomCode);

  if (!snapshot) {
    notFound();
  }

  return <RoomClient initialSnapshot={snapshot} />;
}
