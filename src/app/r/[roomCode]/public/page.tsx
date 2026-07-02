import { notFound } from "next/navigation";
import { loadPublicRoomSnapshot } from "@/server/rooms";
import { PublicRoomClient } from "./public-room-client";

export default async function PublicRoomPage({
  params,
}: {
  params: Promise<{ roomCode: string }>;
}) {
  const { roomCode } = await params;
  const snapshot = await loadPublicRoomSnapshot(roomCode);

  if (!snapshot) {
    notFound();
  }

  return <PublicRoomClient initialSnapshot={snapshot} />;
}
