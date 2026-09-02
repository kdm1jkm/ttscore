import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { describe, test } from "node:test";
import {
  type EventCompetitionRealtimeMutation,
  eventCompetitionPollingBackoffMs,
  eventCompetitionPollingDelayMs,
  eventCompetitionPollingPolicy,
  eventCompetitionRealtimeBroadcastEventNames,
  eventCompetitionRealtimeRetryDelayMs,
  eventCompetitionRealtimeRetrySchedule,
  eventCompetitionRealtimeTopic,
  eventCompetitionRefreshPolicy,
  isEventCompetitionSubscribeFailure,
  parseEventCompetitionRealtimeEvent,
  shouldRefreshEventCompetitionSnapshot,
} from "../../../src/domain/event/competition-realtime.ts";

// allow: SIZE_OK - realtime domain policy scenarios share one focused fixture set.
const eventCode = "0190f000-0000-7000-8000-000000000163";
const competitionCode = "0190f000-0000-7000-8000-000000000164";

const mutations: EventCompetitionRealtimeMutation[] = [
  "event.name-updated",
  "event.competition-created",
  "event.competition-reordered",
  "competition.dsl-saved",
  "competition.dsl-applied",
  "competition.entries-saved",
  "competition.started",
  "competition.name-updated",
  "competition.room-advanced",
  "competition.room-updated",
];

describe("event and competition snapshot flow", () => {
  test("resolves public links on the server and passes snapshots down", () => {
    const eventPage = readFileSync("src/app/e/[eventCode]/page.tsx", "utf8");
    const competitionPage = readFileSync(
      "src/app/c/[competitionCode]/page.tsx",
      "utf8",
    );
    const server = readFileSync(
      "src/server/competition/composition.ts",
      "utf8",
    );

    assert.doesNotMatch(eventPage, /export const dynamic/);
    assert.doesNotMatch(competitionPage, /export const dynamic/);
    assert.match(eventPage, /<Suspense/);
    assert.match(competitionPage, /<Suspense/);
    const eventServer = readFileSync("src/server/event/composition.ts", "utf8");
    assert.match(server, /findByCompetitionId/);
    assert.match(server, /ownerEventViewCode/);
    assert.match(eventServer, /realtimeKey: event\.realtimeKey/);
    assert.match(server, /realtimeKey: loaded\.realtimeKey/);
  });

  test("wraps event and competition consoles in refresh subscriptions", () => {
    const eventConsole = readFileSync(
      "src/app/e/[eventCode]/event-console.tsx",
      "utf8",
    );
    const competitionConsole = readFileSync(
      "src/app/c/[competitionCode]/competition-console.tsx",
      "utf8",
    );

    assert.match(eventConsole, /EventCompetitionRealtimeRefresh/);
    assert.match(eventConsole, /kind: "event"/);
    assert.match(eventConsole, /kind: "competition" as const/);
    assert.match(eventConsole, /competition\.competitionRevision/);
    assert.match(competitionConsole, /EventCompetitionRealtimeRefresh/);
    assert.match(competitionConsole, /model\.realtimeKey/);
    assert.match(competitionConsole, /model\.revision <= revision/);
    assert.match(competitionConsole, /setEntries\(model\.entriesText\)/);
  });

  test("defines a private refresh-trigger realtime envelope", () => {
    for (const mutation of mutations) {
      const resource = mutation.startsWith("event.")
        ? ({ kind: "event", code: eventCode } as const)
        : ({ kind: "competition", code: competitionCode } as const);

      assert.deepEqual(
        parseEventCompetitionRealtimeEvent({
          id: "0190f000-0000-4000-8000-000000000163",
          resource,
          revision: 2,
          mutation,
        }),
        { resource, revision: 2, mutation },
      );
    }

    assert.equal(
      eventCompetitionRealtimeBroadcastEventNames.changed,
      "event-competition:changed",
    );
    assert.equal(
      eventCompetitionRealtimeTopic({ kind: "event", code: eventCode }),
      `event:${eventCode}`,
    );
    assert.equal(
      eventCompetitionRealtimeTopic({
        kind: "competition",
        code: competitionCode,
      }),
      `competition:${competitionCode}`,
    );
  });

  test("rejects unrelated payload shapes and stale refresh triggers", () => {
    assert.throws(() =>
      parseEventCompetitionRealtimeEvent({
        resource: { kind: "event", code: "short" },
        revision: 2,
        mutation: "event.name-updated",
      }),
    );
    assert.throws(() =>
      parseEventCompetitionRealtimeEvent({
        resource: { kind: "event", code: eventCode },
        revision: 2,
        mutation: "event.unknown",
      }),
    );
    assert.throws(() =>
      parseEventCompetitionRealtimeEvent({
        resource: { kind: "event", code: eventCode },
        revision: 2,
        mutation: "event.name-updated",
        snapshot: { event: { name: "leak" } },
      }),
    );

    const event = parseEventCompetitionRealtimeEvent({
      resource: { kind: "competition", code: competitionCode },
      revision: 3,
      mutation: "competition.dsl-saved",
    });

    assert.equal(
      shouldRefreshEventCompetitionSnapshot({
        event,
        current: { kind: "competition", code: competitionCode, revision: 2 },
      }),
      true,
    );
    assert.equal(
      shouldRefreshEventCompetitionSnapshot({
        event,
        current: { kind: "competition", code: competitionCode, revision: 3 },
      }),
      false,
    );
    assert.equal(
      shouldRefreshEventCompetitionSnapshot({
        event,
        current: { kind: "event", code: eventCode, revision: 1 },
      }),
      false,
    );
  });

  test("refreshes a Competition snapshot for room aggregate invalidation regardless of revision", () => {
    // Given
    const roomUpdate = parseEventCompetitionRealtimeEvent({
      resource: { kind: "competition", code: competitionCode },
      revision: 2,
      mutation: "competition.room-updated",
    });
    const normalMutation = parseEventCompetitionRealtimeEvent({
      resource: { kind: "competition", code: competitionCode },
      revision: 2,
      mutation: "competition.name-updated",
    });

    // When
    const sameRevisionRoomUpdate = shouldRefreshEventCompetitionSnapshot({
      event: roomUpdate,
      current: { kind: "competition", code: competitionCode, revision: 2 },
    });
    const lowerRevisionRoomUpdate = shouldRefreshEventCompetitionSnapshot({
      event: roomUpdate,
      current: { kind: "competition", code: competitionCode, revision: 3 },
    });

    // Then
    assert.equal(sameRevisionRoomUpdate, true);
    assert.equal(lowerRevisionRoomUpdate, true);
    assert.equal(
      shouldRefreshEventCompetitionSnapshot({
        event: normalMutation,
        current: { kind: "competition", code: competitionCode, revision: 2 },
      }),
      false,
    );
    assert.equal(
      shouldRefreshEventCompetitionSnapshot({
        event: roomUpdate,
        current: {
          kind: "competition",
          code: "0190f000-0000-7000-8000-000000000165",
          revision: 1,
        },
      }),
      false,
    );
    assert.equal(
      shouldRefreshEventCompetitionSnapshot({
        event: parseEventCompetitionRealtimeEvent({
          resource: { kind: "event", code: eventCode },
          revision: 2,
          mutation: "competition.room-updated",
        }),
        current: { kind: "event", code: eventCode, revision: 3 },
      }),
      false,
    );
  });

  test("classifies subscribe failures without treating subscribed as failed", () => {
    assert.equal(isEventCompetitionSubscribeFailure("CHANNEL_ERROR"), true);
    assert.equal(isEventCompetitionSubscribeFailure("TIMED_OUT"), true);
    assert.equal(isEventCompetitionSubscribeFailure("CLOSED"), true);
    assert.equal(isEventCompetitionSubscribeFailure("SUBSCRIBED"), false);
  });

  test("defines bounded realtime retry delays and exhaustion", () => {
    assert.equal(
      eventCompetitionRealtimeRetryDelayMs({ attempt: 0, random: 0 }),
      800,
    );
    assert.equal(
      eventCompetitionRealtimeRetryDelayMs({ attempt: 0, random: 0.5 }),
      1_000,
    );
    assert.equal(
      eventCompetitionRealtimeRetryDelayMs({ attempt: 0, random: 1 }),
      1_200,
    );
    assert.equal(
      eventCompetitionRealtimeRetryDelayMs({ attempt: 10, random: 1 }),
      30_000,
    );
    assert.deepEqual(
      eventCompetitionRealtimeRetrySchedule({
        attempt: 1,
        now: 1_000,
        random: 0.5,
        startedAt: 0,
      }),
      { delayMs: 2_000, exhausted: false },
    );
    assert.deepEqual(
      eventCompetitionRealtimeRetrySchedule({
        attempt: 0,
        now: 119_000,
        random: 0.5,
        startedAt: 0,
      }),
      { exhausted: true },
    );
  });

  test("defines polling fallback interval, capped backoff, and jitter", () => {
    assert.equal(eventCompetitionPollingPolicy.baseIntervalMs, 10_000);
    assert.equal(eventCompetitionPollingPolicy.maxIntervalMs, 240_000);
    assert.equal(eventCompetitionPollingPolicy.jitterRatio, 0.2);
    assert.equal(eventCompetitionPollingBackoffMs(-1), 10_000);
    assert.equal(eventCompetitionPollingBackoffMs(0), 10_000);
    assert.equal(eventCompetitionPollingBackoffMs(1), 20_000);
    assert.equal(eventCompetitionPollingBackoffMs(4), 160_000);
    assert.equal(eventCompetitionPollingBackoffMs(5), 240_000);
    assert.equal(eventCompetitionPollingBackoffMs(20), 240_000);
    assert.equal(
      eventCompetitionPollingDelayMs({ errorCount: 0, random: 0 }),
      8_000,
    );
    assert.equal(
      eventCompetitionPollingDelayMs({ errorCount: 0, random: 0.5 }),
      10_000,
    );
    assert.equal(
      eventCompetitionPollingDelayMs({ errorCount: 0, random: 1 }),
      12_000,
    );
    assert.equal(
      eventCompetitionPollingDelayMs({ errorCount: 1, random: 0.5 }),
      20_000,
    );
    assert.equal(eventCompetitionRefreshPolicy.hardFallbackMs, 250);
  });

  test("keeps polling fallback diagnostics separate from realtime delivery", () => {
    const eventCompetitionClient = readFileSync(
      "src/app/_resources/event-competition-realtime.tsx",
      "utf8",
    );
    const eventCompetitionDomain = readFileSync(
      "src/domain/event/competition-realtime.ts",
      "utf8",
    );

    assert.match(eventCompetitionClient, /eventCompetitionPollingDelayMs/);
    assert.match(eventCompetitionClient, /visibilitychange/);
    assert.match(eventCompetitionClient, /polling-skipped-in-flight/);
    assert.match(eventCompetitionClient, /polling-refresh-error/);
    assert.match(eventCompetitionClient, /polling-visibility-paused/);
    assert.match(eventCompetitionClient, /pollingAnchorAt = Date\.now\(\)/);
    assert.match(eventCompetitionClient, /onSubscribed/);
    assert.match(eventCompetitionClient, /requestRefresh\("realtime"\)/);
    assert.match(eventCompetitionClient, /useTransition/);
    assert.match(eventCompetitionClient, /startRefresh/);
    assert.match(eventCompetitionClient, /if \(!refreshPending\)/);
    assert.match(eventCompetitionClient, /useTransition/);
    assert.match(eventCompetitionClient, /startRefresh/);
    assert.match(eventCompetitionClient, /if \(!refreshPending\)/);
    assert.match(eventCompetitionClient, /observedResourcesRef\.current/);
    assert.match(
      eventCompetitionClient,
      /eventCompetitionResourceKey\(subscriptionResources\)/,
    );
    assert.match(eventCompetitionDomain, /polling-timer-reset-after-success/);
    assert.doesNotMatch(
      eventCompetitionClient,
      /SUPABASE_SECRET_KEY|access_token\\}/,
    );
  });

  test("does not make the room client fetch an event or competition document", () => {
    const roomFiles = [
      "src/app/r/[roomCode]/_room/room-client.tsx",
      "src/app/r/[roomCode]/_room/room-page.tsx",
    ];
    for (const path of roomFiles) {
      const source = readFileSync(path, "utf8");
      assert.doesNotMatch(
        source,
        /getEventApplicationService|findEvent|findCompetition/,
      );
    }
  });

  test("keeps room and event competition realtime boundaries independent", () => {
    const roomRealtime = readFileSync(
      "src/app/r/[roomCode]/_live/supabase-room-realtime.ts",
      "utf8",
    );
    const eventCompetitionDomain = readFileSync(
      "src/domain/event/competition-realtime.ts",
      "utf8",
    );
    const eventCompetitionClient = existsSync(
      "src/app/_resources/event-competition-realtime.tsx",
    )
      ? readFileSync(
          "src/app/_resources/event-competition-realtime.tsx",
          "utf8",
        )
      : "";
    const eventConsole = readFileSync(
      "src/app/e/[eventCode]/event-console.tsx",
      "utf8",
    );
    const competitionConsole = readFileSync(
      "src/app/c/[competitionCode]/competition-console.tsx",
      "utf8",
    );
    const roomProvider = readFileSync(
      "src/app/r/[roomCode]/_live/room-live-provider.tsx",
      "utf8",
    );

    assert.match(roomProvider, /realtime\.subscribe/);
    assert.doesNotMatch(
      roomRealtime,
      /eventCompetitionRealtime|event-competition|competition:/,
    );
    assert.doesNotMatch(eventCompetitionDomain, /room-events|RoomRealtime/);
    assert.doesNotMatch(eventCompetitionClient, /supabase-room-realtime/);
    assert.doesNotMatch(
      eventConsole,
      /realtime\.subscribe|supabaseRoomRealtime/,
    );
    assert.doesNotMatch(
      competitionConsole,
      /realtime\.subscribe|supabaseRoomRealtime/,
    );
    assert.match(competitionConsole, /const \[revision, setRevision\]/);
  });

  test("separates realtime delivery MISS from mutation revision recovery paths", () => {
    const eventActions = readFileSync(
      "src/app/_actions/event/actions.ts",
      "utf8",
    );
    const competitionActions = readFileSync(
      "src/app/_actions/competition/actions.ts",
      "utf8",
    );
    const competitionConsole = readFileSync(
      "src/app/c/[competitionCode]/competition-console.tsx",
      "utf8",
    );

    assert.match(eventActions, /revalidatePath\(`\/e\/\$\{eventCode\}`\)/);
    assert.match(
      competitionActions,
      /revalidatePath\(`\/c\/\$\{input\.competitionCode\}`\)/,
    );
    assert.equal(
      [...competitionActions.matchAll(/revision: record\.revision/g)].length,
      5,
    );
    assert.match(
      competitionConsole,
      /applyState\.revision \?\? draftState\.revision \?\? entryState\.revision/,
    );
    assert.match(competitionConsole, /window\.location\.reload\(\)/);
    assert.equal(
      [...eventActions.matchAll(/revision: record\.revision/g)].length,
      4,
    );
    assert.doesNotMatch(competitionConsole, /BroadcastChannel|EventSource/);
  });
});
