import assert from "node:assert/strict";
import { after, before, describe, test } from "node:test";
import { createBrowserUuidV7String } from "@ttscore/domain/lib/uuid-v7";
import { roomServerMessageSchema } from "@ttscore/protocol/ws/server";
import { nextMonotonicEpoch } from "../src/room/actor.ts";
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

  test("a winning point and later slots are durable before debounce and safe to replay after restart", async () => {
    const room = await api.createRoom();
    const matchId = (await api.bootstrap(room.editCode)).state.matches[0].id;
    const first = await startRealtime(api, {
      liveFlushDebounceMs: 60_000,
      liveFlushMaxWaitMs: 60_000,
    });
    const last = {
      t: "point",
      matchId,
      opId: uuid(),
      changes: [{ setIndex: 1, player: "A", delta: 11 }],
    };
    try {
      const { client } = await join(first, room.roomId, room.editCode);
      await client.waitFor((f) => f.t === "key");
      const start = client.mark();
      client.send({
        t: "point",
        opId: uuid(),
        matchId,
        changes: [
          { setIndex: 2, player: "B", delta: 5 },
          { setIndex: 0, player: "A", delta: 11 },
        ],
      });
      await client.waitFor((f) => f.t === "d" && f.d.k === "durable", {
        since: start,
      });
      const saved = (await api.bootstrap(room.editCode)).state.matches[0];
      assert.equal(saved.draft?.sets[2]?.playerBScore, 5);
      const end = client.mark();
      client.send(last);
      await client.waitFor((f) => f.t === "d" && f.d.k === "durable", {
        since: end,
      });
    } finally {
      await first.shutdown();
    }
    const second = await startRealtime(api);
    try {
      const { client } = await join(second, room.roomId, room.editCode);
      const key = await client.waitFor((f) => f.t === "key");
      assert.equal(key.state.matches[0].remainingSets[0].playerBScore, 5);
      client.send(last);
      const reply = await client.waitFor((f) => f.ref === last.opId);
      assert.equal(reply.t, "ack");
      const after = await api.bootstrap(room.editCode);
      assert.equal(after.revision, key.revision);
      assert.deepEqual(after.state.matches[0], key.state.matches[0]);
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

  test("nextMonotonicEpoch always advances past same-ms, clock-rollback, and custom epochs", () => {
    const futureMs = Date.now() + 60_000;
    const futureUuid = createBrowserUuidV7String(new Date(futureMs));
    const rolledBack = nextMonotonicEpoch(futureUuid, futureMs - 30_000);
    assert.ok(rolledBack > futureUuid, "must advance past future UUIDv7");

    const sameMs = nextMonotonicEpoch(futureUuid, futureMs);
    assert.ok(sameMs > futureUuid, "must advance past same-ms UUIDv7");

    const custom = nextMonotonicEpoch("epoch-z", Date.now());
    assert.ok(custom > "epoch-z", "must advance past arbitrary non-UUIDv7");
    assert.ok(custom.length <= 64);
  });

  test("live write-behind recovers when L1 holds a future liveEpoch before startup or mid-flight", async () => {
    const room = await api.createRoom();
    const matchId = (await api.bootstrap(room.editCode)).state.matches[0].id;
    // 기동 전 L1에 미래 시각의 liveEpoch가 기록돼 있는 시계 역행 상황을 재현한다.
    const futureEpoch = createBrowserUuidV7String(
      new Date(Date.now() + 300_000),
    );
    const seeded = await fetch(
      `${api.url}/internal/rooms/${room.roomId}/live`,
      {
        method: "PUT",
        headers: {
          authorization: "Bearer test-internal-token",
          "content-type": "application/json",
        },
        body: JSON.stringify({
          epoch: futureEpoch,
          liveVersion: 1,
          matches: [
            {
              matchId,
              activeSetIndex: 0,
              cells: [{ setIndex: 0, aRaw: 1, bRaw: 0 }],
              recentOpIds: [],
            },
          ],
        }),
      },
    );
    assert.equal(seeded.status, 200);

    const realtime = await startRealtime(api, {
      liveFlushDebounceMs: 30,
      liveFlushMaxWaitMs: 80,
      liveFlushSafetyMs: 40,
    });
    try {
      const { client, welcome } = await join(
        realtime,
        room.roomId,
        room.editCode,
      );
      await client.waitFor((frame) => frame.t === "key");
      assert.ok(
        welcome.epoch > futureEpoch,
        "actor epoch must surpass hydrated future liveEpoch",
      );

      // 기동 중 외부에서 더 큰 liveEpoch가 기록되어 applied:false가 발생해도 복구해야 한다.
      const midFlightFuture = createBrowserUuidV7String(
        new Date(Date.now() + 600_000),
      );
      const injected = await fetch(
        `${api.url}/internal/rooms/${room.roomId}/live`,
        {
          method: "PUT",
          headers: {
            authorization: "Bearer test-internal-token",
            "content-type": "application/json",
          },
          body: JSON.stringify({
            epoch: midFlightFuture,
            liveVersion: 1,
            matches: [
              {
                matchId,
                activeSetIndex: 0,
                cells: [{ setIndex: 0, aRaw: 1, bRaw: 0 }],
                recentOpIds: [],
              },
            ],
          }),
        },
      );
      assert.equal(injected.status, 200);

      const opId = uuid();
      client.send({
        t: "point",
        opId,
        matchId,
        changes: [{ setIndex: 0, player: "A", delta: 4 }],
      });
      await eventually(async () => {
        const state = (await api.bootstrap(room.viewCode)).state;
        return state.live[matchId]?.cells[0]?.aRaw === 5 ? true : undefined;
      });
    } finally {
      await realtime.shutdown();
    }
  });
});
