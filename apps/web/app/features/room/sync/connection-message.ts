export type RoomConnection = "connecting" | "live" | "reconnecting" | "offline";

export function roomConnectionMessage(connection: RoomConnection) {
  if (connection === "reconnecting") return "다시 연결 중";
  if (connection === "offline") return "연결 끊김";
  return "";
}

export function matchInputConnectionMessage({
  connection,
  hasPendingSave,
  optimisticEnabled,
  phoneLandscape,
}: {
  connection: RoomConnection;
  hasPendingSave: boolean;
  optimisticEnabled: boolean;
  phoneLandscape: boolean;
}) {
  if (!optimisticEnabled || (!phoneLandscape && !hasPendingSave)) return "";
  return roomConnectionMessage(connection);
}
