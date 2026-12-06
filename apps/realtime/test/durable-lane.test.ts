import assert from "node:assert/strict";
import { after, before, describe, test } from "node:test";
import { type ApiClient, createApiClient } from "../src/api-client.ts";
import {
  type ApiHandle,
  type Frame,
  internalToken,
  startApi,
  startRealtime,
  TestClient,
  uuid,
} from "./helpers.ts";

type Realtime = Awaited<ReturnType<typeof startRealtime>>;

describe("durable lane failure handling", () => {
  let api: ApiHandle;
  const servers: Realtime[] = [];
  const clients: TestClient[] = [];

  before(async () => {
    api = await startApi();
  });

  after(async () => {
    await Promise.all(clients.map((client) => client.close()));
    await Promise.all(servers.map((server) => server.shutdown()));
    await api.close();
  });

  /** executeRoomCommand가 failures만큼 일시 실패하는 L1 클라이언트. */
  function flakyApi(state: { failures: number; calls: number }): ApiClient {
    const real = createApiClient(api.url, internalToken);
    return {
      ...real,
      async executeRoomCommand(roomId, body) {
        state.calls += 1;
        if (state.failures > 0) {
          state.failures -= 1;
          return { ok: false, kind: "transient", status: 503, message: "down" };
        }
        return real.executeRoomCommand(roomId, body);
      },
    };
  }

  async function join(realtime: Realtime, roomId: string, code: string) {
    const client = await TestClient.connect(
      realtime.url,
      `/rt/rooms/${roomId}`,
    );
    clients.push(client);
    await client.hello(code);
    await client.waitFor((frame) => frame.t === "key");
    return client;
  }

  async function command(client: TestClient, cmd: Frame) {
    const cmdId = uuid();
    const since = client.mark();
    client.send({ t: "cmd", cmdId, cmd });
    const reply = await client.waitFor(
      (frame) =>
        (frame.t === "ack" || frame.t === "nack") && frame.ref === cmdId,
      { since },
    );
    return { reply, since, cmdId };
  }

  test("409 conflict re-hydrates, sends a sequenced keyframe and retries once", async () => {
    const realtime = await startRealtime(api);
    servers.push(realtime);
    const room = await api.createRoom({ kind: "blank", name: "충돌" });
    const client = await join(realtime, room.roomId, room.editCode);
    const before = client.position();

    // actor 모르게 L1 revision을 올린다.
    const external = createApiClient(api.url, internalToken);
    const direct = await external.executeRoomCommand(room.roomId, {
      commandId: uuid(),
      expectedRevision: 1,
      command: { type: "member.add", displayName: "외부" },
    });
    assert.ok(direct.ok);

    const { reply, since } = await command(client, {
      type: "member.add",
      displayName: "내부",
    });
    assert.equal(reply.t, "ack");
    assert.equal(reply.revision, 3);
    const key = await client.waitFor((frame) => frame.t === "key", { since });
    assert.equal(key.seq, (before?.seq ?? 0) + 1);
    assert.equal(key.revision, 2);
    assert.deepEqual(
      key.state.members.map((member: Frame) => member.displayName),
      ["외부"],
    );
    const durable = await client.waitFor(
      (frame) => frame.t === "d" && frame.d.k === "durable",
      { since },
    );
    assert.equal(durable.seq, key.seq + 1);
    assert.equal(durable.d.changes[0].member.displayName, "내부");
  });

  test("transient failures retry with the same commandId, then nack retryable", async () => {
    const state = { failures: 2, calls: 0 };
    const realtime = await startRealtime(api, { api: flakyApi(state) });
    servers.push(realtime);
    const room = await api.createRoom({ kind: "blank", name: "재시도" });
    const client = await join(realtime, room.roomId, room.editCode);

    const ok = await command(client, { type: "member.add", displayName: "가" });
    assert.equal(ok.reply.t, "ack");
    assert.equal(state.calls, 3);

    state.failures = 10;
    state.calls = 0;
    const failed = await command(client, {
      type: "member.add",
      displayName: "나",
    });
    assert.equal(failed.reply.t, "nack");
    assert.equal(failed.reply.retryable, true);
    assert.equal(state.calls, 4, "first attempt + 3 retries");
  });

  test("internal set.commit keeps retrying and announces durable-delayed", async () => {
    const state = { failures: 6, calls: 0 };
    const realtime = await startRealtime(api, {
      api: flakyApi(state),
      delayedRetryMs: 30,
    });
    servers.push(realtime);
    const room = await api.createRoom();
    const matchId = (await api.bootstrap(room.editCode)).state.matches[0].id;
    const client = await join(realtime, room.roomId, room.editCode);
    const since = client.mark();
    client.send({
      t: "point",
      opId: uuid(),
      matchId,
      changes: [{ setIndex: 0, player: "B", delta: 11 }],
    });
    const notice = await client.waitFor((frame) => frame.t === "notice", {
      since,
    });
    assert.equal(notice.code, "durable-delayed");
    const durable = await client.waitFor(
      (frame) => frame.t === "d" && frame.d.k === "durable",
      { since },
    );
    assert.equal(durable.d.changes[0].match.draft.sets[0].playerBScore, 11);
    assert.equal(state.calls, 7);
  });
});
