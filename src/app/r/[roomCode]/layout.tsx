import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { type ReactNode, Suspense } from "react";
import { Shell } from "@/components/ttscore/app-chrome";
import { requestOriginFromHeaders } from "@/server/request-origin";
import { loadRoomSnapshot } from "../../../server/room/composition.ts";
import { RoomRealtimeProvider } from "./_live/room-live-provider";

export default function RoomCodeLayout({
  children,
  params,
}: {
  children: ReactNode;
  params: Promise<{ roomCode: string }>;
}) {
  return (
    <Suspense
      fallback={
        <Shell className="py-5 text-sm font-bold text-muted-foreground max-[620px]:py-3">
          <output>경기방을 불러오는 중입니다.</output>
        </Shell>
      }
    >
      <RoomCodeContent params={params}>{children}</RoomCodeContent>
    </Suspense>
  );
}

async function RoomCodeContent({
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
