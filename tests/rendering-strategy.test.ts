import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, test } from "node:test";

const readSource = (path: string) => readFileSync(path, "utf8");

describe("app rendering strategy baseline", () => {
  test("keeps request-independent routes free of runtime APIs", () => {
    const homePage = readSource("src/app/page.tsx");
    const healthRoute = readSource("src/app/health/route.ts");

    assert.doesNotMatch(homePage, /headers\(|cookies\(|searchParams|connection\(/);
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
  });

  test("keeps live event and competition snapshots request-bound", () => {
    const eventPage = readSource("src/app/e/[eventCode]/page.tsx");
    const competitionPage = readSource(
      "src/app/c/[competitionCode]/page.tsx",
    );

    assert.match(eventPage, /export const dynamic = "force-dynamic"/);
    assert.match(eventPage, /loadEventPageModel\(eventCode\)/);
    assert.match(competitionPage, /export const dynamic = "force-dynamic"/);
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
  });

  test("records that Cache Components is not enabled in the baseline", () => {
    const config = readSource("next.config.ts");

    assert.doesNotMatch(config, /cacheComponents:\s*true/);
  });
});
