import type { MatchDraftSnapshot } from "./room-types.ts";

export type RoomScoreChangedEvent = {
  roomCode: string;
  matchId: string;
  revision: number;
  kind: "draft" | "final" | "clear";
  draft: MatchDraftSnapshot | null;
  refreshRoom: boolean;
};

export type RoomDocumentChangedEvent = {
  roomCode: string;
  revision: number;
};
