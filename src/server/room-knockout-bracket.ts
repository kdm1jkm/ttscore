import { getAll, getDb, nowIso } from "./db.ts";
import {
  assertRoomIsOpen,
  insertBracketSeed,
  insertScheduledMatch,
  logRoomEvent,
  roomIdParam,
} from "./room-db-helpers.ts";
import { getMatches, getMatchSets } from "./room-match-queries.ts";
import { isFinalMatchStatus } from "./room-model.ts";
import { standingInputFromMatch } from "./room-standings.ts";
import type { MemberRow, RoomRow } from "./room-types.ts";
import {
  calculateStandings,
  generateKnockoutFirstRound,
  selectGroupQualifiers,
} from "./tournament.ts";

export async function createKnockoutBracket(room: RoomRow) {
  assertRoomIsOpen(room);

  if (room.tournament_mode !== "groups_knockout") {
    throw new Error("조별 리그 방에서만 본선을 생성할 수 있습니다.");
  }

  const members = getAll<MemberRow>(
    `SELECT * FROM room_members
     WHERE room_id = ? AND group_label IS NOT NULL
     ORDER BY group_label ASC, group_seed ASC, sort_order ASC, created_at ASC`,
    roomIdParam(room),
  );
  const matches = getMatches(room).filter((match) => match.stage === "group");

  if (members.length < 2) {
    throw new Error("본선 생성에는 조 배정된 참가자가 2명 이상 필요합니다.");
  }

  if (matches.some((match) => !isFinalMatchStatus(match.status))) {
    throw new Error("조별 리그 경기를 모두 완료한 뒤 본선을 생성해 주세요.");
  }

  const groupStandings = groupLabelsFromMembers(members).map((groupLabel) => {
    const groupMembers = members
      .filter((member) => member.group_label === groupLabel)
      .map((member) => member.id);
    const groupMatches = matches.filter(
      (match) => match.group_label === groupLabel,
    );

    return {
      groupLabel,
      standings: calculateStandings(
        groupMembers,
        groupMatches.map((match) =>
          standingInputFromMatch(match, getMatchSets(match.id)),
        ),
      ),
    };
  });
  const qualifiers = selectGroupQualifiers(
    groupStandings,
    room.knockout_qualifiers_per_group,
  );

  if (qualifiers.length < 2) {
    throw new Error("본선 진출자가 2명 이상 필요합니다.");
  }

  const bracket = generateKnockoutFirstRound(
    qualifiers.map((qualifier) => qualifier.memberId),
  );

  getDb().exec("BEGIN");
  try {
    getDb()
      .prepare("DELETE FROM matches WHERE room_id = ? AND stage = 'knockout'")
      .run(roomIdParam(room));
    getDb()
      .prepare("DELETE FROM bracket_seeds WHERE room_id = ?")
      .run(roomIdParam(room));

    for (const qualifier of qualifiers) {
      insertBracketSeed(room, {
        seedIndex: qualifier.seedIndex,
        memberId: qualifier.memberId,
        sourceLabel: `${qualifier.groupLabel}${qualifier.groupRank}`,
      });
    }

    for (const match of bracket.pairs) {
      insertScheduledMatch(room, {
        roundIndex: match.roundIndex,
        sequenceIndex: 10_000 + match.positionIndex,
        playerAId: match.playerAId,
        playerBId: match.playerBId,
        stage: "knockout",
        bracketRound: match.roundIndex,
        bracketPosition: match.positionIndex,
      });
    }

    getDb()
      .prepare(
        "UPDATE rooms SET phase = 'knockout', updated_at = ? WHERE code = ?",
      )
      .run(nowIso(), room.code);
    logRoomEvent(room, "knockout.created", {
      qualifiers,
      bracketSize: bracket.bracketSize,
      byes: bracket.byes,
    });
    getDb().exec("COMMIT");
  } catch (error) {
    getDb().exec("ROLLBACK");
    throw error;
  }
}

function groupLabelsFromMembers(members: MemberRow[]) {
  return [...new Set(members.map((member) => member.group_label))]
    .filter((label): label is string => Boolean(label))
    .sort((a, b) => a.localeCompare(b));
}
