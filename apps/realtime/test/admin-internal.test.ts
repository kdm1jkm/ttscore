import assert from "node:assert/strict";
import { after, before, describe, test } from "node:test";
import {
  internalEvictResponseSchema,
  internalStatsResponseSchema,
} from "@ttscore/protocol/http/internal";
import { createHttpRealtimeAdmin } from "../../api/src/admin/realtime-client.ts";
import {
  type ApiHandle,
  internalToken,
  startApi,
  startRealtime,
  TestClient,
  uuid,
} from "./helpers.ts";

type Realtime = Awaited<ReturnType<typeof startRealtime>>;

describe("realtime internal admin endpoints", () => {
  let api: ApiHandle;
  let realtime: Realtime;
  const clients: TestClient[] = [];

  before(async () => {
    api = await startApi();
    realtime = await startRealtime(api);
  });

  after(async () => {
    await Promise.all(clients.map((client) => client.close()));
    await realtime.shutdown();
    await api.close();
  });

  async function join(roomId: string, code: string) {
    const client = await TestClient.connect(
      realtime.url,
      `/rt/rooms/${roomId}`,
    );
    clients.push(client);
    await client.hello(code);
    return client;
  }

  function call(method: string, target: string, token = internalToken) {
    return fetch(`${realtime.url}${target}`, {
      method,
      headers: token ? { authorization: `Bearer ${token}` } : {},
    });
  }

  test("requires the internal token", async () => {
    assert.equal((await call("GET", "/internal/stats", "")).status, 401);
    assert.equal((await call("GET", "/internal/stats", "wrong")).status, 401);
    assert.equal(
      (await call("POST", `/internal/rooms/${uuid()}/evict`, "")).status,
      401,
    );
  });

  test("reports open rooms and room connections", async () => {
    const first = await api.createRoom();
    const second = await api.createRoom();
    await join(first.roomId, first.editCode);
    await join(first.roomId, first.viewCode);
    await join(second.roomId, second.viewCode);
    const response = await call("GET", "/internal/stats");
    assert.equal(response.status, 200);
    assert.deepEqual(internalStatsResponseSchema.parse(await response.json()), {
      openRooms: 2,
      connections: 3,
    });
  });

  test("evicts every connection of a deleted room with close code 4004", async () => {
    const target = await api.createRoom();
    const other = await api.createRoom();
    const a = await join(target.roomId, target.editCode);
    const b = await join(target.roomId, target.viewCode);
    const bystander = await join(other.roomId, other.editCode);
    const before = internalStatsResponseSchema.parse(
      await (await call("GET", "/internal/stats")).json(),
    );

    const response = await call(
      "POST",
      `/internal/rooms/${target.roomId}/evict`,
    );
    assert.equal(response.status, 200);
    assert.deepEqual(internalEvictResponseSchema.parse(await response.json()), {
      evicted: 2,
    });
    for (const client of [a, b]) {
      assert.deepEqual(await client.closed, {
        code: 4004,
        reason: "room deleted",
      });
    }
    assert.equal(realtime.actors.get(target.roomId), undefined);
    assert.ok(realtime.actors.get(other.roomId));
    assert.equal(bystander.ws.readyState, bystander.ws.OPEN);

    const afterStats = internalStatsResponseSchema.parse(
      await (await call("GET", "/internal/stats")).json(),
    );
    assert.deepEqual(afterStats, {
      openRooms: before.openRooms - 1,
      connections: before.connections - 2,
    });
  });

  test("ignores unknown rooms and rejects invalid ids", async () => {
    const unknown = await call("POST", `/internal/rooms/${uuid()}/evict`);
    assert.deepEqual(await unknown.json(), { evicted: 0 });
    const invalid = await call("POST", "/internal/rooms/not-a-uuid/evict");
    assert.equal(invalid.status, 400);
  });

  test("the api client evicts rooms and reads stats over HTTP", async () => {
    const client = createHttpRealtimeAdmin({
      realtimeInternalUrl: realtime.url,
      internalToken,
    });
    const room = await api.createRoom();
    const member = await join(room.roomId, room.editCode);
    const stats = await client.stats();
    assert.ok(stats && stats.connections >= 1);
    assert.equal(await client.evictRoom(room.roomId), true);
    assert.equal((await member.closed).code, 4004);

    const unreachable = createHttpRealtimeAdmin({
      realtimeInternalUrl: realtime.url,
      internalToken: "wrong",
      retryDelaysMs: [1],
    });
    const warn = console.warn;
    console.warn = () => {};
    try {
      assert.equal(await unreachable.evictRoom(room.roomId), false);
      assert.equal(await unreachable.stats(), null);
    } finally {
      console.warn = warn;
    }
  });
});
