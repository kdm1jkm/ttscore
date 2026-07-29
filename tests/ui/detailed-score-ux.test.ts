import assert from "node:assert/strict";
import { join } from "node:path";
import { describe, test } from "node:test";
import { readUiContractSource as readFileSync } from "../support/ui-contract-source.ts";

describe("ui / detailed score ux", () => {
  const route = join(
    process.cwd(),
    "src",
    "app",
    "r",
    "[roomCode]",
    "m",
    "[matchIndex]",
  );

  function source(fileName: string) {
    return readFileSync(join(route, fileName), "utf8");
  }

  test("input separates navigation, set rail, status, score controls, and actions", () => {
    const client = source("match-input-client.tsx");
    const layout = source("match-input-layout.tsx");

    assert.match(client, /grid-template-rows:auto_minmax\(0,1fr\)_auto/);
    assert.match(
      client,
      /<MatchInputToolbar[\s\S]*<MatchSetStrip[\s\S]*aria-live="polite"[\s\S]*<ScoreSide[\s\S]*<MatchInputActions/,
    );
    assert.match(layout, /export function MatchInputToolbar/);
    assert.match(layout, /export function MatchSetStrip/);
    assert.match(layout, /as="nav" part="nav" aria-label="세트 선택"/);
    assert.match(layout, /min-w-full overflow-x-auto/);
    assert.match(layout, /점수판으로 전환/);
    assert.match(layout, /grid-cols-3/);
    assert.match(layout, /다음 세트/);
  });

  test("desktop input groups context, scoring, and actions on a bounded work surface", () => {
    const client = source("match-input-client.tsx");

    assert.match(client, /lg:max-w-6xl/);
    assert.match(client, /lg:grid-cols-\[minmax\(0,1fr\)_20rem\]/);
    assert.match(client, /lg:grid-rows-\[auto_minmax\(0,1fr\)\]/);
    assert.match(client, /lg:col-start-2 lg:row-span-2 lg:row-start-1/);
    assert.match(client, /rounded-2xl border[\s\S]*lg:rounded-3xl/);
    assert.match(client, /rounded-xl border[\s\S]*lg:rounded-2xl/);
  });

  test("mobile input reuses the desktop panel hierarchy in one column", () => {
    const client = source("match-input-client.tsx");

    assert.match(
      client,
      /rounded-2xl border border-border bg-card\/45 p-2 shadow-sm/,
    );
    assert.match(
      client,
      /rounded-xl border border-border bg-background\/75 p-2/,
    );
    assert.match(client, /grid-template-rows:auto_minmax\(0,1fr\)_auto/);
    assert.match(client, /lg:grid-cols-\[minmax\(0,1fr\)_20rem\]/);
  });

  test("back navigation and every set share the context panel first row", () => {
    const client = source("match-input-client.tsx");

    assert.match(
      client,
      /grid-cols-\[auto_minmax\(0,1fr\)\] items-center gap-x-2 gap-y-1\.5/,
    );
    assert.match(
      client,
      /<MatchInputToolbar[\s\S]*<MatchSetStrip[\s\S]*aria-live="polite"/,
    );
    assert.match(
      client,
      /part=\{\["status", !statusMessage && "statusHidden"\]\}/,
    );
  });

  test("score controls use compact numeric fields with adjacent step controls", () => {
    const controls = source("match-score-controls.tsx");

    assert.match(controls, /w-\[min\(100%,7rem\)\]/);
    assert.match(controls, /h-\[clamp\(4rem,18vmin,7rem\)\]/);
    assert.match(controls, /<ScoreStepButtons/);
    assert.match(controls, /grid-cols-2/);
    assert.match(controls, /점수 수정/);
    assert.doesNotMatch(controls, /aspect-\[4\/3\]/);
  });

  test("score actions stay grouped without a visible title or description", () => {
    const client = source("match-input-client.tsx");
    const layout = source("match-input-layout.tsx");
    const controls = source("match-score-controls.tsx");

    assert.match(layout, /as="section"[\s\S]*aria-label="점수 입력 조작"/);
    assert.doesNotMatch(layout, />입력 도구<\/p>/);
    assert.doesNotMatch(
      layout,
      /좌우 배치와 서브를 바꾸고, 점수판을 열 수 있습니다\./,
    );
    assert.match(layout, /aria-label="점수판으로 전환"/);
    assert.match(layout, />점수판으로 전환<\/span>/);
    assert.match(
      layout,
      /sm:grid-cols-\[minmax\(0,1fr\)_minmax\(8rem,0\.45fr\)\] lg:grid-cols-1/,
    );
    assert.doesNotMatch(
      layout,
      /export function MatchInputActions\(\{[\s\S]{0,160}onBack/,
    );
    assert.doesNotMatch(client, /<MatchInputActions[\s\S]*onBack=/);
    assert.match(
      client,
      /<MatchInputToolbar onBack=\{goBackToPreviousView\} \/>/,
    );
    assert.match(
      client,
      /<MatchInputActions[\s\S]*onShowScoreboard=\{\(\) => setViewMode\("scoreboard"\)\}/,
    );
    assert.match(layout, /lg:flex lg:h-full lg:items-end/);
    assert.match(layout, /lg:grid-cols-1 lg:gap-2/);
    assert.match(layout, /lg:w-20 lg:px-2/);
    assert.match(controls, /lg:max-w-md lg:gap-3 lg:rounded-2xl lg:p-4/);
    assert.match(controls, /lg:h-\[clamp\(7rem,24vh,11rem\)\] lg:w-40/);
    assert.match(controls, /focus-visible:ring-3/);
    assert.match(controls, /lg:h-12/);
  });

  test("scoreboard follows the reference point-set-set-point card layout", () => {
    const scoreboard = source("match-read-only-screen.tsx");

    assert.match(scoreboard, /rounded-2xl border-2 border-border bg-card/);
    assert.match(scoreboard, /\[container-type:size\]/);
    assert.match(scoreboard, /aspect-\[3\/2\]/);
    assert.match(scoreboard, /w-\[min\(100%,150cqh,72rem\)\]/);
    assert.doesNotMatch(scoreboard, /grid h-full w-full min-w-0 max-w-full/);
    assert.match(scoreboard, /const setScore = setWinsForDisplay/);
    assert.match(scoreboard, /const mainScore = scoreboardScore \?\? setScore/);
    assert.match(
      scoreboard,
      /<PointScoreCard[\s\S]*<SetScoreCard[\s\S]*<SetScoreCard[\s\S]*<PointScoreCard/,
    );
    assert.match(
      scoreboard,
      /grid-template-columns:minmax\(0,1fr\)_minmax\(0,0\.6fr\)_minmax\(0,0\.6fr\)_minmax\(0,1fr\)/,
    );
    assert.match(scoreboard, /grid h-2\/3/);
    assert.match(scoreboard, /text-\[clamp\(32px,12vmin,90px\)\]/);
    assert.match(scoreboard, /border-border bg-card px-1 text-foreground/);
    assert.match(
      scoreboard,
      /border-border bg-muted\/55 px-0\.5 text-foreground/,
    );
    assert.match(scoreboard, /span5: "sr-only"/);
    assert.match(scoreboard, /aria-hidden="true"/);
    assert.match(scoreboard, /현재 서브/);
    assert.match(scoreboard, /scoringRule\.targetPoints/);
    assert.match(scoreboard, /scoringRule\.winBy/);
    assert.match(scoreboard, /aria-label="세트별 점수"/);
    assert.match(scoreboard, /rounded-lg bg-muted px-2 py-1\.5 text-xs/);
    assert.match(scoreboard, /min-h-9 min-w-12/);
    assert.doesNotMatch(
      scoreboard,
      /\[@media\(max-height:520px\)\]:grid-cols-\[auto_minmax\(0,1fr\)\]/,
    );
    assert.match(scoreboard, /<MatchScoreboardToolbar/);
    assert.doesNotMatch(scoreboard, /bg-night|text-chalk|bg-score|color-mix/);
    assert.doesNotMatch(scoreboard, /top-1\/2 border-t/);
    assert.doesNotMatch(
      scoreboard,
      /<ScoreSide|MatchInputActions|NumberKeypad/,
    );
  });

  test("input, scoreboard, and winner-only canvases reserve safe areas", () => {
    for (const fileName of [
      "match-input-client.tsx",
      "match-read-only-screen.tsx",
      "winner-only-match-layout.tsx",
    ]) {
      const canvas = source(fileName);
      assert.match(canvas, /env\(safe-area-inset-top\)/);
      assert.match(canvas, /env\(safe-area-inset-right\)/);
      assert.match(canvas, /env\(safe-area-inset-bottom\)/);
      assert.match(canvas, /env\(safe-area-inset-left\)/);
    }
  });
});
