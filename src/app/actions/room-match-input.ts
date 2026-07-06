import { integerOrZero } from "../../lib/numbers.ts";
import { isUuidV7String } from "../../server/ids.ts";
import type {
  ChangeMatchDraftScoreInput as ServerChangeMatchDraftScoreInput,
  SaveMatchDraftInput as ServerSaveMatchDraftInput,
} from "../../server/rooms.ts";
import { isRoomCode } from "./room-form.ts";

export type SaveMatchDraftInput = ServerSaveMatchDraftInput & {
  roomCode: string;
};

export type ChangeMatchDraftScoreInput = ServerChangeMatchDraftScoreInput & {
  roomCode: string;
};

export function readSaveMatchDraftInput(input: SaveMatchDraftInput) {
  const base = readMatchWriteTarget(input);

  return {
    ...base,
    activeSetIndex: integerOrZero(input.activeSetIndex),
    sets: Array.isArray(input.sets) ? input.sets : [],
  };
}

export function readChangeMatchDraftScoreInput(
  input: ChangeMatchDraftScoreInput,
) {
  const base = readMatchWriteTarget(input);

  return {
    ...base,
    delta: finiteNumberOrUndefined(input.delta),
    player: playerFromInput(input.player),
    score: finiteNumberOrUndefined(input.score),
    setIndex: integerOrZero(input.setIndex),
  };
}

function playerFromInput(
  value: unknown,
): ServerChangeMatchDraftScoreInput["player"] {
  return value === "B" ? "B" : "A";
}

export function readMatchWriteTarget(input: {
  matchId: string;
  roomCode: string;
}) {
  const roomCode = String(input.roomCode ?? "");
  const matchId = String(input.matchId ?? "");

  if (!isRoomCode(roomCode)) {
    throw new Error("방을 찾을 수 없습니다.");
  }

  if (!isUuidV7String(matchId)) {
    throw new Error("경기를 찾을 수 없습니다.");
  }

  return { matchId, roomCode };
}

function finiteNumberOrUndefined(value: unknown) {
  return typeof value === "number" && Number.isFinite(value)
    ? value
    : undefined;
}
