import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { requestOriginFromHeaders } from "@/server/request-origin";
import { getRoomByCode, loadRoomSnapshot } from "@/server/rooms";
import { MatchInputClient } from "./match-input-client";

export default async function MatchInputPage({
  params,
}: {
  params: Promise<{ roomCode: string; matchIndex: string }>;
}) {
  const { roomCode, matchIndex: matchIndexParam } = await params;
  const room = getRoomByCode(roomCode);

  if (!room) {
    notFound();
  }

  const snapshot = await loadRoomSnapshot(
    roomCode,
    requestOriginFromHeaders(await headers()),
  );
  const matchIndex = /^[1-9]\d*$/.test(matchIndexParam)
    ? Number.parseInt(matchIndexParam, 10)
    : Number.NaN;
  const match =
    Number.isSafeInteger(matchIndex) && matchIndex > 0
      ? snapshot?.matches[matchIndex - 1]
      : undefined;

  if (!snapshot || !match) {
    notFound();
  }

  return (
    <MatchInputClient
      match={match}
      matchIndex={matchIndex}
      snapshot={snapshot}
    />
  );
}
