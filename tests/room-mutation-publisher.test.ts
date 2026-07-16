import assert from "node:assert/strict";
import test from "node:test";
import { createRoomMutationPublisher } from "../src/server/room-mutation-publisher.ts";

const target = {
  realtimeKey: "realtime-room",
  roomCodes: ["editor-code", "viewer-code"],
};

function publisher(log: string[]) {
  return createRoomMutationPublisher({
    publishDocument: (event) => {
      log.push(`publish-document:${event.roomCode}`);
    },
    publishScore: (event) => {
      log.push(`publish-score:${event.roomCode}`);
    },
    revalidate: (roomCode) => log.push(`revalidate:${roomCode}`),
  });
}

test("document changes publish only after persistence succeeds", async () => {
  const log: string[] = [];
  await publisher(log).document(target, async () => {
    log.push("persist");
    return { changed: true, revision: 2 };
  });
  assert.deepEqual(log, [
    "persist",
    "publish-document:realtime-room",
    "revalidate:editor-code",
    "revalidate:viewer-code",
  ]);
});

test("failed persistence does not revalidate or publish", async () => {
  const log: string[] = [];
  await assert.rejects(
    publisher(log).document(target, async () => {
      log.push("persist");
      throw new Error("failed");
    }),
  );
  assert.deepEqual(log, ["persist"]);
});

test("score changes publish the committed revision and draft", async () => {
  const log: string[] = [];
  await publisher(log).score(target, async () => {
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
  });
  assert.deepEqual(log, [
    "persist",
    "publish-score:realtime-room",
    "revalidate:editor-code",
    "revalidate:viewer-code",
  ]);
});
