import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { apiErrorSchema, errorCodeSchema } from "../src/errors.ts";
import {
  competitionDslBodySchema,
  competitionMutationResponseSchema,
  competitionNodeSummarySchema,
  competitionPageModelSchema,
} from "../src/http/competitions.ts";
import {
  createEventCompetitionBodySchema,
  reorderEventCompetitionBodySchema,
  updateEventNameBodySchema,
} from "../src/http/events.ts";
import {
  accessResolveResponseSchema,
  internalInvalidateTargetSchema,
  internalLiveFlushBodySchema,
  internalNotifyBodySchema,
  internalRoomCommandBodySchema,
  internalRoomCommandResponseSchema,
  internalRoomStateResponseSchema,
} from "../src/http/internal.ts";
import {
  createRoomBodySchema,
  createRoomDraftSchema,
} from "../src/http/rooms.ts";
import { roomNameSchema, sanitizeRoomName } from "../src/primitives.ts";
import { accessCode, setupRoom, uuid } from "./fixtures.ts";

const draft = {
  name: "  수요 리그\u0007 ",
  matchFormat: "FT2",
  detailedScoreEnabled: true,
  handicap: { enabled: false },
  members: [
    { displayName: "가", skillLevel: 10 },
    { displayName: "나", skillLevel: 5 },
  ],
  scheduleVariant: 0,
  shuffleEnabled: false,
};

describe("protocol / primitives and errors", () => {
  test("room names are sanitized to 80 characters", () => {
    assert.equal(sanitizeRoomName("  수요\u0000 리그 "), "수요 리그");
    assert.equal(roomNameSchema.parse("가".repeat(150)).length, 80);
    assert.equal(roomNameSchema.safeParse("가".repeat(201)).success, false);
  });

  test("api errors carry stable codes and optional DSL issues", () => {
    const error = {
      error: {
        code: "dsl_invalid",
        message: "DSL 오류",
        issues: [{ code: "too_deep", message: "깊음", path: ["root", 0] }],
      },
    };
    assert.deepEqual(apiErrorSchema.parse(error), error);
    for (const code of [
      "invalid_correction",
      "member_limit_reached",
      "conflict",
    ]) {
      assert.equal(errorCodeSchema.safeParse(code).success, true);
    }
    assert.equal(
      apiErrorSchema.safeParse({ error: { code: "teapot", message: "" } })
        .success,
      false,
    );
  });
});

describe("protocol / http / rooms", () => {
  test("create room bodies are discriminated by kind", () => {
    assert.equal(
      createRoomBodySchema.safeParse({ kind: "blank", name: "방" }).success,
      true,
    );
    assert.equal(
      createRoomBodySchema.safeParse({ kind: "one-on-one" }).success,
      true,
    );
    assert.equal(
      createRoomBodySchema.safeParse({ kind: "setup", draft }).success,
      true,
    );
    assert.equal(
      createRoomBodySchema.safeParse({ kind: "other" }).success,
      false,
    );
  });

  test("setup drafts require two named members and an existing schedule variant", () => {
    assert.equal(createRoomDraftSchema.safeParse(draft).success, true);
    const oneMember = createRoomDraftSchema.safeParse({
      ...draft,
      members: [draft.members[0]],
    });
    assert.equal(oneMember.success, false);
    assert.equal(
      oneMember.error?.issues[0]?.message,
      "참가자가 2명 이상 필요합니다.",
    );
    assert.equal(
      createRoomDraftSchema.safeParse({
        ...draft,
        members: [{ displayName: " ", skillLevel: 1 }, draft.members[1]],
      }).success,
      false,
    );
    assert.equal(
      createRoomDraftSchema.safeParse({ ...draft, scheduleVariant: 64 })
        .success,
      false,
    );
    assert.equal(
      createRoomDraftSchema.safeParse({ ...draft, unknown: 1 }).success,
      false,
    );
  });

  test("setup drafts validate 64-member scheduleVariant bounds without generating schedules", () => {
    const members64 = Array.from({ length: 64 }, (_, index) => ({
      displayName: `선수 ${index + 1}`,
      skillLevel: 10,
    }));
    // 64명 → rotatingCount=63, phi(63)/2 = 18개 변형 (0..17)
    assert.equal(
      createRoomDraftSchema.safeParse({
        ...draft,
        members: members64,
        scheduleVariant: 17,
      }).success,
      true,
    );
    assert.equal(
      createRoomDraftSchema.safeParse({
        ...draft,
        members: members64,
        scheduleVariant: 18,
      }).success,
      false,
    );
  });
});

describe("protocol / http / events and competitions", () => {
  test("event bodies require revisions and valid names", () => {
    assert.equal(
      updateEventNameBodySchema.safeParse({
        expectedRevision: 1,
        name: " 행사 ",
      }).success,
      true,
    );
    assert.equal(
      updateEventNameBodySchema.safeParse({ expectedRevision: 0, name: "행사" })
        .success,
      false,
    );
    assert.equal(
      reorderEventCompetitionBodySchema.safeParse({
        expectedRevision: 2,
        competitionId: uuid(1),
        order: 512,
      }).success,
      false,
    );
    assert.equal(
      createEventCompetitionBodySchema.safeParse({ name: "" }).success,
      false,
    );
  });

  test("DSL bodies are limited to 64 KiB of UTF-8", () => {
    const ascii = "a".repeat(64 * 1024);
    assert.equal(
      competitionDslBodySchema.safeParse({
        expectedRevision: 1,
        dslText: ascii,
      }).success,
      true,
    );
    assert.equal(
      competitionDslBodySchema.safeParse({
        expectedRevision: 1,
        dslText: `${ascii}a`,
      }).success,
      false,
    );
    const multibyte = "가".repeat(Math.floor((64 * 1024) / 3) + 1);
    assert.equal(
      competitionDslBodySchema.safeParse({
        expectedRevision: 1,
        dslText: multibyte,
      }).success,
      false,
    );
  });

  test("competition page model nodes expose room codes", () => {
    const node = {
      nodeKey: "group-a",
      parentKey: "final",
      depth: 2,
      kind: "round_robin",
      slots: 4,
      status: "room_created",
      roomCode: accessCode,
      roomEditCode: null,
      roomPhase: "league",
    };
    assert.deepEqual(competitionNodeSummarySchema.parse(node), node);
    const model = {
      access: "edit",
      code: accessCode,
      realtimeKey: uuid(7),
      viewCode: accessCode,
      revision: 3,
      name: "대회",
      status: "running",
      dslText: "{}",
      entriesText: "가\n나",
      parentEvent: null,
      nodes: [
        node,
        {
          ...node,
          nodeKey: "final",
          parentKey: null,
          depth: 1,
          status: "pending",
          roomCode: null,
          roomPhase: null,
        },
      ],
    };
    assert.deepEqual(competitionPageModelSchema.parse(model), model);
    assert.equal(
      competitionMutationResponseSchema.safeParse({
        revision: 2,
        started: true,
      }).success,
      true,
    );
  });
});

describe("protocol / http / internal", () => {
  test("internal room payloads parse", () => {
    assert.equal(
      accessResolveResponseSchema.safeParse({
        kind: "room",
        resourceId: uuid(1),
        mode: "edit",
      }).success,
      true,
    );
    const live = {
      matchId: uuid(2),
      committedSetCount: 0,
      activeSetIndex: 0,
      cells: [{ setIndex: 0, aRaw: 3 }],
      appliedOpIds: [uuid(3)],
      appliedOpDigests: { [uuid(3)]: "digest" },
    };
    assert.equal(
      internalRoomStateResponseSchema.safeParse({
        doc: setupRoom(),
        revision: 1,
        live: [live],
        liveEpoch: null,
        liveVersion: 0,
      }).success,
      true,
    );
    const flush = {
      epoch: uuid(4),
      liveVersion: 3,
      matches: [
        {
          matchId: uuid(2),
          activeSetIndex: 0,
          cells: live.cells,
          recentOpIds: [uuid(3)],
        },
      ],
    };
    assert.equal(internalLiveFlushBodySchema.safeParse(flush).success, true);
    assert.equal(
      internalRoomCommandBodySchema.safeParse({
        commandId: uuid(5),
        expectedRevision: 1,
        command: {
          type: "set.commit",
          matchId: uuid(2),
          sets: [{ playerAScore: 11, playerBScore: 3 }],
          activeSetIndex: 0,
        },
        liveSnapshot: flush,
      }).success,
      true,
    );
    const target = {
      kind: "competition",
      id: uuid(6),
      mutation: "competition.room-updated",
    };
    assert.equal(
      internalInvalidateTargetSchema.safeParse(target).success,
      true,
    );
    assert.equal(
      internalRoomCommandResponseSchema.safeParse({
        revision: 2,
        changes: [{ kind: "room.completed", phase: "completed" }],
        invalidate: [target],
        replayed: false,
      }).success,
      true,
    );
    assert.equal(
      internalNotifyBodySchema.safeParse({
        resource: { kind: "event", id: uuid(7) },
        revision: 2,
        mutation: "event.name-updated",
        alsoTo: [{ kind: "competition", id: uuid(6) }],
      }).success,
      true,
    );
    assert.equal(
      internalRoomStateResponseSchema.safeParse({
        doc: { ...setupRoom(), scoreState: {} },
        revision: 1,
        live: [],
        liveEpoch: null,
        liveVersion: 0,
      }).success,
      false,
    );
  });
});
