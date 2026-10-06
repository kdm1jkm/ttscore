import { z } from "zod";
import type {
  ChangeMatchDraftScoreInput as ServerChangeMatchDraftScoreInput,
  MatchSetServerInput as ServerMatchSetServerInput,
  SaveMatchDraftInput as ServerSaveMatchDraftInput,
  SelectMatchSetWinnerInput as ServerSelectMatchSetWinnerInput,
} from "../../../domain/room/match-results.ts";
import { roomMessages } from "../../../domain/room/messages.ts";
import { scoreOperationSchema } from "../../../domain/room/score-crdt-schema.ts";
import { integerOrZero } from "../../../lib/numbers.ts";
import { isUuidV7String } from "../../../server/ids.ts";
import { isRoomCode } from "./form.ts";
import { roomActionMessages } from "./messages.ts";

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

export function readSaveMatchDraftInput(
  input: SaveMatchDraftInput,
): SaveMatchDraftInput {
  const base = readMatchWriteTarget(input);
  if ("operation" in input) {
    const operation = scoreOperationSchema.parse(input.operation);
    if (operation.matchId !== base.matchId)
      throw new Error(roomMessages.matchNotFound);
    const initialServers = z
      .array(
        z
          .object({
            setIndex: z.number().int().min(0).max(6),
            initialServer: z.enum(["A", "B"]),
          })
          .strict(),
      )
      .max(7)
      .optional()
      .parse(input.initialServers);
    if (
      initialServers &&
      new Set(initialServers.map((entry) => entry.setIndex)).size !==
        initialServers.length
    )
      throw new Error("서브 변경 요청이 올바르지 않습니다.");
    return {
      ...base,
      operation,
      ...(initialServers ? { initialServers } : {}),
    };
  }
  return {
    ...base,
    activeSetIndex: integerOrZero(input.activeSetIndex),
    sets: Array.isArray(input.sets) ? input.sets : [],
  };
}

export function readChangeMatchDraftScoreInput(
  input: ChangeMatchDraftScoreInput,
): ChangeMatchDraftScoreInput {
  const base = readMatchWriteTarget(input);
  const { roomCode: _roomCode, ...operation } = input;
  return { ...scoreOperationSchema.parse(operation), ...base };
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
