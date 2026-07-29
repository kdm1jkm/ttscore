import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, test } from "node:test";

const readSource = (path: string) => readFileSync(path, "utf8");

describe("app rendering strategy", () => {
  test("keeps request-independent routes free of runtime APIs", () => {
    const homePage = readSource("src/app/page.tsx");
    const healthRoute = readSource("src/app/health/route.ts");

    assert.doesNotMatch(
      homePage,
      /headers\(|cookies\(|searchParams|connection\(/,
    );
    assert.doesNotMatch(
      healthRoute,
      /headers\(|cookies\(|searchParams|connection\(/,
    );
    assert.match(healthRoute, /Response\.json\(\{ status: "ok" \}\)/);
  });

  test("keeps query-derived room setup request-bound", () => {
    const createPage = readSource("src/app/create/page.tsx");

    assert.match(createPage, /searchParams: Promise/);
    assert.match(createPage, /await searchParams/);
    assert.match(createPage, /sanitizeRoomName\(rawName\)/);
    assert.match(createPage, /<Suspense/);
    assert.match(createPage, /CreateRoomSetupFromSearchParams/);
  });

  test("keeps live event and competition snapshots request-bound", () => {
    const eventPage = readSource("src/app/e/[eventCode]/page.tsx");
    const competitionPage = readSource("src/app/c/[competitionCode]/page.tsx");

    assert.doesNotMatch(eventPage, /export const dynamic/);
    assert.match(eventPage, /<Suspense/);
    assert.match(eventPage, /loadEventPageModel\(eventCode\)/);
    assert.doesNotMatch(competitionPage, /export const dynamic/);
    assert.match(competitionPage, /<Suspense/);
    assert.match(
      competitionPage,
      /loadCompetitionPageModel\(competitionCode\)/,
    );
  });

  test("loads one request-origin-aware room snapshot in the shared layout", () => {
    const roomLayout = readSource("src/app/r/[roomCode]/layout.tsx");

    assert.match(roomLayout, /await headers\(\)/);
    assert.match(roomLayout, /loadRoomSnapshot/);
    assert.match(roomLayout, /RoomRealtimeProvider/);
    assert.match(roomLayout, /<Suspense/);
    assert.match(roomLayout, /RoomCodeContent/);
  });

  test("enables Cache Components for static shells and partial prerendering", () => {
    const config = readSource("next.config.ts");
    const rootLayout = readSource("src/app/layout.tsx");

    assert.match(config, /cacheComponents:\s*true/);
    assert.match(rootLayout, /<Suspense fallback=\{null\}>/);
    assert.match(
      rootLayout,
      /<RequestDocument>\{children\}<\/RequestDocument>/,
    );
    assert.match(rootLayout, /async function RequestDocument/);
    assert.match(rootLayout, /await headers\(\)/);
  });
});
