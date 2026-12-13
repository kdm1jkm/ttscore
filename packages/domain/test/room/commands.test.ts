import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { DomainError, type DomainErrorCode } from "../../src/errors.ts";
import { scoringRuleForFormat } from "../../src/match/rules.ts";
import { applyRoomChange } from "../../src/room/changes.ts";
import {
  executeRoomCommand,
  type RoomCommand,
  type RoomCommandContext,
} from "../../src/room/commands.ts";
import type { RoomDocument } from "../../src/room/document.ts";
import { defaultSkillLevel, minSkillLevel } from "../../src/room/handicap.ts";
import { committedSetsOf } from "../../src/room/live-score.ts";
import {
  createContext,
  run,
  scheduledRoom,
  set,
  setupRoom,
  uuid,
} from "./fixtures.ts";

function rejects(
  document: RoomDocument,
  command: RoomCommand,
  code: DomainErrorCode,
  context: RoomCommandContext = createContext(),
) {
  assert.throws(
    () => executeRoomCommand(document, command, context),
    (error: unknown) => error instanceof DomainError && error.code === code,
  );
}

function unchanged(document: RoomDocument, command: RoomCommand) {
  assert.equal(
    executeRoomCommand(document, command, createContext()).changed,
    false,
  );
}

function matchOf(document: RoomDocument, index = 0) {
  return document.matches[index];
}

function correct(
  document: RoomDocument,
  changes: Extract<RoomCommand, { type: "match.sets.correct" }>["changes"],
  matchIndex = 0,
): RoomCommand {
  return {
    type: "match.sets.correct",
    matchId: matchOf(document, matchIndex).id,
    opId: uuid(7000 + changes.length),
    changes,
  };
}

function commit(
  document: RoomDocument,
  sets: ReturnType<typeof set>[],
  matchIndex = 0,
): RoomCommand {
  return {
    type: "set.commit",
    matchId: matchOf(document, matchIndex).id,
    sets,
    activeSetIndex: sets.length,
  };
}

const ft2 = scoringRuleForFormat("FT2");

describe("domain / room / commands / participants", () => {
  test("member.add creates a normalized member and reports its id", () => {
    const context = createContext();
    const result = run(
      setupRoom(),
      {
        type: "member.add",
        displayName: "  홍길동 ",
        skillLevel: 42,
        affiliation: " 탁구부 ",
      },
      context,
    );
    assert.deepEqual(result.doc.members, [
      {
        id: context.ids[0],
        displayName: "홍길동",
        skillLevel: defaultSkillLevel,
        affiliation: "탁구부",
      },
    ]);
    assert.deepEqual(result.changes, [
      { kind: "member.added", member: result.doc.members[0] },
    ]);
  });

  test("member.add rejects blank names and enforces the 64 round-robin / 512 elimination caps", () => {
    rejects(
      setupRoom(),
      { type: "member.add", displayName: "  " },
      "validation",
    );
    const fullRoundRobin = setupRoom({
      memberCount: 64,
      scheduleKind: "round_robin",
    });
    rejects(
      fullRoundRobin,
      { type: "member.add", displayName: "추가" },
      "member_limit_reached",
    );
    const fullElimination = setupRoom({
      memberCount: 512,
      scheduleKind: "single_elimination",
    });
    rejects(
      fullElimination,
      { type: "member.add", displayName: "추가" },
      "member_limit_reached",
    );
  });

  test("member remove, move, shuffle and skill updates edit setup members", () => {
    const document = setupRoom({ memberCount: 3 });
    const removed = run(document, {
      type: "member.remove",
      memberId: uuid(2),
    }).doc;
    assert.deepEqual(
      removed.members.map((member) => member.id),
      [uuid(1), uuid(3)],
    );

    const moved = run(document, {
      type: "member.move",
      memberId: uuid(3),
      direction: "up",
    }).doc;
    assert.deepEqual(
      moved.members.map((member) => member.id),
      [uuid(1), uuid(3), uuid(2)],
    );
    unchanged(document, {
      type: "member.move",
      memberId: uuid(1),
      direction: "up",
    });

    const shuffled = run(
      document,
      { type: "members.shuffle" },
      createContext({ randomValues: [0, 0] }),
    ).doc;
    assert.deepEqual(
      shuffled.members.map((member) => member.id),
      [uuid(2), uuid(3), uuid(1)],
    );
    unchanged(setupRoom({ memberCount: 1 }), { type: "members.shuffle" });

    const skill = run(document, {
      type: "member.skill",
      memberId: uuid(1),
      skillLevel: -99,
    });
    assert.equal(skill.doc.members[0].skillLevel, minSkillLevel);
    unchanged(document, {
      type: "member.skill",
      memberId: uuid(1),
      skillLevel: defaultSkillLevel,
    });
    rejects(
      document,
      { type: "member.remove", memberId: uuid(99) },
      "member_not_found",
    );
  });

  test("participant setup closes after scheduling and the room closes after completion", () => {
    const { document } = scheduledRoom();
    rejects(
      document,
      { type: "member.add", displayName: "늦은 참가자" },
      "participant_setup_closed",
    );
    rejects(
      document,
      { type: "member.remove", memberId: uuid(1) },
      "participant_setup_closed",
    );
    const completed = run(document, { type: "room.complete" });
    assert.deepEqual(completed.phaseEdge, { from: "league", to: "completed" });
    rejects(completed.doc, { type: "room.complete" }, "room_closed");
    rejects(
      completed.doc,
      { type: "member.add", displayName: "참가자" },
      "room_closed",
    );
  });
});

describe("domain / room / commands / settings", () => {
  test("settings change before scheduling and become silent no-ops afterwards", () => {
    const document = setupRoom({ memberCount: 2 });
    const format = run(document, {
      type: "room.match-format",
      matchFormat: "FT3",
    });
    assert.deepEqual(format.changes, [
      {
        kind: "room.match-format-updated",
        matchFormat: "FT3",
        pointRule: { targetPoints: 11, winBy: 2 },
      },
    ]);
    const handicap = run(document, {
      type: "room.handicap",
      handicap: { enabled: true, formula: "2+1", maxHandicap: 99 },
    });
    assert.deepEqual(handicap.doc.room.handicap, {
      enabled: true,
      formula: "2+1",
      maxHandicap: 10,
    });
    const scoreMode = run(document, {
      type: "room.score-mode",
      scoreMode: "winner_only",
    });
    assert.equal(scoreMode.doc.room.scoreMode, "winner_only");
    unchanged(document, { type: "room.score-mode", scoreMode: "detailed" });

    const { document: scheduled } = scheduledRoom();
    unchanged(scheduled, { type: "room.match-format", matchFormat: "FT4" });
    unchanged(scheduled, {
      type: "room.handicap",
      handicap: { enabled: true, formula: "1+1", maxHandicap: 3 },
    });
    unchanged(scheduled, { type: "room.score-mode", scoreMode: "winner_only" });
  });
});

describe("domain / room / commands / schedule", () => {
  test("round robin scheduling starts the league once", () => {
    const context = createContext();
    const result = run(
      setupRoom({ memberCount: 3 }),
      { type: "schedule.generate" },
      context,
    );
    assert.equal(result.doc.matches.length, 3);
    assert.equal(result.doc.room.phase, "league");
    assert.deepEqual(result.phaseEdge, { from: "setup", to: "league" });
    assert.equal(result.doc.bracket, undefined);
    rejects(result.doc, { type: "schedule.generate" }, "duplicate_schedule");
    rejects(
      setupRoom({ memberCount: 1 }),
      { type: "schedule.generate" },
      "validation",
    );
  });

  test("round robin enforces the 64-member write cap while preserving read compatibility and allowing larger elimination brackets", () => {
    const legacyRoundRobin = setupRoom({
      memberCount: 65,
      scheduleKind: "round_robin",
    });
    assert.equal(legacyRoundRobin.members.length, 65);
    rejects(
      legacyRoundRobin,
      { type: "member.add", displayName: "추가" },
      "member_limit_reached",
    );
    rejects(legacyRoundRobin, { type: "schedule.generate" }, "validation");
    const knockout = run(
      setupRoom({ memberCount: 65, scheduleKind: "single_elimination" }),
      { type: "schedule.generate" },
    );
    assert.equal(knockout.doc.bracket?.slotCount, 128);
    assert.equal(knockout.doc.room.phase, "league");
  });

  test("room.complete rejects setup rooms with no matches as a validation error", () => {
    rejects(
      setupRoom({ memberCount: 2 }),
      { type: "room.complete" },
      "validation",
    );
  });

  test("single elimination scheduling preallocates every bracket match id", () => {
    const result = run(
      setupRoom({ memberCount: 3, scheduleKind: "single_elimination" }),
      { type: "schedule.generate" },
    );
    assert.equal(result.doc.bracket?.slotCount, 4);
    assert.equal(result.doc.bracket?.matchIds.length, 3);
    assert.equal(result.doc.matches.length, 1);
    assert.equal(result.doc.matches[0].id, result.doc.bracket?.matchIds[0].id);
  });

  test("shuffled scheduling uses the injected random source", () => {
    const result = run(
      setupRoom({ memberCount: 2 }),
      { type: "schedule.generate", shuffle: true },
      createContext({ randomValues: [1] }),
    );
    assert.equal(result.doc.matches[0].playerA.memberId, uuid(2));
  });
});

describe("domain / room / commands / detailed scores", () => {
  test("set.commit stores committed sets and finalizes the match", () => {
    const { document } = scheduledRoom();
    const first = run(document, commit(document, [set(11, 5)]));
    const progressed = matchOf(first.doc);
    assert.equal(progressed.status, "in_progress");
    assert.deepEqual(committedSetsOf(progressed, ft2), [set(11, 5)]);
    unchanged(first.doc, commit(document, [set(11, 5)]));

    const second = run(first.doc, commit(document, [set(11, 5), set(11, 7)]));
    const final = matchOf(second.doc);
    assert.equal(final.status, "completed");
    assert.deepEqual("sets" in final ? final.sets : [], [
      set(11, 5),
      set(11, 7),
    ]);
    unchanged(second.doc, commit(document, [set(11, 5), set(11, 7)]));
  });

  test("set.commit rejects divergent prefixes, incomplete sets and winner-only rooms", () => {
    const { document } = scheduledRoom();
    const first = run(document, commit(document, [set(11, 5)])).doc;
    rejects(first, commit(document, [set(11, 6), set(11, 7)]), "conflict");
    rejects(document, commit(document, [set(10, 5)]), "validation");
    const { document: winnerOnly } = scheduledRoom({
      room: { scoreMode: "winner_only" },
    });
    rejects(winnerOnly, commit(winnerOnly, [set(11, 5)]), "validation");
  });

  test("correcting an earlier committed set keeps the match in progress", () => {
    const { document } = scheduledRoom();
    const progressed = run(document, commit(document, [set(11, 5)])).doc;
    const corrected = run(
      progressed,
      correct(progressed, [{ setIndex: 0, player: "B", delta: 2 }]),
    ).doc;
    assert.equal(matchOf(corrected).status, "in_progress");
    assert.deepEqual(committedSetsOf(matchOf(corrected), ft2), [set(11, 7)]);
  });

  test("D6: only the last committed set may return to live progress", () => {
    const { document } = scheduledRoom();
    const final = run(document, commit(document, [set(11, 5), set(11, 3)])).doc;

    const reverted = run(
      final,
      correct(final, [{ setIndex: 1, player: "A", delta: -3 }]),
    ).doc;
    const match = matchOf(reverted);
    assert.equal(match.status, "in_progress");
    assert.deepEqual(match.status === "in_progress" ? match.draft : null, {
      activeSetIndex: 1,
      sets: [set(11, 5), set(8, 3)],
      updatedAt: "2026-12-06T00:00:00.000Z",
    });
    assert.deepEqual(committedSetsOf(match, ft2), [set(11, 5)]);

    rejects(
      final,
      correct(final, [{ setIndex: 0, player: "A", delta: -5 }]),
      "invalid_correction",
    );
  });

  test("a correction that removes the winner reopens the match without dropping sets", () => {
    const { document } = scheduledRoom();
    const final = run(document, commit(document, [set(11, 5), set(11, 3)])).doc;
    const reopened = run(
      final,
      correct(final, [
        { setIndex: 1, player: "A", delta: -8 },
        { setIndex: 1, player: "B", delta: 8 },
      ]),
    ).doc;
    const match = matchOf(reopened);
    assert.equal(match.status, "in_progress");
    assert.deepEqual(committedSetsOf(match, ft2), [set(11, 5), set(3, 11)]);
  });

  test("a correction that orphans a later set is rejected", () => {
    const { document } = scheduledRoom();
    const final = run(
      document,
      commit(document, [set(11, 5), set(5, 11), set(11, 3)]),
    ).doc;
    rejects(
      final,
      correct(final, [
        { setIndex: 1, player: "A", delta: 6 },
        { setIndex: 1, player: "B", delta: -6 },
      ]),
      "invalid_correction",
    );
  });

  test("a final result correction marks the match as corrected", () => {
    const { document } = scheduledRoom();
    const final = run(
      document,
      commit(document, [set(11, 5), set(5, 11), set(11, 3)]),
    ).doc;
    const corrected = run(
      final,
      correct(final, [{ setIndex: 2, player: "B", delta: 1 }]),
    ).doc;
    const match = matchOf(corrected);
    assert.equal(match.status, "corrected");
    assert.deepEqual("sets" in match ? match.sets[2] : null, set(11, 4));
  });

  test("a server-only correction keeps scores and match status", () => {
    const { document } = scheduledRoom();
    const final = run(document, commit(document, [set(11, 5), set(11, 3)])).doc;
    const serverOnly = (doc: RoomDocument, setIndex: number): RoomCommand => ({
      type: "match.sets.correct",
      matchId: matchOf(doc).id,
      opId: uuid(7100 + setIndex),
      changes: [],
      initialServers: [{ setIndex, initialServer: "B" }],
    });

    const swapped = matchOf(run(final, serverOnly(final, 1)).doc);
    assert.equal(swapped.status, "completed");
    assert.deepEqual("sets" in swapped ? swapped.sets : null, [
      { ...set(11, 5), initialServer: "A" },
      { ...set(11, 3), initialServer: "B" },
    ]);

    const progressed = run(document, commit(document, [set(11, 5)])).doc;
    const live = matchOf(run(progressed, serverOnly(progressed, 0)).doc);
    assert.equal(live.status, "in_progress");
    assert.deepEqual(committedSetsOf(live, ft2), [
      { ...set(11, 5), initialServer: "B" },
    ]);

    rejects(progressed, serverOnly(progressed, 1), "validation");
    rejects(progressed, correct(progressed, []), "validation");
  });

  test("corrections must target committed sets and change something", () => {
    const { document } = scheduledRoom();
    const progressed = run(document, commit(document, [set(11, 0)])).doc;
    rejects(
      progressed,
      correct(progressed, [{ setIndex: 1, player: "A", delta: 1 }]),
      "validation",
    );
    rejects(
      document,
      correct(document, [{ setIndex: 0, player: "A", delta: 1 }]),
      "validation",
    );
    unchanged(
      progressed,
      correct(progressed, [{ setIndex: 0, player: "B", delta: -1 }]),
    );
  });

  test("score commands require an open room and an existing match", () => {
    const { document } = scheduledRoom();
    rejects(
      document,
      {
        type: "set.commit",
        matchId: uuid(4444),
        sets: [set(11, 1)],
        activeSetIndex: 1,
      },
      "match_not_found",
    );
    const closed = run(document, { type: "room.complete" }).doc;
    rejects(closed, commit(closed, [set(11, 1)]), "room_closed");
  });
});

describe("domain / room / commands / winner-only scores", () => {
  test("set winners accumulate into a final result", () => {
    const { document } = scheduledRoom({ room: { scoreMode: "winner_only" } });
    const matchId = matchOf(document).id;
    const first = run(document, {
      type: "match.winner",
      matchId,
      setIndex: 0,
      winner: "A",
    }).doc;
    const progressed = matchOf(first);
    assert.equal(progressed.status, "in_progress");
    assert.deepEqual(
      progressed.status === "in_progress" ? progressed.draft.sets : [],
      [{ winner: "A" }],
    );
    const second = run(first, {
      type: "match.winner",
      matchId,
      setIndex: 1,
      winner: "A",
    }).doc;
    assert.equal(matchOf(second).status, "completed");
  });

  test("winner-set drafts clear back to scheduled and reject detailed input", () => {
    const { document } = scheduledRoom({ room: { scoreMode: "winner_only" } });
    const matchId = matchOf(document).id;
    const drafted = run(document, {
      type: "match.winner-sets",
      matchId,
      activeSetIndex: 0,
      sets: [{ winner: "B" }],
    }).doc;
    const cleared = run(drafted, {
      type: "match.winner-sets",
      matchId,
      activeSetIndex: 0,
      sets: [{}],
    }).doc;
    assert.equal(matchOf(cleared).status, "scheduled");
    rejects(
      document,
      {
        type: "match.winner-sets",
        matchId,
        activeSetIndex: 0,
        sets: [{ playerAScore: 11, playerBScore: 2 }],
      },
      "validation",
    );
    const { document: detailed } = scheduledRoom();
    rejects(
      detailed,
      {
        type: "match.winner",
        matchId: matchOf(detailed).id,
        setIndex: 0,
        winner: "A",
      },
      "validation",
    );
  });
});

describe("domain / room / commands / reducer invariant", () => {
  test("changes.reduce(applyRoomChange, doc) equals the post-command document", () => {
    const context = createContext({ randomValues: [1, 0, 2, 1, 0] });
    let document = setupRoom({
      scheduleKind: "single_elimination",
      matchFormat: "FT1",
    });
    const steps: Array<(current: RoomDocument) => RoomCommand> = [
      () => ({ type: "member.add", displayName: "가" }),
      () => ({ type: "member.add", displayName: "나", skillLevel: 7 }),
      () => ({ type: "member.add", displayName: "다", affiliation: "클럽" }),
      () => ({ type: "member.add", displayName: "라" }),
      (current) => ({
        type: "member.move",
        memberId: current.members[2].id,
        direction: "up",
      }),
      () => ({ type: "members.shuffle" }),
      (current) => ({
        type: "member.skill",
        memberId: current.members[0].id,
        skillLevel: 3,
      }),
      () => ({
        type: "room.handicap",
        handicap: { enabled: true, formula: "1+1", maxHandicap: 4 },
      }),
      () => ({
        type: "room.match-format",
        matchFormat: "FT1",
        pointRule: { targetPoints: 7, winBy: 2 },
      }),
      () => ({ type: "schedule.generate" }),
      (current) => commit(current, [set(7, 3)], 0),
      (current) => commit(current, [set(2, 7)], 1),
      (current) =>
        correct(current, [{ setIndex: 0, player: "B", delta: 1 }], 0),
      (current) => commit(current, [set(7, 5)], 2),
    ];
    for (const step of steps) {
      const command = step(document);
      const result = executeRoomCommand(document, command, context);
      if (!result.changed) continue;
      assert.deepEqual(
        result.changes.reduce(applyRoomChange, document),
        result.doc,
        command.type,
      );
      document = result.doc;
    }
    assert.equal(document.room.phase, "completed");
    assert.equal(document.matches.length, 3);
  });
});
