import { headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { requestOriginFromHeaders } from "@/server/request-origin";
import { loadRoomSnapshot } from "@/server/rooms";
import { MatchInputClient } from "./match-input-client";

export default async function MatchInputPage({
  params,
}: {
  params: Promise<{ roomCode: string; matchIndex: string }>;
}) {
  const { roomCode, matchIndex: matchIndexParam } = await params;
  const snapshot = await loadRoomSnapshot(
    roomCode,
    requestOriginFromHeaders(await headers()),
  );

  if (!snapshot) {
    redirect("/");
  }

  const matchIndex = /^[1-9]\d*$/.test(matchIndexParam)
    ? Number.parseInt(matchIndexParam, 10)
    : Number.NaN;
  const match =
    Number.isSafeInteger(matchIndex) && matchIndex > 0
      ? snapshot?.matches[matchIndex - 1]
      : undefined;

  if (!match) {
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
