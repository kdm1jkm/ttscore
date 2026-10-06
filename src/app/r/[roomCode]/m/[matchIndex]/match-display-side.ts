import {
  localScoreDelta,
  normalizeScoreOperation,
  projectScoreSets,
  type ScoreOperation,
} from "../../../../../domain/room/score-crdt.ts";
import type { DraftSetScore } from "../../../../../domain/room/scoring.ts";
import type { RoomSnapshot } from "../../../../../domain/room/types.ts";
export type LocalScoreOperationInput = ScoreOperation & { roomCode: string };

type MatchPlayerNames = {
  player_a_name: string;
  player_b_name: string;
};
type PlayerKey = "A" | "B";

export type DisplaySide = "left" | "right";

export type DisplaySideScoreChangeInput = {
  activeSetIndex: number;
  id: string;
  generation: string;
  currentSet: DraftSetScore;
  delta?: number;
  matchId: string;
  roomCode: string;
  score?: number | null;
  side: DisplaySide;
  swapped: boolean;
};

function playerForDisplaySide(swapped: boolean, side: DisplaySide): PlayerKey {
  if (swapped) {
    return side === "left" ? "B" : "A";
  }

  return side === "left" ? "A" : "B";
}

export function displayScore(
  set: DraftSetScore,
  swapped: boolean,
  side: DisplaySide,
) {
  return scoreForPlayer(set, playerForDisplaySide(swapped, side));
}

export function scoreControlDisplayValue(score: number | undefined) {
  return score ?? 0;
}

export function displayName(
  match: MatchPlayerNames,
  swapped: boolean,
  side: DisplaySide,
) {
  return nameForPlayer(match, playerForDisplaySide(swapped, side));
}

function scoreForPlayer(set: DraftSetScore, player: PlayerKey) {
  return player === "A" ? set.playerAScore : set.playerBScore;
}

function nameForPlayer(match: MatchPlayerNames, player: PlayerKey) {
  return player === "A" ? match.player_a_name : match.player_b_name;
}

export function displaySideScoreChangeInput({
  id,
  generation,
  activeSetIndex,
  currentSet,
  delta,
  matchId,
  roomCode,
  score,
  side,
  swapped,
}: DisplaySideScoreChangeInput) {
  const player = playerForDisplaySide(swapped, side);
  const operation = normalizeScoreOperation({
    id,
    matchId,
    generation,
    changes: [
      {
        setIndex: activeSetIndex,
        player,
        delta:
          typeof delta === "number"
            ? delta
            : localScoreDelta(
                scoreForPlayer(currentSet, player),
                score ?? null,
              ),
      },
    ],
  });
  return { ...operation, roomCode };
}

export function displaySideScoreChangeFromSnapshot(
  snapshot: RoomSnapshot,
  input: Omit<
    DisplaySideScoreChangeInput,
    "currentSet" | "generation" | "roomCode"
  >,
) {
  const match = snapshot.matches.find(
    (candidate) => candidate.id === input.matchId,
  );
  const generation = snapshot.scoreState.matches[input.matchId]?.generation;
  if (!match || !generation) return null;
  return displaySideScoreChangeInput({
    ...input,
    generation,
    roomCode: snapshot.room.code,
    currentSet:
      projectScoreSets(
        snapshot.scoreState,
        match.id,
        match.draft?.sets ?? match.sets,
      )[input.activeSetIndex] ?? {},
  });
}
