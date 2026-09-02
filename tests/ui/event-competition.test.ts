import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, test } from "node:test";

describe("event and competition UI", () => {
  test("keeps event and competition pages server-composed", () => {
    const eventPage = readFileSync("src/app/e/[eventCode]/page.tsx", "utf8");
    const competitionPage = readFileSync(
      "src/app/c/[competitionCode]/page.tsx",
      "utf8",
    );
    const eventConsole = readFileSync(
      "src/app/e/[eventCode]/event-console.tsx",
      "utf8",
    );
    const competitionConsole = readFileSync(
      "src/app/c/[competitionCode]/competition-console.tsx",
      "utf8",
    );

    assert.match(eventPage, /loadEventPageModel\(eventCode\)/);
    assert.match(
      competitionPage,
      /loadCompetitionPageModel\(competitionCode\)/,
    );
    assert.match(eventConsole, /createEventCompetitionAction/);
    assert.match(competitionConsole, /createCompetitionDslPrompt/);
    assert.match(competitionConsole, /navigator\.clipboard\.writeText/);
  });

  test("offers keyboard-labelled editors and status announcements", () => {
    const source = readFileSync(
      "src/app/c/[competitionCode]/competition-console.tsx",
      "utf8",
    );
    assert.match(source, /aria-label="대회 DSL JSON"/);
    assert.match(source, /aria-label="LLM 프롬프트 미리 보기"/);
    assert.match(source, /aria-live="polite"/);
    assert.match(source, /disabled=\{locked\}/);
  });

  test("configures one Event aggregate subscription with all observed revisions", () => {
    // Given
    const source = readFileSync(
      "src/app/e/[eventCode]/event-console.tsx",
      "utf8",
    );

    // When
    const aggregateConfiguration = source;

    // Then
    assert.match(
      aggregateConfiguration,
      /subscriptionResources=\{\[\s*\{\s*kind: "event",\s*code: realtimeKey\s*\},?\s*\]\}/,
    );
    assert.match(
      aggregateConfiguration,
      /observedResources=\{realtimeTargets\}/,
    );
    assert.match(
      aggregateConfiguration,
      /aggregateKey=\{[\s\S]{0,200}competition\.roomCounts/,
    );
  });

  test("keeps one Competition subscription and observes room phase aggregates", () => {
    // Given
    const source = readFileSync(
      "src/app/c/[competitionCode]/competition-console.tsx",
      "utf8",
    );

    // When
    const aggregateConfiguration = source;

    // Then
    assert.match(
      aggregateConfiguration,
      /subscriptionResources=\{\[\s*\{\s*kind: "competition",\s*code: model\.realtimeKey\s*\},?\s*\]\}/,
    );
    assert.match(
      aggregateConfiguration,
      /observedResources=\{realtimeTargets\}/,
    );
    assert.match(
      aggregateConfiguration,
      /aggregateKey=\{[\s\S]{0,240}node\.roomPhase/,
    );
  });

  test("keeps polling diagnostics in the shared realtime boundary", () => {
    const liveBoundary = readFileSync(
      "src/app/_resources/event-competition-realtime.tsx",
      "utf8",
    );
    const roomProvider = readFileSync(
      "src/app/r/[roomCode]/_live/room-live-provider.tsx",
      "utf8",
    );

    assert.match(liveBoundary, /aria-live="polite"/);
    assert.match(liveBoundary, /className="sr-only"/);
    assert.match(liveBoundary, /polling-refresh-error/);
    assert.match(liveBoundary, /polling-skipped-in-flight/);
    assert.match(liveBoundary, /polling-visibility-paused/);
    assert.doesNotMatch(roomProvider, /polling-refresh-error/);
  });

  test("keeps local revisions and stale conflict refresh boundaries updated", () => {
    const eventConsole = readFileSync(
      "src/app/e/[eventCode]/event-console.tsx",
      "utf8",
    );
    const competitionConsole = readFileSync(
      "src/app/c/[competitionCode]/competition-console.tsx",
      "utf8",
    );
    const recovery = readFileSync(
      "src/app/_resources/stale-revision-recovery.tsx",
      "utf8",
    );

    assert.match(
      eventConsole,
      /const \[revision, setRevision\] = useState\(snapshot\.revision\)/,
    );
    assert.match(eventConsole, /setRevision\(nameState\.revision\)/);
    assert.match(eventConsole, /nameState\.conflict === "stale-revision"/);
    assert.match(
      eventConsole,
      /name="expectedRevision" type="hidden" value=\{revision\}/,
    );
    assert.doesNotMatch(eventConsole, /value=\{snapshot\.revision\}/);
    assert.match(
      competitionConsole,
      /const \[revision, setRevision\] = useState\(model\.revision\)/,
    );
    assert.match(
      competitionConsole,
      /applyState\.revision \?\? draftState\.revision \?\? entryState\.revision/,
    );
    assert.match(
      competitionConsole,
      /draftState\.conflict === "stale-revision"/,
    );
    assert.match(
      competitionConsole,
      /entryState\.conflict === "stale-revision"/,
    );
    assert.match(
      competitionConsole,
      /startState\.conflict === "stale-revision"/,
    );
    assert.match(recovery, /최신 상태 새로고침/);
    assert.doesNotMatch(recovery, /window\.location\.reload/);
  });
});
