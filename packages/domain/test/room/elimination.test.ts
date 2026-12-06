import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { DomainError } from "../../src/errors.ts";
import { scoringRuleForFormat } from "../../src/match/rules.ts";
import {
  executeRoomCommand,
  type RoomCommand,
} from "../../src/room/commands.ts";
import type { RoomDocument } from "../../src/room/document.ts";
import {
  advanceRoomElimination,
  dependentNextMatch,
  eliminationMatchKey,
} from "../../src/room/elimination.ts";
import { createContext, run, scheduledRoom, set } from "./fixtures.ts";

const ft1 = scoringRuleForFormat("FT1");

function bracketRoom(memberCount = 4) {
  return scheduledRoom({
    memberCount,
    scheduleKind: "single_elimination",
    room: { matchFormat: "FT1" },
  }).document;
}

function commit(
  document: RoomDocument,
  index: number,
  a: number,
  b: number,
): RoomCommand {
  return {
    type: "set.commit",
    matchId: document.matches[index].id,
    sets: [set(a, b)],
    activeSetIndex: 0,
  };
}

function flip(document: RoomDocument, index: number): RoomCommand {
  return {
    type: "match.sets.correct",
    matchId: document.matches[index].id,
    opId: "0190f000-0000-7000-8000-000000009999",
    changes: [
      { setIndex: 0, player: "A", delta: -8 },
      { setIndex: 0, player: "B", delta: 8 },
    ],
  };
}

describe("domain / room / elimination", () => {
  test("completed semifinals materialize the final with continuing sequence", () => {
    let document = bracketRoom();
    assert.equal(document.matches.length, 2);
    document = run(document, commit(document, 0, 11, 3)).doc;
    assert.equal(document.matches.length, 2);
    const advanced = run(document, commit(document, 1, 4, 11));
    assert.equal(advanced.changes[0].kind, "bracket.advanced");
    const final = advanced.doc.matches[2];
    assert.equal(final.sequenceIndex, 3);
    assert.equal(final.roundIndex, 2);
    assert.equal(eliminationMatchKey(advanced.doc, final.id), "2:1");
    assert.equal(final.playerA.memberId, document.matches[0].playerA.memberId);
    assert.equal(final.playerB.memberId, document.matches[1].playerB.memberId);
    assert.equal(advanced.doc.room.phase, "league");
  });

  test("deciding the final completes the room", () => {
    let document = bracketRoom();
    document = run(document, commit(document, 0, 11, 3)).doc;
    document = run(document, commit(document, 1, 11, 3)).doc;
    const result = run(document, commit(document, 2, 11, 9));
    assert.equal(result.doc.room.phase, "completed");
    assert.deepEqual(result.phaseEdge, { from: "league", to: "completed" });
  });

  test("byes advance automatically", () => {
    const document = bracketRoom(3);
    assert.equal(document.matches.length, 1);
    const result = run(document, commit(document, 0, 11, 2));
    assert.equal(result.doc.matches.length, 2);
    assert.equal(result.doc.matches[1].roundIndex, 2);
  });

  test("flipping a winner is rejected once the dependent next-round match exists", () => {
    let document = bracketRoom();
    document = run(document, commit(document, 0, 11, 3)).doc;
    document = run(document, commit(document, 1, 11, 3)).doc;
    assert.ok(dependentNextMatch(document, document.matches[0].id));
    assert.throws(
      () => executeRoomCommand(document, flip(document, 0), createContext()),
      (error: unknown) =>
        error instanceof DomainError && error.code === "invalid_correction",
    );
    const sameWinner = run(document, {
      type: "match.sets.correct",
      matchId: document.matches[0].id,
      opId: "0190f000-0000-7000-8000-000000009998",
      changes: [{ setIndex: 0, player: "B", delta: 2 }],
    });
    assert.equal(sameWinner.doc.matches[0].status, "corrected");
  });

  test("flipping a winner before the next match exists re-seeds the bracket", () => {
    let document = bracketRoom();
    document = run(document, commit(document, 0, 11, 3)).doc;
    assert.equal(dependentNextMatch(document, document.matches[0].id), null);
    document = run(document, flip(document, 0)).doc;
    document = run(document, commit(document, 1, 11, 3)).doc;
    assert.equal(
      document.matches[2].playerA.memberId,
      document.matches[0].playerB.memberId,
    );
  });

  test("advanceRoomElimination ignores round robin rooms and unfinished matches", () => {
    const { document } = scheduledRoom();
    assert.equal(
      advanceRoomElimination(document, document.matches[0], ft1),
      null,
    );
    const bracket = bracketRoom();
    assert.equal(
      advanceRoomElimination(bracket, bracket.matches[0], ft1),
      null,
    );
  });
});
