import { headers } from "next/headers";
import { redirect } from "next/navigation";
import type { ReactNode } from "react";
import { requestOriginFromHeaders } from "@/server/request-origin";
import { loadRoomSnapshot } from "@/server/rooms";
import { RoomRealtimeProvider } from "./_live/room-live-provider";

export default async function RoomCodeLayout({
  children,
  params,
}: {
  children: ReactNode;
  params: Promise<{ roomCode: string }>;
}) {
  const { roomCode } = await params;
  const snapshot = await loadRoomSnapshot(
    roomCode,
    requestOriginFromHeaders(await headers()),
  );

  if (!snapshot) {
    redirect("/");
  }

  return (
    <RoomRealtimeProvider key={roomCode} initialSnapshot={snapshot}>
      {children}
    </RoomRealtimeProvider>
  );
}
