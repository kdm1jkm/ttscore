import assert from "node:assert/strict";
import { after, before, describe, test } from "node:test";
import { roomServerMessageSchema } from "@ttscore/protocol/ws/server";
import {
  type ApiHandle,
  eventually,
  type Frame,
  startApi,
  startRealtime,
  TestClient,
  uuid,
} from "./helpers.ts";

describe("Path B set.commit, restart durability and write-behind", () => {
  let api: ApiHandle;
  const clients: TestClient[] = [];

  before(async () => {
    api = await startApi();
  });

  after(async () => {
    await Promise.all(clients.map((client) => client.close()));
    await api.close();
  });

  async function join(
    realtime: { url: string },
    roomId: string,
    code: string,
    extra: Record<string, unknown> = {},
  ) {
    const client = await TestClient.connect(
      realtime.url,
      `/rt/rooms/${roomId}`,
    );
    clients.push(client);
    const welcome = await client.hello(code, extra);
    return { client, welcome };
  }

  test("11:0 commits set 0 to SQLite and survives a realtime restart", async () => {
    const room = await api.createRoom();
    const matchId = (await api.bootstrap(room.editCode)).state.matches[0].id;
    const first = await startRealtime(api);
    const { client, welcome } = await join(first, room.roomId, room.editCode);
    await client.waitFor((frame) => frame.t === "key");

    const since = client.mark();
    const opId = uuid();
    client.send({
      t: "point",
      opId,
      matchId,
      changes: [{ setIndex: 0, player: "A", delta: 11 }],
    });
    const live = await client.waitFor(
      (frame) => frame.t === "d" && frame.d.opId === opId,
      { since },
    );
    assert.equal(live.d.committedSetCount, 1, "optimistic commit boundary");
    assert.equal(live.d.activeSetIndex, 1);
    const durable = await client.waitFor(
      (frame) => frame.t === "d" && frame.d.k === "durable",
      { since },
    );
    roomServerMessageSchema.parse(durable);
    const updated = durable.d.changes[0];
    assert.equal(updated.kind, "match.updated");
    assert.equal(updated.match.status, "in_progress");
    assert.equal(updated.match.draft.sets[0].playerAScore, 11);

    const stored = await api.bootstrap(room.editCode);
    const storedMatch = stored.state.matches[0];
    assert.equal(storedMatch.status, "in_progress");
    assert.equal(storedMatch.draft?.sets[0].playerAScore, 11);
    assert.equal(storedMatch.draft?.sets[0].playerBScore, 0);
    const server = storedMatch.draft?.sets[0].initialServer;
    assert.ok(server === "A" || server === "B");

    const resume = client.position();
    await first.shutdown();
    assert.equal((await client.closed).code, 4012);

    const second = await startRealtime(api);
    try {
      const rejoined = await join(second, room.roomId, room.editCode, {
        resume,
      });
      assert.notEqual(rejoined.welcome.epoch, welcome.epoch);
      assert.ok(
        rejoined.welcome.epoch > welcome.epoch,
        "epochs are time-sortable",
      );
      const key = await rejoined.client.waitFor((frame) => frame.t === "key");
      roomServerMessageSchema.parse(key);
      assert.equal(key.epoch, rejoined.welcome.epoch);
      const restored = key.state.matches[0];
      assert.equal(restored.status, "in_progress");
      assert.deepEqual(restored.draft.sets[0], {
        initialServer: server,
        playerAScore: 11,
        playerBScore: 0,
      });
    } finally {
      await second.shutdown();
    }
  });

  test("in-progress points are flushed to L1 after the debounce window", async () => {
    const room = await api.createRoom();
    const matchId = (await api.bootstrap(room.editCode)).state.matches[0].id;
    const realtime = await startRealtime(api, {
      liveFlushDebounceMs: 50,
      liveFlushMaxWaitMs: 200,
    });
    try {
      const { client } = await join(realtime, room.roomId, room.editCode);
      await client.waitFor((frame) => frame.t === "key");
      for (const [player, delta] of [
        ["A", 3],
        ["B", 2],
        ["A", 1],
      ] as const) {
        client.send({
          t: "point",
          opId: uuid(),
          matchId,
          changes: [{ setIndex: 0, player, delta }],
        });
      }
      await eventually(async () => {
        const state = (await api.bootstrap(room.viewCode)).state;
        const live = state.live[matchId];
        const cell = live?.cells.find((entry) => entry.setIndex === 0);
        return cell?.aRaw === 4 && cell.bRaw === 2 ? true : undefined;
      });
      const stored = await api.bootstrap(room.viewCode);
      assert.equal(stored.state.matches[0].status, "in_progress");
      assert.equal(stored.state.matches[0].draft?.sets[0].playerAScore, 4);
      assert.equal(stored.liveVersion, 3);

      // 적용된 op id도 기록되어 재시작 뒤 같은 op 재전송을 막는다.
      const rows = api.database.sqlite
        .prepare(
          "SELECT recent_op_ids_json AS ids FROM match_live WHERE match_id = ?",
        )
        .get(matchId) as { ids: string };
      assert.equal(JSON.parse(rows.ids).length, 3);
    } finally {
      await realtime.shutdown();
    }
  });

  test("idle actors flush and unload after the TTL", async () => {
    const room = await api.createRoom();
    const matchId = (await api.bootstrap(room.editCode)).state.matches[0].id;
    const realtime = await startRealtime(api, {
      actorIdleTtlMs: 50,
      liveFlushDebounceMs: 60_000,
      liveFlushMaxWaitMs: 60_000,
    });
    try {
      const { client } = await join(realtime, room.roomId, room.editCode);
      await client.waitFor((frame) => frame.t === "key");
      const opId = uuid();
      const since = client.mark();
      client.send({
        t: "point",
        opId,
        matchId,
        changes: [{ setIndex: 0, player: "A", delta: 5 }],
      });
      await client.waitFor(
        (frame: Frame) => frame.t === "ack" && frame.ref === opId,
        { since },
      );
      assert.equal(realtime.actors.size, 1);
      await client.close();
      await eventually(() => (realtime.actors.size === 0 ? true : undefined));
      const state = (await api.bootstrap(room.viewCode)).state;
      assert.equal(state.live[matchId]?.cells[0]?.aRaw, 5);
    } finally {
      await realtime.shutdown();
    }
  });

  test("shutdown flushes dirty live state before closing", async () => {
    const room = await api.createRoom();
    const matchId = (await api.bootstrap(room.editCode)).state.matches[0].id;
    const realtime = await startRealtime(api, {
      liveFlushDebounceMs: 60_000,
      liveFlushMaxWaitMs: 60_000,
    });
    const { client } = await join(realtime, room.roomId, room.editCode);
    await client.waitFor((frame) => frame.t === "key");
    const opId = uuid();
    const since = client.mark();
    client.send({
      t: "point",
      opId,
      matchId,
      changes: [{ setIndex: 0, player: "B", delta: 7 }],
    });
    await client.waitFor(
      (frame: Frame) => frame.t === "ack" && frame.ref === opId,
      {
        since,
      },
    );
    await realtime.shutdown();
    const state = (await api.bootstrap(room.viewCode)).state;
    assert.equal(state.live[matchId]?.cells[0]?.bRaw, 7);
  });
});
