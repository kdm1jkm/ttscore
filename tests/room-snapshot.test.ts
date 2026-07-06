import assert from "node:assert/strict";
import test from "node:test";
import {
  roomShareUrl,
  snapshotMembers,
  snapshotRoomDetails,
} from "../src/server/room-snapshot.ts";
import { scoringRuleForFormat } from "../src/server/tournament.ts";

test("room share URL trims trailing origin slashes", () => {
  assert.equal(
    roomShareUrl("https://example.com///", "abc"),
    "https://example.com/r/abc",
  );
});

test("snapshot members map database names to public display names", () => {
  assert.deepEqual(
    snapshotMembers([{ display_name: "Alpha", id: "member-a" }]),
    [{ displayName: "Alpha", id: "member-a" }],
  );
});

test("snapshot room details map persisted room state to public state", () => {
  const scoringRule = scoringRuleForFormat("FT3");

  assert.deepEqual(
    snapshotRoomDetails({
      origin: "https://example.com/",
      room: {
        code: "room-code",
        id: new Uint8Array(),
        match_format: "FT3",
        name: "Club Night",
        phase: "completed",
        scoring_rule_json: JSON.stringify(scoringRule),
      },
      scoringRule,
    }),
    {
      code: "room-code",
      isCompleted: true,
      matchFormat: "FT3",
      name: "Club Night",
      phase: "completed",
      scoringRule,
      shareUrl: "https://example.com/r/room-code",
      status: "completed",
    },
  );
});
