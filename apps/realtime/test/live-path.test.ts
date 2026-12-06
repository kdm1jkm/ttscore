import assert from "node:assert/strict";
import { after, before, describe, test } from "node:test";
import { roomServerMessageSchema } from "@ttscore/protocol/ws/server";
import {
  type ApiHandle,
  type Frame,
  mirrorLive,
  startApi,
  startRealtime,
  TestClient,
  uuid,
} from "./helpers.ts";

describe("Path A live lane", () => {
  let api: ApiHandle;
  let realtime: Awaited<ReturnType<typeof startRealtime>>;
  let room: { editCode: string; viewCode: string; roomId: string };
  let matchId: string;
  const clients: TestClient[] = [];

  before(async () => {
    api = await startApi();
    realtime = await startRealtime(api);
    room = await api.createRoom();
    matchId = (await api.bootstrap(room.editCode)).state.matches[0].id;
  });

  after(async () => {
    await Promise.all(clients.map((client) => client.close()));
    await realtime.shutdown();
    await api.close();
  });

  async function join(code: string) {
    const client = await TestClient.connect(
      realtime.url,
      `/rt/rooms/${room.roomId}`,
    );
    clients.push(client);
    const welcome = await client.hello(code);
    await client.waitFor((frame) => frame.t === "key");
    return { client, welcome };
  }

  test("concurrent edits converge on every client quickly", async () => {
    const edit1 = await join(room.editCode);
    const edit2 = await join(room.editCode);
    const view = await join(room.viewCode);
    assert.equal(edit1.welcome.access, "edit");
    assert.equal(view.welcome.access, "view");
    assert.equal(edit1.welcome.epoch, view.welcome.epoch);

    const all = [edit1.client, edit2.client, view.client];
    const marks = all.map((client) => client.mark());
    const opIds: string[] = [];
    const sentAt = performance.now();
    for (let index = 0; index < 5; index += 1) {
      for (const [sender, player] of [
        [edit1.client, "A"],
        [edit2.client, "B"],
      ] as const) {
        const opId = uuid();
        opIds.push(opId);
        sender.send({
          t: "point",
          opId,
          matchId,
          changes: [{ setIndex: 0, player, delta: 1 }],
        });
      }
    }

    await Promise.all(
      all.map((client, index) =>
        Promise.all(
          opIds.map((opId) =>
            client.waitFor(
              (frame) => frame.t === "d" && frame.d.opId === opId,
              {
                since: marks[index],
              },
            ),
          ),
        ),
      ),
    );
    for (const [index, client] of all.entries()) {
      const deltas = client.messages
        .slice(marks[index])
        .map((frame, offset) => ({
          frame,
          at: client.receivedAt[marks[index] + offset],
        }))
        .filter(({ frame }) => frame.t === "d");
      assert.equal(deltas.length, 10);
      // 모든 frame은 protocol schema를 strict하게 통과하고 seq는 빈틈없이 이어진다.
      for (const { frame } of deltas) roomServerMessageSchema.parse(frame);
      const seqs = deltas.map(({ frame }) => frame.seq);
      assert.deepEqual(
        seqs,
        seqs.map((_, offset) => seqs[0] + offset),
      );
      const latest = Math.max(...deltas.map(({ at }) => at));
      assert.ok(latest - sentAt < 150, `deltas took ${latest - sentAt}ms`);
    }

    const mirrors = all.map((client) => mirrorLive(client.messages));
    assert.deepEqual(mirrors[0], mirrors[1]);
    assert.deepEqual(mirrors[0], mirrors[2]);
    const cell = mirrors[0][matchId].cells[0];
    assert.equal(cell.a, 5);
    assert.equal(cell.b, 5);
    assert.ok(cell.s === "A" || cell.s === "B", "initial server assigned");

    // 각 송신자는 자기 op마다 ack{ref, seq}를 받는다.
    for (const sender of [edit1.client, edit2.client]) {
      const acks = sender.messages.filter(
        (frame: Frame) => frame.t === "ack" && opIds.includes(frame.ref),
      );
      assert.equal(acks.length, 5);
      for (const ack of acks) assert.equal(typeof ack.seq, "number");
    }
  });

  test("duplicate opId is acknowledged without re-applying", async () => {
    const { client } = await join(room.editCode);
    const opId = uuid();
    const point = {
      t: "point",
      opId,
      matchId,
      changes: [{ setIndex: 0, player: "A", delta: 1 }],
    };
    const since = client.mark();
    client.send(point);
    const first = await client.waitFor(
      (frame) => frame.t === "ack" && frame.ref === opId,
      { since },
    );
    const again = client.mark();
    client.send(point);
    const second = await client.waitFor(
      (frame) => frame.t === "ack" && frame.ref === opId,
      { since: again },
    );
    assert.equal(second.seq, first.seq);
    assert.equal(
      client.messages.slice(again).filter((frame: Frame) => frame.t === "d")
        .length,
      0,
    );
    assert.equal(mirrorLive(client.messages)[matchId].cells[0].a, 6);
  });

  test("view sockets cannot write", async () => {
    const { client } = await join(room.viewCode);
    const opId = uuid();
    const cmdId = uuid();
    const since = client.mark();
    client.send({
      t: "point",
      opId,
      matchId,
      changes: [{ setIndex: 0, player: "A", delta: 1 }],
    });
    client.send({ t: "cmd", cmdId, cmd: { type: "room.complete" } });
    client.send({
      t: "server",
      opId: uuid(),
      matchId,
      setIndex: 0,
      action: "swap",
    });
    const pointNack = await client.waitFor(
      (frame) => frame.t === "nack" && frame.ref === opId,
      { since },
    );
    const cmdNack = await client.waitFor(
      (frame) => frame.t === "nack" && frame.ref === cmdId,
      { since },
    );
    assert.equal(pointNack.code, "read_only");
    assert.equal(cmdNack.code, "read_only");
    assert.equal(pointNack.retryable, false);
  });

  test("ping is answered with pong and serverTime", async () => {
    const { client } = await join(room.viewCode);
    const since = client.mark();
    client.send({ t: "ping", ts: 123 });
    const pong = await client.waitFor((frame) => frame.t === "pong", { since });
    assert.equal(pong.ts, 123);
    assert.equal(typeof pong.serverTime, "number");
  });
});
