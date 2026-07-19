import { roomMessages } from "../../domain/room-messages.ts";
import { finiteNumberOrUndefined, integerOrZero } from "../../lib/numbers.ts";
import { isUuidV7String } from "../../server/ids.ts";
import type {
  ChangeMatchDraftScoreInput as ServerChangeMatchDraftScoreInput,
  MatchSetServerInput as ServerMatchSetServerInput,
  SaveMatchDraftInput as ServerSaveMatchDraftInput,
  SelectMatchSetWinnerInput as ServerSelectMatchSetWinnerInput,
} from "../../server/rooms.ts";
import { roomActionMessages } from "./room-action-messages.ts";
import { isRoomCode } from "./room-form.ts";

export type SaveMatchDraftInput = ServerSaveMatchDraftInput & {
  roomCode: string;
};

export type ChangeMatchDraftScoreInput = ServerChangeMatchDraftScoreInput & {
  roomCode: string;
};

export type SelectMatchSetWinnerInput = ServerSelectMatchSetWinnerInput & {
  roomCode: string;
};

export type MatchSetServerInput = ServerMatchSetServerInput & {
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
    score: input.score === null ? null : finiteNumberOrUndefined(input.score),
    setIndex: integerOrZero(input.setIndex),
  };
}

export function readSelectMatchSetWinnerInput(
  input: SelectMatchSetWinnerInput,
) {
  const base = readMatchWriteTarget(input);
  if (input.winner !== "A" && input.winner !== "B") {
    throw new Error(roomMessages.matchNotFound);
  }

  return {
    ...base,
    setIndex: Math.max(0, Math.min(6, integerOrZero(input.setIndex))),
    winner: input.winner,
  };
}

export function readMatchSetServerInput(input: MatchSetServerInput) {
  const base = readMatchWriteTarget(input);

  return {
    ...base,
    setIndex: Math.max(0, Math.min(6, integerOrZero(input.setIndex))),
  };
}

function playerFromInput(
  value: unknown,
): ServerChangeMatchDraftScoreInput["player"] {
  return value === "B" ? "B" : "A";
}

function readMatchWriteTarget(input: { matchId: string; roomCode: string }) {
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
