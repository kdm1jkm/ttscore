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
});
