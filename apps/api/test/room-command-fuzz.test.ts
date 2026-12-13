import assert from "node:assert/strict";
import { after, before, describe, test } from "node:test";
import {
  applyRoomChanges,
  type RoomChange,
} from "@ttscore/domain/room/changes";
import {
  parseRoomDocument,
  type RoomDocument,
  type RoomScheduleKind,
} from "@ttscore/domain/room/document";
import { skillLevels } from "@ttscore/domain/room/handicap";
import { apiErrorSchema } from "@ttscore/protocol/errors";
import {
  internalRoomCommandResponseSchema,
  internalRoomStateResponseSchema,
} from "@ttscore/protocol/http/internal";
import { createAccessCode, createUuidV7String } from "../src/ids.ts";
import { insertRoom } from "../src/rooms/repository.ts";
import {
  createTestContext,
  newCommandId,
  readJson,
  type TestContext,
} from "./helpers.ts";

type Rng = {
  int: (max: number) => number;
  pick: <T>(items: readonly T[]) => T;
};

function createRng(initialSeed: number): Rng {
  let state = initialSeed;
  const next = () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 0x100000000;
  };
  return {
    int: (max: number) => Math.floor(next() * max),
    pick: <T>(items: readonly T[]): T =>
      items[Math.floor(next() * items.length)],
  };
}

describe("API <-> Realtime room command equivalence, atomicity and revision monotonicity fuzzer", () => {
  let ctx: TestContext;

  before(() => {
    ctx = createTestContext();
  });

  after(() => {
    ctx.cleanup();
  });

  function seedSetupRoom(
    scheduleKind: RoomScheduleKind,
    memberCount: number,
    scoreMode: "detailed" | "winner_only" = "detailed",
  ) {
    const roomId = createUuidV7String();
    const members = Array.from({ length: memberCount }, (_, index) => ({
      id: createUuidV7String(),
      displayName: `참가자 ${index + 1}`,
      skillLevel: skillLevels[(index * 3) % skillLevels.length],
    }));
    const document = parseRoomDocument({
      room: {
        name: `fuzz-${scheduleKind}-${memberCount}`,
        matchFormat: "FT2",
        pointRule: { targetPoints: 11, winBy: 2 },
        handicap: { enabled: false },
        phase: "setup",
        scoreMode,
      },
      members,
      matches: [],
      scheduleKind,
      ownership: { ownershipMode: "standalone" },
    });
    ctx.handle.db.transaction((tx) => {
      insertRoom(tx, {
        roomId,
        document,
        editCode: createAccessCode(),
        viewCode: createAccessCode(),
        now: Date.now(),
      });
    });
    return roomId;
  }

  async function fetchState(roomId: string) {
    const response = await ctx.internal(
      "GET",
      `/internal/rooms/${roomId}/state`,
    );
    assert.equal(response.status, 200);
    return internalRoomStateResponseSchema.parse(await readJson(response));
  }

  function randomCommand(doc: RoomDocument, rng: Rng): Record<string, unknown> {
    const hasMembers = doc.members.length > 0;
    const hasMatches = doc.matches.length > 0;
    const openMatches = doc.matches.filter(
      (match) => match.status === "scheduled" || match.status === "in_progress",
    );
    const detailed = doc.room.scoreMode === "detailed";
    const roll = rng.int(100);

    if (doc.room.phase === "setup") {
      if (roll < 20) {
        return {
          type: "member.add",
          displayName: roll < 3 ? "   " : `선수 ${rng.int(1000)}`,
          skillLevel: rng.pick(skillLevels),
        };
      }
      if (roll < 30 && hasMembers) {
        return {
          type: "member.remove",
          memberId: rng.pick(doc.members).id,
        };
      }
      if (roll < 40 && hasMembers) {
        return {
          type: "member.move",
          memberId: rng.pick(doc.members).id,
          direction: rng.pick(["up", "down"]),
        };
      }
      if (roll < 48) {
        return { type: "members.shuffle" };
      }
      if (roll < 56 && hasMembers) {
        return {
          type: "member.skill",
          memberId: rng.pick(doc.members).id,
          skillLevel: rng.pick(skillLevels),
        };
      }
      if (roll < 64) {
        return {
          type: "room.match-format",
          matchFormat: rng.pick(["FT1", "FT2", "FT3"]),
          pointRule: rng.pick([
            { targetPoints: 11, winBy: 2 },
            { targetPoints: 11, winBy: 1 },
            { targetPoints: 5, winBy: 2 },
          ]),
        };
      }
      if (roll < 72) {
        return {
          type: "room.handicap",
          handicap:
            rng.int(2) === 0
              ? { enabled: false }
              : { enabled: true, formula: "1+1", maxHandicap: 4 },
        };
      }
      if (roll < 80) {
        return {
          type: "room.score-mode",
          scoreMode: rng.pick(["detailed", "winner_only"]),
        };
      }
      if (roll < 88) {
        // 빈 방 종료 시 500이 아닌 400 validation 오류가 반환돼야 한다.
        return { type: "room.complete" };
      }
      return {
        type: "schedule.generate",
        shuffle: rng.int(2) === 0,
      };
    }

    if (roll < 15) {
      return { type: "schedule.generate" };
    }
    if (roll < 22) {
      return { type: "room.complete" };
    }
    if (hasMatches && detailed && roll < 75) {
      const target =
        openMatches.length > 0 ? rng.pick(openMatches) : rng.pick(doc.matches);
      const t = doc.room.pointRule.targetPoints;
      const winSet =
        rng.int(2) === 0
          ? { playerAScore: t, playerBScore: 0 }
          : { playerAScore: 0, playerBScore: t };
      if (roll < 58) {
        const existing =
          target.status === "in_progress"
            ? target.draft.sets
            : target.status === "scheduled"
              ? []
              : target.sets;
        return {
          type: "set.commit",
          matchId: target.id,
          sets: [...existing, winSet],
          activeSetIndex: existing.length + 1,
        };
      }
      return {
        type: "match.sets.correct",
        matchId: target.id,
        opId: newCommandId(),
        changes: [
          {
            setIndex: 0,
            player: rng.pick(["A", "B"]),
            delta: rng.pick([-1, 1]),
          },
        ],
      };
    }
    if (hasMatches && !detailed && roll < 80) {
      const target =
        openMatches.length > 0 ? rng.pick(openMatches) : rng.pick(doc.matches);
      return {
        type: "match.winner",
        matchId: target.id,
        setIndex: rng.int(3),
        winner: rng.pick(["A", "B"]),
      };
    }
    return {
      type: "member.add",
      displayName: "진행중추가",
      skillLevel: 5,
    };
  }

  test("single_elimination rooms with 3 to 8 members schedule and play without FK errors", async () => {
    for (let memberCount = 3; memberCount <= 8; memberCount += 1) {
      const roomId = seedSetupRoom("single_elimination", memberCount);
      let state = await fetchState(roomId);
      let shadowDoc = state.doc;
      let revision = state.revision;

      // 빈 방 종료는 400 validation으로 거절되고 상태가 보존돼야 한다.
      const earlyComplete = await ctx.internal(
        "POST",
        `/internal/rooms/${roomId}/commands`,
        {
          commandId: newCommandId(),
          expectedRevision: revision,
          command: { type: "room.complete" },
        },
      );
      assert.equal(earlyComplete.status, 400);
      assert.equal(
        apiErrorSchema.parse(await readJson(earlyComplete)).error.code,
        "validation",
      );

      // 대진 생성: 다음 라운드 슬롯이 미리 생성돼도 FK 500 없이 성공해야 한다.
      const generate = await ctx.internal(
        "POST",
        `/internal/rooms/${roomId}/commands`,
        {
          commandId: newCommandId(),
          expectedRevision: revision,
          command: { type: "schedule.generate" },
        },
      );
      assert.equal(
        generate.status,
        200,
        `single_elimination n=${memberCount} schedule.generate`,
      );
      const parsed = internalRoomCommandResponseSchema.parse(
        await readJson(generate),
      );
      assert.equal(parsed.revision, revision + 1);
      shadowDoc = applyRoomChanges(shadowDoc, parsed.changes as RoomChange[]);
      revision = parsed.revision;

      state = await fetchState(roomId);
      assert.equal(state.revision, revision);
      assert.deepEqual(state.doc, shadowDoc);
      assert.equal(state.doc.room.phase, "league");
      assert.ok(state.doc.bracket !== undefined);
    }
  });

  test("randomized command sequences preserve applyRoomChanges equivalence, atomicity, idempotency and revision monotonicity", async () => {
    const rng = createRng(0x20261211);
    const scenarios: Array<{
      scheduleKind: RoomScheduleKind;
      memberCount: number;
      scoreMode: "detailed" | "winner_only";
    }> = [
      { scheduleKind: "round_robin", memberCount: 0, scoreMode: "detailed" },
      { scheduleKind: "round_robin", memberCount: 4, scoreMode: "winner_only" },
      {
        scheduleKind: "single_elimination",
        memberCount: 5,
        scoreMode: "detailed",
      },
      {
        scheduleKind: "single_elimination",
        memberCount: 6,
        scoreMode: "winner_only",
      },
    ];

    for (const scenario of scenarios) {
      const roomId = seedSetupRoom(
        scenario.scheduleKind,
        scenario.memberCount,
        scenario.scoreMode,
      );
      const initial = await fetchState(roomId);
      let shadowDoc = initial.doc;
      let revision = initial.revision;

      for (let step = 0; step < 40; step += 1) {
        const commandId = newCommandId();
        const command = randomCommand(shadowDoc, rng);
        const body = { commandId, expectedRevision: revision, command };
        const response = await ctx.internal(
          "POST",
          `/internal/rooms/${roomId}/commands`,
          body,
        );

        // 어떤 명령 조합에서도 500 크래시가 나면 안 된다.
        assert.notEqual(
          response.status,
          500,
          `unexpected 500 on ${scenario.scheduleKind} step=${step} cmd=${JSON.stringify(command)}`,
        );

        if (response.status !== 200) {
          assert.ok(response.status >= 400 && response.status < 500);
          apiErrorSchema.parse(await readJson(response));
          // 실패 명령은 원자적으로 SQLite 상태를 변경하지 않아야 한다.
          const afterFailure = await fetchState(roomId);
          assert.equal(afterFailure.revision, revision);
          assert.deepEqual(afterFailure.doc, shadowDoc);
          continue;
        }

        const result = internalRoomCommandResponseSchema.parse(
          await readJson(response),
        );
        assert.equal(result.replayed, false);
        if (result.changes.length === 0) {
          assert.equal(result.revision, revision);
        } else {
          assert.equal(result.revision, revision + 1);
          shadowDoc = applyRoomChanges(
            shadowDoc,
            result.changes as RoomChange[],
          );
          revision = result.revision;
        }

        const persisted = await fetchState(roomId);
        assert.equal(persisted.revision, revision);
        assert.deepEqual(
          persisted.doc,
          shadowDoc,
          `doc divergence on ${scenario.scheduleKind} step=${step} cmd=${String(command.type)}`,
        );

        // 같은 commandId 재전송 시 동일한 결과를 재생하며 상태를 추가로 바꾸지 않아야 한다.
        if (rng.int(4) === 0) {
          const replayResponse = await ctx.internal(
            "POST",
            `/internal/rooms/${roomId}/commands`,
            body,
          );
          assert.equal(replayResponse.status, 200);
          const replay = internalRoomCommandResponseSchema.parse(
            await readJson(replayResponse),
          );
          assert.equal(replay.replayed, true);
          assert.equal(replay.revision, result.revision);
          assert.deepEqual(replay.changes, result.changes);
        }
      }
    }
  });
});
