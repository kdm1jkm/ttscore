import { finiteNumberOrUndefined, integerOrZero } from "../../lib/numbers.ts";
import { isUuidV7String } from "../../server/ids.ts";
import { roomMessages } from "../../server/room-messages.ts";
import type {
  ChangeMatchDraftScoreInput as ServerChangeMatchDraftScoreInput,
  SaveMatchDraftInput as ServerSaveMatchDraftInput,
} from "../../server/rooms.ts";
import { roomActionMessages } from "./room-action-messages.ts";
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

export function playerFromInput(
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
    throw new Error(roomActionMessages.roomNotFound);
  }

  if (!isUuidV7String(matchId)) {
    throw new Error(roomMessages.matchNotFound);
  }

  return { matchId, roomCode };
}
