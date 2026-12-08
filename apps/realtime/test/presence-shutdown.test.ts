import assert from "node:assert/strict";
import { after, before, describe, test } from "node:test";
import { roomServerMessageSchema } from "@ttscore/protocol/ws/server";
import {
  type ApiHandle,
  delay,
  startApi,
  startRealtime,
  TestClient,
  uuid,
} from "./helpers.ts";

type Realtime = Awaited<ReturnType<typeof startRealtime>>;

describe("presence, protocol guards and graceful shutdown", () => {
  let api: ApiHandle;
  const servers: Realtime[] = [];
  const clients: TestClient[] = [];

  before(async () => {
    api = await startApi({ eventsAndCompetitionsEnabled: true });
  });

  after(async () => {
    await Promise.all(clients.map((client) => client.close()));
    await Promise.all(servers.map((server) => server.shutdown()));
    await api.close();
  });

  async function server(options: Parameters<typeof startRealtime>[1] = {}) {
    const realtime = await startRealtime(api, options);
    servers.push(realtime);
    return realtime;
  }

  async function connect(realtime: Realtime, target: string) {
    const client = await TestClient.connect(realtime.url, target);
    clients.push(client);
    return client;
  }

  test("presence join, update and leave are broadcast and included in keyframes", async () => {
    const realtime = await server();
    const room = await api.createRoom();
    const matchId = (await api.bootstrap(room.editCode)).state.matches[0].id;
    const first = await connect(realtime, `/rt/rooms/${room.roomId}`);
    await first.hello(room.editCode, { presence: { view: "status" } });
    const firstKey = await first.waitFor((frame) => frame.t === "key");
    assert.equal(firstKey.presence.length, 1);
    assert.equal(firstKey.presence[0].view, "status");

    const since = first.mark();
    const second = await connect(realtime, `/rt/rooms/${room.roomId}`);
    const welcome = await second.hello(room.viewCode, {
      presence: { view: "match", matchId },
    });
    const secondKey = await second.waitFor((frame) => frame.t === "key");
    assert.equal(secondKey.presence.length, 2);
    const joined = await first.waitFor(
      (frame) => frame.t === "presence" && frame.joined,
      { since },
    );
    roomServerMessageSchema.parse(joined);
    assert.equal(joined.joined[0].connId, welcome.connId);
    assert.equal(joined.joined[0].access, "view");
    assert.equal(joined.joined[0].matchId, matchId);

    second.send({ t: "presence", view: "matches" });
    const updated = await first.waitFor(
      (frame) => frame.t === "presence" && frame.updated,
      { since },
    );
    assert.equal(updated.updated[0].view, "matches");
    assert.equal(updated.updated[0].matchId, undefined);

    await second.close();
    const left = await first.waitFor(
      (frame) => frame.t === "presence" && frame.left,
      { since },
    );
    assert.deepEqual(left.left, [welcome.connId]);
  });

  test("shutdown announces a restart and closes sockets with 4012", async () => {
    const realtime = await server();
    const room = await api.createRoom();
    const event = (await api.request("POST", "/api/events", { name: "행사" }))
      .body;
    const roomClient = await connect(realtime, `/rt/rooms/${room.roomId}`);
    await roomClient.hello(room.editCode);
    await roomClient.waitFor((frame) => frame.t === "key");
    const channel = await connect(realtime, `/rt/events/${event.eventId}`);
    const since = channel.mark();
    channel.send({ t: "hello", v: 1, code: event.viewCode });
    await channel.waitFor((frame) => frame.t === "welcome", { since });

    const health = await (await fetch(`${realtime.url}/health`)).json();
    assert.deepEqual(health, { status: "ok", actors: 1, sockets: 2 });

    const mark = roomClient.mark();
    await realtime.shutdown();
    const notice = await roomClient.waitFor((frame) => frame.t === "notice", {
      since: mark,
    });
    assert.equal(notice.code, "server-restarting");
    assert.equal((await roomClient.closed).code, 4012);
    assert.equal((await channel.closed).code, 4012);
    await assert.rejects(
      TestClient.connect(realtime.url, `/rt/rooms/${room.roomId}`),
    );
  });

  test("rejects unknown paths, missing subprotocol and bad access codes", async () => {
    const realtime = await server();
    const room = await api.createRoom();
    const other = await api.createRoom();
    await assert.rejects(
      TestClient.connect(realtime.url, "/rt/unknown/x"),
      /404/,
    );
    await assert.rejects(
      TestClient.connect(realtime.url, `/rt/rooms/${room.roomId}`, "other.v1"),
      /400/,
    );

    const unknown = await connect(realtime, `/rt/rooms/${room.roomId}`);
    unknown.send({
      t: "hello",
      v: 1,
      code: "A".repeat(22),
      clientId: uuid(),
    });
    assert.equal((await unknown.closed).code, 4001);

    const mismatch = await connect(realtime, `/rt/rooms/${room.roomId}`);
    mismatch.send({ t: "hello", v: 1, code: other.editCode, clientId: uuid() });
    assert.equal((await mismatch.closed).code, 4003);

    const early = await connect(realtime, `/rt/rooms/${room.roomId}`);
    early.send({ t: "resync", fromSeq: 0 });
    assert.equal((await early.closed).code, 4000);

    const notify = await fetch(`${realtime.url}/internal/notify`, {
      method: "POST",
      headers: {
        authorization: "Bearer wrong",
        "content-type": "application/json",
      },
      body: "{}",
    });
    assert.equal(notify.status, 401);
    const missing = await fetch(`${realtime.url}/nope`);
    assert.equal(missing.status, 404);
    await missing.body?.cancel();
    await notify.body?.cancel();
  });

  test("bad frames are nacked and too many close the socket with 4000", async () => {
    const realtime = await server();
    const room = await api.createRoom();
    const client = await connect(realtime, `/rt/rooms/${room.roomId}`);
    await client.hello(room.editCode);
    await client.waitFor((frame) => frame.t === "key");
    const since = client.mark();
    client.ws.send("not json");
    const nack = await client.waitFor((frame) => frame.t === "nack", { since });
    assert.equal(nack.code, "validation");
    for (let index = 0; index < 20; index += 1) {
      client.send({ t: "point", opId: "bad" });
    }
    assert.equal((await client.closed).code, 4000);
  });

  test("rate limits point bursts and per-IP sockets", async () => {
    const realtime = await server({
      limits: { point: { rate: 1, burst: 2 } },
      maxSocketsPerIp: 2,
    });
    const room = await api.createRoom();
    const matchId = (await api.bootstrap(room.editCode)).state.matches[0].id;
    const client = await connect(realtime, `/rt/rooms/${room.roomId}`);
    await client.hello(room.editCode);
    await client.waitFor((frame) => frame.t === "key");
    const since = client.mark();
    const opIds = [uuid(), uuid(), uuid()];
    for (const opId of opIds) {
      client.send({
        t: "point",
        opId,
        matchId,
        changes: [{ setIndex: 0, player: "A", delta: 1 }],
      });
    }
    const limited = await client.waitFor(
      (frame) => frame.t === "nack" && frame.ref === opIds[2],
      { since },
    );
    assert.equal(limited.code, "rate_limited");
    assert.equal(limited.retryable, true);

    await connect(realtime, `/rt/rooms/${room.roomId}`);
    await assert.rejects(
      TestClient.connect(realtime.url, `/rt/rooms/${room.roomId}`),
      /429/,
    );
    await delay(10);
  });
});
