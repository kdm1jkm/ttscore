import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { requestOriginFromHeaders } from "@/server/request-origin";
import { loadRoomSnapshot } from "@/server/rooms";
import { RoomClient } from "../room-client";
import { fullscreenFromSearchParam, roomTabFromSegment } from "../room-tabs";

export default async function RoomTabPage({
  params,
  searchParams,
}: {
  params: Promise<{ roomCode: string; tab: string }>;
  searchParams: Promise<{ fullscreen?: string | string[] }>;
}) {
  const { roomCode, tab } = await params;
  const activeTab = roomTabFromSegment(tab);

  if (!activeTab) {
    redirect(`/r/${roomCode}`);
  }

  const snapshot = await loadRoomSnapshot(
    roomCode,
    requestOriginFromHeaders(await headers()),
  );

  if (!snapshot) {
    redirect("/");
  }

  return (
    <RoomClient
      activeTab={activeTab}
      fullscreen={fullscreenFromSearchParam((await searchParams).fullscreen)}
      initialSnapshot={snapshot}
    />
  );
}
