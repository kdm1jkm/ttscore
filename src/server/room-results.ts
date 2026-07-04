import { getDb } from "./db.ts";
import { assertRoomIsOpen } from "./room-db-helpers.ts";
import { getMatch } from "./room-match-queries.ts";
import { isFinalMatchStatus, parseScoringRule } from "./room-model.ts";
import { deleteMatchDraft, replaceConfirmedSets } from "./room-result-sets.ts";
import type { RoomRow } from "./room-types.ts";
import { type SetScore, validateResult } from "./tournament.ts";

export async function submitResult(
  room: RoomRow,
  input: {
    matchId: string;
    sets: SetScore[];
  },
) {
  assertRoomIsOpen(room);

  const match = getMatch(room, input.matchId);

  if (!match) {
    throw new Error("경기를 찾을 수 없습니다.");
  }

  if (isFinalMatchStatus(match.status)) {
    throw new Error("이미 완료된 경기입니다.");
  }

  const validation = validateResult(
    room.match_format,
    input.sets,
    parseScoringRule(room),
  );

  if (!validation.ok) {
    throw new Error(validation.message);
  }

  saveFinalResult(match.id, input.sets, "completed");
}

export async function correctResult(
  room: RoomRow,
  input: { matchId: string; sets: SetScore[] },
) {
  assertRoomIsOpen(room);

  const match = getMatch(room, input.matchId);

  if (!match) {
    throw new Error("경기를 찾을 수 없습니다.");
  }

  const validation = validateResult(
    room.match_format,
    input.sets,
    parseScoringRule(room),
  );

  if (!validation.ok) {
    throw new Error(validation.message);
  }

  saveFinalResult(match.id, input.sets, "corrected");
}

function saveFinalResult(
  matchId: string,
  sets: SetScore[],
  status: "completed" | "corrected",
) {
  getDb().exec("BEGIN");
  try {
    replaceConfirmedSets(matchId, sets);
    deleteMatchDraft(matchId);
    getDb()
      .prepare(
        `UPDATE matches
         SET status = ?
         WHERE id = ?`,
      )
      .run(status, matchId);
    getDb().exec("COMMIT");
  } catch (error) {
    getDb().exec("ROLLBACK");
    throw error;
  }
}
