import assert from "node:assert/strict";
import test from "node:test";
import { createRoomMutationPublisher } from "../src/server/room-mutation-publisher.ts";

function publisher(log: string[]) {
  return createRoomMutationPublisher({
    publishDocument: () => {
      log.push("publish-document");
    },
    publishScore: () => {
      log.push("publish-score");
    },
    revalidate: () => log.push("revalidate"),
  });
}

test("document changes publish only after persistence succeeds", async () => {
  const log: string[] = [];
  await publisher(log).document("room", async () => {
    log.push("persist");
    return { changed: true, revision: 2 };
  });
  assert.deepEqual(log, ["persist", "publish-document", "revalidate"]);
});

test("failed persistence does not revalidate or publish", async () => {
  const log: string[] = [];
  await assert.rejects(
    publisher(log).document("room", async () => {
      log.push("persist");
      throw new Error("failed");
    }),
  );
  assert.deepEqual(log, ["persist"]);
});

test("score changes publish the committed revision and draft", async () => {
  const log: string[] = [];
  await publisher(log).score(
    { matchId: "match", roomCode: "room" },
    async () => {
      log.push("persist");
      return {
        draft: {
          activeSetIndex: 0,
          matchId: "match",
          roomCode: "room",
          sets: [{ playerAScore: 1, playerBScore: 0 }],
          updatedAt: 1,
        },
        kind: "draft",
        matchId: "match",
        refreshRoom: true,
        revision: 3,
      };
    },
  );
  assert.deepEqual(log, ["persist", "publish-score", "revalidate"]);
});
