import { isUuidV7String } from "@/server/ids";
import type { DraftScoreChange } from "@/server/room-scoring";
import type { SetScore } from "@/server/tournament";
import { roomCodePattern } from "./room-form";

export type SaveMatchDraftInput = {
  roomCode: string;
  matchId: string;
  activeSetIndex: number;
  sets: SetScore[];
};

export type ChangeMatchDraftScoreInput = DraftScoreChange & {
  matchId: string;
  roomCode: string;
};

export function readSaveMatchDraftInput(input: SaveMatchDraftInput) {
  const base = readMatchWriteInput(input);

  return {
    ...base,
    activeSetIndex: Number.parseInt(String(input.activeSetIndex ?? 0), 10),
    sets: Array.isArray(input.sets) ? input.sets : [],
  };
}

export function readChangeMatchDraftScoreInput(
  input: ChangeMatchDraftScoreInput,
) {
  const base = readMatchWriteInput(input);

  return {
    ...base,
    delta: finiteNumberOrUndefined(input.delta),
    player: input.player === "B" ? ("B" as const) : ("A" as const),
    score: finiteNumberOrUndefined(input.score),
    setIndex: Number.parseInt(String(input.setIndex ?? 0), 10),
  };
}

function readMatchWriteInput(input: { matchId: string; roomCode: string }) {
  const roomCode = String(input.roomCode ?? "");
  const matchId = String(input.matchId ?? "");

  if (!roomCodePattern.test(roomCode)) {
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
