import { useEffect } from "react";
import { useNavigate } from "react-router";
import { roomHref } from "../../_room/room-tabs";
import {
  useRoomSyncActions,
  useRoomSyncState,
} from "../../sync/room-sync-provider";
import { MatchInputClient } from "./match-input-client";
import { WinnerOnlyMatchInput } from "./winner-only-match-input";

export function MatchRouteClient({
  matchIndex,
  roomCode,
}: {
  matchIndex: number;
  roomCode: string;
}) {
  const navigate = useNavigate();
  const { snapshot } = useRoomSyncState();
  const match =
    Number.isSafeInteger(matchIndex) && matchIndex > 0
      ? snapshot.matches[matchIndex - 1]
      : undefined;

  const matchId = match?.id;
  const { updatePresence } = useRoomSyncActions();
  useEffect(() => {
    if (matchId) updatePresence({ view: "match", matchId });
  }, [matchId, updatePresence]);
  useEffect(() => {
    if (!match) {
      navigate(roomHref(roomCode), { replace: true });
    }
  }, [match, roomCode, navigate]);

  useEffect(() => {
    if (match)
      document.title =
        match.player_a_name +
        " · " +
        match.player_b_name +
        " | " +
        snapshot.room.name +
        " | TTScore";
  }, [match, snapshot.room.name]);
  if (!match) return null;

  return snapshot.room.scoreMode === "detailed" ? (
    <MatchInputClient
      key={match.id}
      match={match}
      members={snapshot.members}
      room={snapshot.room}
    />
  ) : (
    <WinnerOnlyMatchInput
      key={match.id}
      access={snapshot.room.access}
      bestOfSets={snapshot.room.scoringRule.bestOfSets}
      handicap={snapshot.room.handicap}
      initialRoomCompleted={snapshot.room.phase === "completed"}
      match={match}
      members={snapshot.members}
      roomCode={snapshot.room.code}
    />
  );
}
