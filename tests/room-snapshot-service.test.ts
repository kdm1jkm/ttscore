import assert from "node:assert/strict";
import test from "node:test";
import { projectRoomSnapshot } from "../src/server/room-snapshot-projector.ts";
import { createRoomSnapshotService } from "../src/server/room-snapshot-service.ts";
import type { RoomRow } from "../src/server/room-types.ts";
import { scoringRuleForFormat } from "../src/server/tournament.ts";

const room = {
  code: "room-code",
  detailed_score_enabled: 1,
  handicap_enabled: 1,
  handicap_formula: "2+1",
  id: new Uint8Array(16),
  match_format: "FT1",
  max_handicap: 4,
  name: "League",
  phase: "league",
  scoring_rule_json: JSON.stringify(scoringRuleForFormat("FT1")),
} satisfies RoomRow;

test("snapshot service depends only on its read source", async () => {
  const calls: string[] = [];
  const load = createRoomSnapshotService({
    findRoomByCode: (code) => {
      calls.push(`room:${code}`);
      return room;
    },
    loadMatches: () => {
      calls.push("matches");
      return [];
    },
    loadMembers: () => {
      calls.push("members");
      return [];
    },
  });

  const snapshot = await load(room.code, "https://example.com/");

  assert.deepEqual(calls, [`room:${room.code}`, "matches", "members"]);
  assert.equal(snapshot?.room.shareUrl, `https://example.com/r/${room.code}`);
});

test("snapshot projection is pure and derives standings from displayed matches", () => {
  const input = {
    room,
    origin: "https://example.com",
    members: [
      { id: "a", display_name: "A", skill_level: 8 },
      { id: "b", display_name: "B", skill_level: 5 },
    ],
    matches: [
      {
        id: "match",
        round_index: 0,
        sequence_index: 0,
        player_a_member_id: "a",
        player_b_member_id: "b",
        player_a_name: "A",
        player_b_name: "B",
        status: "completed" as const,
        sets: [{ playerAScore: 11, playerBScore: 7 }],
        draft: null,
      },
    ],
  };

  const first = projectRoomSnapshot(input);
  const second = projectRoomSnapshot(input);

  assert.deepEqual(first, second);
  assert.equal(first.room.detailedScoreEnabled, true);
  assert.equal(first.room.handicapEnabled, true);
  assert.equal(first.standings[0]?.memberId, "a");
});
