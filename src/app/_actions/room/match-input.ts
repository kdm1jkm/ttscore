import type {
  ChangeMatchDraftScoreInput as ServerChangeMatchDraftScoreInput,
  MatchSetServerInput as ServerMatchSetServerInput,
  SaveMatchDraftInput as ServerSaveMatchDraftInput,
  SelectMatchSetWinnerInput as ServerSelectMatchSetWinnerInput,
} from "../../../domain/room/match-results.ts";
import { roomMessages } from "../../../domain/room/messages.ts";
import {
  finiteNumberOrUndefined,
  integerOrZero,
} from "../../../lib/numbers.ts";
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

  const delta = finiteNumberOrUndefined(input.delta);
  const clientMutationId = clientMutationIdFromInput(input.clientMutationId);
  const observedScore = finiteNumberOrUndefined(input.observedScore);
  const score =
    input.score === null ? null : finiteNumberOrUndefined(input.score);
  const intent = scoreChangeIntent(input.intent, { delta, score });
  if (intent === "step") {
    if (typeof delta !== "number") {
      throw new Error("점수 변경 요청이 올바르지 않습니다.");
    }
    if (typeof observedScore !== "number" || typeof score !== "number") {
      throw new Error("점수 변경 요청이 올바르지 않습니다.");
    }
    if (Math.trunc(observedScore) + Math.trunc(delta) !== Math.trunc(score)) {
      throw new Error("점수 변경 요청이 현재 입력값과 일치하지 않습니다.");
    }
  }

  return {
    ...(clientMutationId ? { clientMutationId } : {}),
    ...base,
    delta,
    intent,
    observedScore,
    player: playerFromInput(input.player),
    score,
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

function clientMutationIdFromInput(value: unknown) {
  if (value === undefined || value === null || value === "") {
    return undefined;
  }
  const clientMutationId = String(value);
  if (!isUuidV7String(clientMutationId)) {
    throw new Error("점수 변경 요청이 올바르지 않습니다.");
  }
  return clientMutationId;
}

function scoreChangeIntent(
  value: unknown,
  input: { delta: number | undefined; score: number | null | undefined },
): ServerChangeMatchDraftScoreInput["intent"] {
  if (value === "step" || value === "set" || value === "clear") {
    return value;
  }
  if (input.score === null) return "clear";
  if (typeof input.delta === "number") return "step";
  if (typeof input.score === "number") return "set";
  return undefined;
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
