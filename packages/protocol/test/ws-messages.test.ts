import assert from "node:assert/strict";
import { describe, test } from "node:test";
import {
  createLiveMatch,
  liveMatchState,
} from "@ttscore/domain/room/live-score";
import {
  projectRoomSnapshot,
  projectRoomState,
} from "@ttscore/domain/room/projection";
import {
  channelClientMessageSchema,
  roomClientMessageSchema,
  roomCommandInputSchema,
  roomCommandSchema,
} from "../src/ws/client.ts";
import { roomSnapshotSchema, roomStateSchema } from "../src/ws/room-state.ts";
import {
  channelServerMessageSchema,
  roomDeltaSchema,
  roomServerMessageSchema,
} from "../src/ws/server.ts";
import { accessCode, apply, context, setupRoom, uuid } from "./fixtures.ts";

function scheduledState() {
  const ctx = context();
  let document = setupRoom();
  document = apply(
    document,
    { type: "member.add", displayName: "가" },
    ctx,
  ).doc;
  document = apply(
    document,
    { type: "member.add", displayName: "나" },
    ctx,
  ).doc;
  document = apply(document, { type: "schedule.generate" }, ctx).doc;
  const match = document.matches[0];
  const live = createLiveMatch({
    matchId: match.id,
    cells: [{ setIndex: 0, aRaw: -2, bRaw: 4, initialServer: "A" }],
  });
  return { document, live, match };
}

describe("protocol / ws / room state", () => {
  test("domain projections satisfy the room state and snapshot schemas", () => {
    const { document, live, match } = scheduledState();
    const state = projectRoomState({
      roomId: uuid(1),
      revision: 3,
      document,
      live: { [match.id]: liveMatchState(live) },
    });
    assert.deepEqual(roomStateSchema.parse(state), state);
    const snapshot = projectRoomSnapshot({
      roomId: uuid(1),
      revision: 3,
      document,
      access: "edit",
      code: accessCode,
      origin: "https://ttscore.test",
      shareUrls: {
        edit: "https://ttscore.test/r/a",
        view: "https://ttscore.test/r/b",
      },
    });
    assert.deepEqual(roomSnapshotSchema.parse(snapshot), snapshot);
    assert.equal(roomStateSchema.safeParse(snapshot).success, false);
  });
});

describe("protocol / ws / client messages", () => {
  test("room client messages parse and reject malformed input", () => {
    const valid = [
      {
        t: "hello",
        v: 1,
        code: accessCode,
        clientId: uuid(2),
        resume: { epoch: "e1", seq: 4 },
      },
      { t: "resync", fromSeq: 5 },
      {
        t: "point",
        opId: uuid(3),
        matchId: uuid(4),
        changes: [{ setIndex: 0, player: "A", delta: 1 }],
      },
      {
        t: "server",
        opId: uuid(3),
        matchId: uuid(4),
        setIndex: 1,
        action: "swap",
      },
      { t: "cmd", cmdId: uuid(5), cmd: { type: "room.complete" } },
      { t: "presence", view: "match", matchId: uuid(4) },
      { t: "ping", ts: 1 },
    ];
    for (const message of valid) {
      assert.deepEqual(roomClientMessageSchema.parse(message), message);
    }
    const invalid = [
      { t: "hello", v: 2, code: accessCode, clientId: uuid(2) },
      { t: "hello", v: 1, code: "short", clientId: uuid(2) },
      { t: "point", opId: uuid(3), matchId: uuid(4), changes: [] },
      {
        t: "point",
        opId: uuid(3),
        matchId: uuid(4),
        changes: [{ setIndex: 0, player: "A", delta: 0 }],
      },
      {
        t: "point",
        opId: uuid(3),
        matchId: uuid(4),
        changes: [
          { setIndex: 0, player: "A", delta: 1 },
          { setIndex: 0, player: "A", delta: 2 },
        ],
      },
      { t: "ping", ts: 1, extra: true },
      {
        t: "cmd",
        cmdId: uuid(5),
        cmd: {
          type: "set.commit",
          matchId: uuid(4),
          sets: [{ playerAScore: 11, playerBScore: 1 }],
          activeSetIndex: 0,
        },
      },
    ];
    for (const message of invalid) {
      assert.equal(roomClientMessageSchema.safeParse(message).success, false);
    }
  });

  test("set.commit is internal-only while every input command is accepted", () => {
    const setCommit = {
      type: "set.commit",
      matchId: uuid(4),
      sets: [{ playerAScore: 11, playerBScore: 1 }],
      activeSetIndex: 0,
    };
    assert.equal(roomCommandInputSchema.safeParse(setCommit).success, false);
    assert.equal(roomCommandSchema.safeParse(setCommit).success, true);
    for (const command of [
      {
        type: "member.add",
        displayName: "가",
        skillLevel: 3,
        affiliation: "클럽",
      },
      { type: "member.remove", memberId: uuid(1) },
      { type: "member.move", memberId: uuid(1), direction: "down" },
      { type: "members.shuffle" },
      { type: "member.skill", memberId: uuid(1), skillLevel: 10 },
      { type: "room.match-format", matchFormat: "FT3" },
      { type: "room.handicap", handicap: { enabled: false } },
      { type: "room.score-mode", scoreMode: "winner_only" },
      { type: "schedule.generate", scheduleVariant: 1, shuffle: true },
      { type: "room.complete" },
      {
        type: "match.sets.correct",
        matchId: uuid(4),
        opId: uuid(6),
        changes: [{ setIndex: 0, player: "B", delta: -1 }],
        initialServers: [{ setIndex: 0, initialServer: "B" }],
      },
      { type: "match.winner", matchId: uuid(4), setIndex: 0, winner: "A" },
      {
        type: "match.winner-sets",
        matchId: uuid(4),
        activeSetIndex: 0,
        sets: [{ winner: "B" }, {}],
      },
    ]) {
      assert.deepEqual(roomCommandInputSchema.parse(command), command);
    }
  });

  test("channel client messages accept only hello and ping", () => {
    assert.equal(
      channelClientMessageSchema.safeParse({
        t: "hello",
        v: 1,
        code: accessCode,
      }).success,
      true,
    );
    assert.equal(
      channelClientMessageSchema.safeParse({ t: "ping", ts: 0 }).success,
      true,
    );
    assert.equal(
      channelClientMessageSchema.safeParse({ t: "cmd" }).success,
      false,
    );
  });
});

describe("protocol / ws / server messages", () => {
  test("room server frames parse", () => {
    const { document, live, match } = scheduledState();
    const state = projectRoomState({
      roomId: uuid(1),
      revision: 1,
      document,
      live: [live],
    });
    const frames = [
      {
        t: "welcome",
        connId: "c1",
        access: "view",
        epoch: "e1",
        serverTime: 1,
      },
      {
        t: "key",
        epoch: "e1",
        seq: 0,
        revision: 1,
        state,
        presence: [
          {
            connId: "c1",
            clientId: uuid(2),
            access: "edit",
            view: "status",
            since: 1,
          },
        ],
      },
      {
        t: "d",
        epoch: "e1",
        seq: 1,
        d: {
          k: "live",
          matchId: match.id,
          activeSetIndex: 0,
          committedSetCount: 0,
          cells: [{ i: 0, a: -1, b: 3, s: "A" }],
          status: "in_progress",
          opId: uuid(3),
          by: uuid(2),
        },
      },
      {
        t: "d",
        epoch: "e1",
        seq: 2,
        d: {
          k: "durable",
          revision: 2,
          changes: [{ kind: "room.completed", phase: "completed" }],
          cmdId: uuid(5),
        },
      },
      { t: "ack", ref: uuid(3), seq: 1 },
      { t: "ack", ref: uuid(5), revision: 2, noop: true },
      {
        t: "nack",
        ref: uuid(5),
        code: "room_closed",
        message: "종료",
        retryable: false,
      },
      { t: "presence", left: ["c1"] },
      { t: "notice", code: "durable-delayed" },
      { t: "pong", ts: 1, serverTime: 2 },
    ];
    for (const frame of frames) {
      assert.deepEqual(roomServerMessageSchema.parse(frame), frame);
    }
    assert.equal(
      roomDeltaSchema.safeParse({ k: "durable", revision: 2, changes: [] })
        .success,
      false,
    );
    assert.equal(
      roomServerMessageSchema.safeParse({
        t: "nack",
        ref: "x",
        code: "unknown",
        message: "",
        retryable: true,
      }).success,
      false,
    );
  });

  test("channel server frames carry invalidations", () => {
    const frame = {
      t: "inv",
      resource: { kind: "competition", id: uuid(9) },
      revision: 4,
      mutation: "competition.room-updated",
    };
    assert.deepEqual(channelServerMessageSchema.parse(frame), frame);
    assert.equal(
      channelServerMessageSchema.safeParse({
        ...frame,
        mutation: "room.updated",
      }).success,
      false,
    );
  });
});
