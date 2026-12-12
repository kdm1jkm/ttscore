import type { RoomBootstrapResponse } from "@ttscore/protocol/http/rooms";
import {
  createContext,
  type ReactNode,
  useContext,
  useEffect,
  useState,
} from "react";
import { useStore } from "zustand";
import { RouteErrorView } from "../../../components/ttscore/route-error-view";
import { createRoomSyncStore } from "./room-sync-store";
import { createRoomWsClient } from "./room-ws-client";

function room(bootstrap: RoomBootstrapResponse) {
  const store = createRoomSyncStore(bootstrap);
  return { store, client: createRoomWsClient(store) };
}
const Context = createContext<ReturnType<typeof room> | null>(null);
export function RoomSyncProvider({
  bootstrap,
  children,
}: {
  bootstrap: RoomBootstrapResponse;
  children: ReactNode;
}) {
  const [value] = useState(() => room(bootstrap));
  useEffect(() => value.client.start(), [value]);
  const removed = useStore(value.store, (s) => s.removed);
  if (removed) return <RouteErrorView notFound />;
  return <Context.Provider value={value}>{children}</Context.Provider>;
}
function useRoom() {
  const room = useContext(Context);
  if (!room) throw new Error("실시간 연결이 필요합니다.");
  return room;
}
export function useRoomSyncStoreApi() {
  return useRoom().store;
}
export function useRoomSyncState() {
  return useStore(useRoomSyncStoreApi());
}
export function useRoomConnection() {
  return useStore(useRoomSyncStoreApi(), (s) => s.connection);
}
export function useMatchHasPendingSave(matchId: string) {
  return useStore(
    useRoomSyncStoreApi(),
    (s) =>
      s.pendingPoints.some((op) => op.matchId === matchId) ||
      Array.from(s.pendingCmds.values()).some(
        (cmd) => "matchId" in cmd && cmd.matchId === matchId,
      ),
  );
}
export function useRoomSyncActions() {
  return useRoom().client.actions;
}
