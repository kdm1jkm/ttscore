import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import test from "node:test";
import postgres from "postgres";
import { databaseConnectionUrl } from "../src/server/database-config.ts";
import { databaseSsl, PostgresRoomDocumentStore } from "../src/server/db.ts";

test("PostgreSQL persists room documents and enforces CAS revisions", async (t) => {
  let connectionUrl: string;

  try {
    connectionUrl = databaseConnectionUrl();
  } catch {
    t.skip("PostgreSQL connection environment is not configured.");
    return;
  }

  const database = postgres(connectionUrl, {
    connect_timeout: 2,
    max: 1,
    prepare: false,
    ssl: databaseSsl(connectionUrl),
  });

  try {
    await database`select 1`;
  } catch {
    await database.end({ timeout: 1 });
    t.skip("PostgreSQL is not reachable.");
    return;
  }

  const store = new PostgresRoomDocumentStore(connectionUrl);
  const roomId = randomUUID();

  try {
    await store.connect();
    const inserted = await store.insert(roomId, {
      members: [],
      room: { name: "database integration test" },
    });
    assert.equal(inserted.roomId, roomId);
    assert.equal(inserted.revision, 1);

    const found = await store.find(roomId);
    assert.deepEqual(found?.data, inserted.data);

    const replaced = await store.replace(roomId, 1, {
      members: [{ displayName: "Alpha" }],
      room: { name: "database integration test" },
    });
    assert.equal(replaced?.revision, 2);

    const staleReplace = await store.replace(roomId, 1, {
      room: { name: "stale write" },
    });
    assert.equal(staleReplace, null);
    assert.deepEqual((await store.find(roomId))?.data, replaced?.data);
  } finally {
    await database`delete from rooms where room_id = ${roomId}`.catch(() => {});
    await database.end({ timeout: 5 });
    await store.close();
  }
});
