import type { RoomAccessMode } from "../domain/room-access.ts";
import type { StoredRoomDocument } from "../domain/room-document-codec.ts";
import type { RoomRealtimeChange } from "../domain/room-events.ts";

export type RoomRecord = StoredRoomDocument & {
  roomId: string;
  revision: number;
  createdAt: Date;
  updatedAt: Date;
};

export type RoomAccessCode = {
  code: string;
  mode: RoomAccessMode;
};

export type RoomAccessRecord = RoomAccessCode & {
  roomId: string;
};

export type NewRoomRecord = Pick<RoomRecord, "data" | "metadata" | "roomId"> & {
  accessCodes: RoomAccessCode[];
};

export type NewCompetitionRoomRecord = NewRoomRecord & {
  nodeKey: string;
};

export type CompetitionRoomSummaryRecord = {
  roomId: string;
  phase: "setup" | "league" | "completed";
  ownershipMode: "standalone" | "competition_owned";
  ownerCompetitionId: string | null;
};

export class RoomAccessCodeConflictError extends Error {
  constructor() {
    super("공유 코드가 이미 사용 중입니다.");
    this.name = "RoomAccessCodeConflictError";
  }
}

export interface RoomDocumentStore {
  find(roomId: string): Promise<RoomRecord | null>;
  findAccessCode(code: string): Promise<RoomAccessRecord | null>;
  findAccessCodes(roomId: string): Promise<RoomAccessCode[]>;
  insert(input: NewRoomRecord): Promise<RoomRecord>;
  replace(
    roomId: string,
    roomCode: string,
    expectedRevision: number,
    document: StoredRoomDocument,
    change: RoomRealtimeChange,
  ): Promise<RoomRecord | null>;
}
