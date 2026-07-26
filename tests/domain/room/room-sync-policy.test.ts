import assert from "node:assert/strict";
import { describe, test } from "node:test";
import {
  roomPollingDelayMs,
  roomRealtimeConnectionMessage,
  roomRealtimeRetryDelayMs,
  roomRealtimeRetrySchedule,
  roomSyncPolicy,
} from "../../../src/app/r/[roomCode]/_live/room-sync-policy.ts";

describe("domain / room / room sync policy", () => {
  test("polling uses a ten second interval with bounded jitter", () => {
    assert.equal(roomSyncPolicy.pollingIntervalMs, 10_000);
    assert.equal(roomSyncPolicy.pollingJitterRatio, 0.2);
    assert.equal(roomSyncPolicy.pollingPendingReleaseMs, 5_000);
    assert.equal(roomPollingDelayMs(-1), 8_000);
    assert.equal(roomPollingDelayMs(0), 8_000);
    assert.equal(roomPollingDelayMs(0.5), 10_000);
    assert.equal(roomPollingDelayMs(1), 12_000);
    assert.equal(roomPollingDelayMs(2), 12_000);
  });

  test("realtime retry grows exponentially with jitter and a hard cap", () => {
    assert.equal(roomSyncPolicy.realtimeRetryBaseMs, 1_000);
    assert.equal(roomSyncPolicy.realtimeRetryMaxDelayMs, 30_000);
    assert.equal(roomSyncPolicy.realtimeRetryJitterRatio, 0.2);
    assert.equal(roomRealtimeRetryDelayMs({ attempt: -1, random: 0 }), 800);
    assert.equal(roomRealtimeRetryDelayMs({ attempt: 0, random: 0.5 }), 1_000);
    assert.equal(roomRealtimeRetryDelayMs({ attempt: 1, random: 0.5 }), 2_000);
    assert.equal(roomRealtimeRetryDelayMs({ attempt: 4, random: 1 }), 19_200);
    assert.equal(roomRealtimeRetryDelayMs({ attempt: 5, random: 1 }), 30_000);
    assert.equal(
      roomRealtimeRetryDelayMs({
        attempt: Number.POSITIVE_INFINITY,
        random: 1,
      }),
      1_200,
    );
  });

  test("retry scheduling stops before crossing the two minute window", () => {
    assert.equal(roomSyncPolicy.realtimeRetryWindowMs, 120_000);
    assert.deepEqual(
      roomRealtimeRetrySchedule({
        attempt: 0,
        now: 10_000,
        random: 0.5,
        startedAt: 10_000,
      }),
      { delayMs: 1_000, exhausted: false },
    );
    assert.deepEqual(
      roomRealtimeRetrySchedule({
        attempt: 5,
        now: 100_000,
        random: 1,
        startedAt: 0,
      }),
      { exhausted: true },
    );
    assert.deepEqual(
      roomRealtimeRetrySchedule({
        attempt: 0,
        now: 120_000,
        random: 0,
        startedAt: 0,
      }),
      { exhausted: true },
    );
  });

  test("only retrying and exhausted states expose user messages", () => {
    assert.equal(roomRealtimeConnectionMessage("connecting"), null);
    assert.equal(roomRealtimeConnectionMessage("connected"), null);
    assert.equal(
      roomRealtimeConnectionMessage("retrying"),
      "연결이 불안정해 업데이트가 늦을 수 있습니다.",
    );
    assert.equal(
      roomRealtimeConnectionMessage("exhausted"),
      "연결이 불안정해 업데이트가 늦을 수 있습니다. 새로고침해 주세요.",
    );

    const messages = ["retrying", "exhausted"]
      .map((state) =>
        roomRealtimeConnectionMessage(state as "retrying" | "exhausted"),
      )
      .join(" ");
    assert.doesNotMatch(
      messages,
      /Realtime|구독|인증|CHANNEL_ERROR|TIMED_OUT|CLOSED/,
    );
  });
});
