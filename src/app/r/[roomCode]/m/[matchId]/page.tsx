import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { requestOriginFromHeaders } from "@/server/request-origin";
import { getRoomByCode, loadRoomSnapshot } from "@/server/rooms";
import { MatchInputClient } from "./match-input-client";

export default async function MatchInputPage({
  params,
}: {
  params: Promise<{ roomCode: string; matchId: string }>;
}) {
  const { roomCode, matchId } = await params;
  const room = getRoomByCode(roomCode);

  if (!room) {
    notFound();
  }

  const snapshot = await loadRoomSnapshot(
    roomCode,
    requestOriginFromHeaders(await headers()),
  );
  const match = snapshot?.matches.find((candidate) => candidate.id === matchId);

  if (!snapshot || !match) {
    notFound();
  }

  return <MatchInputClient match={match} snapshot={snapshot} />;
}
