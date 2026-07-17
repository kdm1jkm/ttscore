import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { integerOrZero } from "@/lib/numbers";
import { requestOriginFromHeaders } from "@/server/request-origin";
import { loadRoomSnapshot } from "@/server/rooms";
import { roomHref } from "../../_room/room-tabs";
import { MatchInputClient } from "./match-input-client";
import { WinnerOnlyMatchInput } from "./winner-only-match-input";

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

  const matchIndex = integerOrZero(matchIndexParam);
  const match =
    Number.isSafeInteger(matchIndex) && matchIndex > 0
      ? snapshot?.matches[matchIndex - 1]
      : undefined;

  if (!match) {
    redirect(roomHref(roomCode));
  }

  return snapshot.room.scoreMode === "detailed" ? (
    <MatchInputClient
      match={match}
      revision={snapshot.revision}
      room={snapshot.room}
    />
  ) : (
    <WinnerOnlyMatchInput
      access={snapshot.room.access}
      bestOfSets={snapshot.room.scoringRule.bestOfSets}
      initialRoomCompleted={snapshot.room.phase === "completed"}
      match={match}
      revision={snapshot.revision}
      roomCode={snapshot.room.code}
      realtimeKey={snapshot.room.realtimeKey}
    />
  );
}
