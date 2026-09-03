import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, test } from "node:test";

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
      /<MatchInputToolbar[\s\S]*<MatchSetStrip[\s\S]*aria-live="polite"[\s\S]*<MatchEditableScoreboard[\s\S]*<MatchInputActions/,
    );
    assert.match(layout, /export function MatchInputToolbar/);
    assert.match(layout, /export function MatchSetStrip/);
    assert.match(layout, /<nav aria-label="세트 선택"/);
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
    assert.match(client, /className={`col-span-2 m-0 min-h-5/);
  });

  test("score controls use compact numeric fields with adjacent step controls", () => {
    const controls = source("match-score-controls.tsx");

    assert.match(controls, /scoreboardPointCardClassName/);
    assert.match(controls, /h-\[clamp\(6rem,24vmin,11rem\)\]/);
    assert.match(controls, /w-full/);
    assert.match(controls, /<ScoreStepButtons/);
    assert.match(controls, /grid-cols-1 gap-2 min-\[390px\]:grid-cols-2/);
    assert.match(controls, /점수 수정/);
    assert.doesNotMatch(controls, /aspect-\[4\/3\]/);
  });

  test("score actions stay grouped without a visible title or description", () => {
    const client = source("match-input-client.tsx");
    const layout = source("match-input-layout.tsx");
    const controls = source("match-score-controls.tsx");

    assert.match(layout, /<section[\s\S]*aria-label="점수 입력 조작"/);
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
    assert.match(
      layout,
      /grid-cols-2 gap-1\.5 min-\[390px\]:grid-cols-3 lg:grid-cols-1/,
    );
    assert.match(layout, /col-span-2 min-\[390px\]:col-span-1/);
    assert.match(layout, /lg:grid-cols-1 lg:gap-2/);
    assert.match(layout, /lg:w-20 lg:px-2/);
    assert.doesNotMatch(
      layout,
      /\[@media\(max-height:520px\)\]:(?:h|min-h|size)-10/,
    );
    assert.match(controls, /grid min-h-0 min-w-0 gap-2 lg:gap-3/);
    assert.match(controls, /h-\[clamp\(6rem,24vmin,11rem\)\] w-full/);
    assert.doesNotMatch(
      controls,
      /\[@media\(max-height:520px\)\]:(?:h|min-h|size)-10/,
    );
    assert.match(controls, /focus-visible:ring-3/);
    assert.match(controls, /lg:h-12/);
  });

  test("scoreboard follows the reference point-set-set-point card layout", () => {
    const scoreboard = source("match-read-only-screen.tsx");
    const surface = source("match-scoreboard-surface.tsx");

    assert.match(scoreboard, /rounded-2xl border-2 border-border bg-card/);
    assert.match(scoreboard, /\[container-type:size\]/);
    assert.match(scoreboard, /aspect-\[3\/2\]/);
    assert.match(scoreboard, /w-\[min\(100%,150cqh,72rem\)\]/);
    assert.doesNotMatch(scoreboard, /grid h-full w-full min-w-0 max-w-full/);
    assert.match(scoreboard, /const setScore = setWinsForDisplay/);
    assert.match(scoreboard, /const mainScore = scoreboardScore \?\? setScore/);
    assert.match(
      scoreboard,
      /leftPoint=\{[\s\S]*leftSet=\{[\s\S]*rightSet=\{[\s\S]*rightPoint=\{/,
    );
    assert.match(
      surface,
      /grid-template-columns:minmax\(0,1fr\)_minmax\(0,0\.6fr\)_minmax\(0,0\.6fr\)_minmax\(0,1fr\)/,
    );
    assert.match(surface, /variant === "editable"/);
    assert.match(surface, /h-\[clamp\(4rem,16vmin,7\.25rem\)\]/);
    assert.match(surface, /h-2\/3/);
    assert.match(surface, /text-\[clamp\(32px,12vmin,90px\)\]/);
    assert.match(surface, /border-border bg-card px-1 text-foreground/);
    assert.match(surface, /border-border bg-muted\/55 px-0\.5 text-foreground/);
    assert.match(surface, /<span className="sr-only">[\s\S]*세트/);
    assert.match(surface, /aria-hidden="true"/);
    assert.match(surface, /현재 서브/);
    assert.match(surface, /scoringRule\.targetPoints/);
    assert.match(surface, /scoringRule\.winBy/);
    assert.match(surface, /aria-label="세트별 점수"/);
    assert.match(surface, /rounded-lg bg-muted px-2 py-1\.5 text-xs/);
    assert.match(surface, /min-h-9 min-w-12/);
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

  test("editable and read-only screens share one point-set-set-point grid", () => {
    const client = source("match-input-client.tsx");
    const editable = source("match-editable-scoreboard.tsx");
    const layout = source("match-input-layout.tsx");
    const scoreboard = source("match-read-only-screen.tsx");

    assert.match(client, /from "\.\/match-editable-scoreboard"/);
    assert.match(editable, /from "\.\/match-scoreboard-surface"/);
    assert.match(scoreboard, /from "\.\/match-scoreboard-surface"/);
    assert.match(editable, /<MatchScoreGrid/);
    assert.match(scoreboard, /<MatchScoreGrid/);
    assert.match(editable, /grid-template-rows:minmax\(max-content,1fr\)_auto/);
    assert.match(editable, /variant="editable"/);
    assert.match(
      editable,
      /leftPoint=\{[\s\S]*leftSet=\{[\s\S]*rightSet=\{[\s\S]*rightPoint=\{/,
    );
    assert.match(editable, /aria-label="상세 점수 입력"/);
    assert.doesNotMatch(layout, /aria-pressed=\{active\}/);
    assert.match(layout, /aria-current=\{active \? "step" : undefined\}/);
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
