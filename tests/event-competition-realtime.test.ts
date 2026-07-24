import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, test } from "node:test";

describe("event and competition snapshot flow", () => {
  test("resolves public links on the server and passes snapshots down", () => {
    const eventPage = readFileSync("src/app/e/[eventCode]/page.tsx", "utf8");
    const competitionPage = readFileSync(
      "src/app/c/[competitionCode]/page.tsx",
      "utf8",
    );
    const server = readFileSync("src/server/competitions.ts", "utf8");

    assert.match(eventPage, /export const dynamic = "force-dynamic"/);
    assert.match(competitionPage, /export const dynamic = "force-dynamic"/);
    assert.match(server, /findByCompetitionId/);
    assert.match(server, /ownerEventViewCode/);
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

  test("classifies Event and Competition realtime as a separate boundary from Room realtime", () => {
    const eventConsole = readFileSync("src/app/event-console.tsx", "utf8");
    const competitionConsole = readFileSync(
      "src/app/competition-console.tsx",
      "utf8",
    );
    const roomProvider = readFileSync(
      "src/app/r/[roomCode]/_live/room-live-provider.tsx",
      "utf8",
    );

    assert.match(roomProvider, /realtime\.subscribe/);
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
    const eventActions = readFileSync("src/app/actions/events.ts", "utf8");
    const competitionActions = readFileSync(
      "src/app/actions/competitions.ts",
      "utf8",
    );
    const competitionConsole = readFileSync(
      "src/app/competition-console.tsx",
      "utf8",
    );

    assert.match(eventActions, /revalidatePath\(`\/e\/\$\{eventCode\}`\)/);
    assert.match(
      competitionActions,
      /revalidatePath\(`\/c\/\$\{input\.competitionCode\}`\)/,
    );
    assert.equal(
      [...competitionActions.matchAll(/revision: record\.revision/g)].length,
      4,
    );
    assert.match(
      competitionConsole,
      /applyState\.revision \?\? draftState\.revision \?\? entryState\.revision/,
    );
    assert.match(competitionConsole, /window\.location\.reload\(\)/);
    assert.equal(
      [...eventActions.matchAll(/revision: record\.revision/g)].length,
      2,
    );
    assert.doesNotMatch(competitionConsole, /BroadcastChannel|EventSource/);
  });
});
