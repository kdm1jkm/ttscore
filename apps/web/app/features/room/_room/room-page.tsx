import { MatchRouteClient } from "../m/[matchIndex]/match-route-client";
import { useRoomSyncState } from "../sync/room-sync-provider";
import { RoomShell } from "./room-shell";
import type { RoomTab } from "./room-tabs";
import { isSingleMatchRoom } from "./single-match";

export function RoomPageView({ activeTab }: { activeTab: RoomTab }) {
  const { snapshot } = useRoomSyncState();
  return isSingleMatchRoom(snapshot) ? (
    <MatchRouteClient matchIndex={1} roomCode={snapshot.room.code} />
  ) : (
    <RoomShell activeTab={activeTab} />
  );
}
