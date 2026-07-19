import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { createPersistedMatchDraftSnapshot } from "../../../src/domain/room-match-draft-snapshot.ts";

describe("domain / match / room match draft snapshot", () => {
  test("persisted match draft snapshots parse JSON and clamp active set", () => {
    assert.deepEqual(
      createPersistedMatchDraftSnapshot({
        activeSetIndex: 9,
        matchId: "match",
        roomCode: "room",
        setsJson: '[{"playerAScore":1,"playerBScore":2}]',
        updatedAt: "2026-07-06T00:00:00.000Z",
      }),
      {
        activeSetIndex: 0,
        matchId: "match",
        roomCode: "room",
        sets: [{ playerAScore: 1, playerBScore: 2 }],
        updatedAt: Date.parse("2026-07-06T00:00:00.000Z"),
      },
    );

    assert.equal(
      createPersistedMatchDraftSnapshot({
        activeSetIndex: 0,
        matchId: "match",
        roomCode: "room",
        setsJson: "[]",
        updatedAt: "2026-07-06T00:00:00.000Z",
      }),
      null,
    );

    assert.deepEqual(
      createPersistedMatchDraftSnapshot({
        activeSetIndex: 0,
        matchId: "match",
        roomCode: "room",
        setsJson: '[{"playerAScore":0}]',
        updatedAt: "2026-07-06T00:00:00.000Z",
      }),
      {
        activeSetIndex: 0,
        matchId: "match",
        roomCode: "room",
        sets: [{ playerAScore: 0 }],
        updatedAt: Date.parse("2026-07-06T00:00:00.000Z"),
      },
    );
  });
});
