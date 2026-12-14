import { useEffect } from "react";
import { useLocation, useNavigate } from "react-router";
import { type RoomTab, roomHref } from "../../_room/room-tabs";
import { isSingleMatchRoom } from "../../_room/single-match";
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
  const backgroundTab = backgroundTabFromState(useLocation().state);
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
      singleMatch={isSingleMatchRoom(snapshot)}
      backgroundTab={backgroundTab}
      match={match}
      room={snapshot.room}
    />
  ) : (
    <WinnerOnlyMatchInput
      key={match.id}
      access={snapshot.room.access}
      bestOfSets={snapshot.room.scoringRule.bestOfSets}
      initialRoomCompleted={snapshot.room.phase === "completed"}
      match={match}
      roomCode={snapshot.room.code}
    />
  );
}

/** 경기 링크가 넘긴 이전 탭. 직접 연 주소면 현황 탭을 배경으로 쓴다. */
function backgroundTabFromState(state: unknown): RoomTab {
  return typeof state === "object" &&
    state !== null &&
    "backgroundTab" in state &&
    state.backgroundTab === "matches"
    ? "matches"
    : "status";
}
