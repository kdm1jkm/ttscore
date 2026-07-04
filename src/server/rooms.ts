import { getAll, getDb, getOne, nowIso } from "./db.ts";
import {
  assertRoomIsOpen,
  logRoomEvent,
  roomIdParam,
} from "./room-db-helpers.ts";
import { loadMatchSnapshots } from "./room-match-queries.ts";
import { displayRoomName, parseScoringRule } from "./room-model.ts";
import { standingInputsFromMatches } from "./room-standings.ts";
import type { MemberRow, RoomRow, RoomSnapshot } from "./room-types.ts";
import { calculateStandings } from "./tournament.ts";

export { createRoom } from "./room-create.ts";
export { saveMatchDraft } from "./room-match-drafts.ts";
export { addMember, deleteMember, moveMember } from "./room-members.ts";
export {
  confirmResult,
  correctResult,
  submitResult,
} from "./room-results.ts";
export { createKnockoutBracket, generateSchedule } from "./room-schedule.ts";
export { parseSetScores } from "./room-scoring.ts";
export { updateRoomSettings } from "./room-settings.ts";
export type {
  MatchDraftSnapshot,
  MatchRow,
  MemberRow,
  RoomRow,
  RoomSnapshot,
  SubmissionRow,
} from "./room-types.ts";

export function getRoomByCode(roomCode: string) {
  return getOne<RoomRow>("SELECT * FROM rooms WHERE code = ?", roomCode);
}

export async function completeRoom(room: RoomRow) {
  assertRoomIsOpen(room);

  getDb().exec("BEGIN");
  try {
    getDb()
      .prepare(
        `UPDATE rooms
         SET phase = 'completed', status = 'completed', is_completed = 1, updated_at = ?
         WHERE code = ?`,
      )
      .run(nowIso(), room.code);
    logRoomEvent(room, "room.completed", { roomCode: room.code });
    getDb().exec("COMMIT");
  } catch (error) {
    getDb().exec("ROLLBACK");
    throw error;
  }
}

export async function loadRoomSnapshot(roomCode: string, origin = "") {
  const room = getRoomByCode(roomCode);

  if (!room) {
    return null;
  }

  const scoringRule = parseScoringRule(room);
  const members = getAll<MemberRow>(
    "SELECT * FROM room_members WHERE room_id = ? ORDER BY sort_order ASC, created_at ASC, id ASC",
    roomIdParam(room),
  );
  const matches = loadMatchSnapshots(room);
  const memberIds = members.map((candidate) => candidate.id);
  const standings = calculateStandings(
    memberIds,
    standingInputsFromMatches(matches),
  );
  const groupLabels = [
    ...new Set(
      members
        .map((candidate) => candidate.group_label)
        .filter((label): label is string => Boolean(label)),
    ),
  ].sort((a, b) => a.localeCompare(b));
  const groups = groupLabels.map((label) => {
    const groupMembers = members.filter(
      (candidate) => candidate.group_label === label,
    );
    const groupMatches = matches.filter(
      (match) => match.stage === "group" && match.group_label === label,
    );

    return {
      label,
      members: groupMembers.map((candidate) => ({
        id: candidate.id,
        displayName: candidate.display_name,
      })),
      standings: calculateStandings(
        groupMembers.map((candidate) => candidate.id),
        standingInputsFromMatches(groupMatches),
      ),
    };
  });
  const bracketSeeds = getAll<{
    seed_index: number;
    member_id: string | null;
    display_name: string | null;
    source_label: string | null;
  }>(
    `SELECT bs.seed_index, bs.member_id, rm.display_name, bs.source_label
     FROM bracket_seeds bs
     LEFT JOIN room_members rm ON rm.id = bs.member_id
     WHERE bs.room_id = ?
     ORDER BY bs.seed_index ASC`,
    roomIdParam(room),
  );
  const snapshot = {
    room: {
      code: room.code,
      name: displayRoomName(room.name, room.created_at),
      shareUrl: `${origin.replace(/\/+$/, "")}/r/${room.code}`,
      maxPlayers: room.max_players,
      allowGuests: Boolean(room.allow_guests),
      autoApprove: Boolean(room.auto_approve),
      matchFormat: room.match_format,
      resultPolicy: room.result_policy,
      tournamentMode: room.tournament_mode,
      phase: room.phase,
      scoringRule,
      groupCount: room.group_count,
      knockoutQualifiersPerGroup: room.knockout_qualifiers_per_group,
      status: room.status,
      isCompleted: Boolean(room.is_completed),
    },
    members: members.map((candidate) => ({
      id: candidate.id,
      displayName: candidate.display_name,
      groupLabel: candidate.group_label,
      groupSeed: candidate.group_seed,
    })),
    matches,
    standings,
    groups,
    bracket: {
      seeds: bracketSeeds.map((seed) => ({
        seedIndex: seed.seed_index,
        memberId: seed.member_id,
        displayName: seed.display_name,
        sourceLabel: seed.source_label,
      })),
      matches: matches.filter((match) => match.stage === "knockout"),
    },
  } satisfies RoomSnapshot;

  return JSON.parse(JSON.stringify(snapshot)) as RoomSnapshot;
}
