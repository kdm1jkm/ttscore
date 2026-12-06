import assert from "node:assert/strict";
import { after, before, describe, test } from "node:test";
import { roomServerMessageSchema } from "@ttscore/protocol/ws/server";
import {
  type ApiHandle,
  type Frame,
  startApi,
  startRealtime,
  TestClient,
  uuid,
} from "./helpers.ts";

type Realtime = Awaited<ReturnType<typeof startRealtime>>;

describe("keyframe / delta codec", () => {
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

  async function setup(options: Parameters<typeof startRealtime>[1] = {}) {
    const realtime = await startRealtime(api, options);
    servers.push(realtime);
    const room = await api.createRoom();
    const matchId = (await api.bootstrap(room.editCode)).state.matches[0].id;
    return { realtime, room, matchId };
  }

  async function connect(realtime: Realtime, roomId: string) {
    const client = await TestClient.connect(
      realtime.url,
      `/rt/rooms/${roomId}`,
    );
    clients.push(client);
    return client;
  }

  /** hello 이후 받은 sequenced frame(key/d)만 돌려준다. presence 스냅샷/keyframe까지 기다린다. */
  async function helloFrames(
    client: TestClient,
    code: string,
    resume?: { epoch: string; seq: number },
  ) {
    const since = client.mark();
    await client.hello(code, resume ? { resume } : {});
    await client.waitFor(
      (frame) => frame.t === "key" || (frame.t === "presence" && frame.joined),
      { since },
    );
    return client.messages
      .slice(since)
      .filter((frame: Frame) => frame.t === "key" || frame.t === "d");
  }

  let turn = 0;
  /** A/B를 번갈아 올려 세트가 끝나지 않게(듀스) 한다. live delta만 만든다. */
  async function point(client: TestClient, matchId: string, delta = 1) {
    const opId = uuid();
    const player = turn++ % 2 === 0 ? "A" : "B";
    const since = client.mark();
    client.send({
      t: "point",
      opId,
      matchId,
      changes: [{ setIndex: 0, player, delta }],
    });
    const ack = await client.waitFor(
      (frame) => frame.t === "ack" && frame.ref === opId,
      { since },
    );
    assert.equal(typeof ack.seq, "number", "live ack");
    return ack.seq as number;
  }

  test("resume with matching epoch replays only missed deltas", async () => {
    const { realtime, room, matchId } = await setup();
    const writer = await connect(realtime, room.roomId);
    const initial = await helloFrames(writer, room.editCode);
    assert.equal(initial.length, 1);
    assert.equal(initial[0].t, "key");
    assert.equal(initial[0].seq, 0);
    roomServerMessageSchema.parse(initial[0]);

    await point(writer, matchId);
    await point(writer, matchId);
    const reader = await connect(realtime, room.roomId);
    const [key] = await helloFrames(reader, room.viewCode);
    assert.equal(key.seq, 2);
    const resume = { epoch: key.epoch as string, seq: 2 };
    await reader.close();

    await point(writer, matchId);
    const last = await point(writer, matchId);
    assert.equal(last, 4);

    const back = await connect(realtime, room.roomId);
    const replay = await helloFrames(back, room.viewCode, resume);
    assert.deepEqual(
      replay.map((frame: Frame) => `${frame.t}:${frame.seq}`),
      ["d:3", "d:4"],
    );
    const original = writer.messages.find(
      (frame: Frame) => frame.t === "d" && frame.seq === 4,
    );
    assert.deepEqual(replay[1], original);

    // 이미 최신이면 아무 sequenced frame도 받지 않는다.
    const current = await connect(realtime, room.roomId);
    const none = await helloFrames(current, room.viewCode, {
      epoch: key.epoch,
      seq: 4,
    });
    assert.deepEqual(none, []);

    // 다른 epoch(서버 재시작)나 미래 seq는 keyframe을 받는다.
    const stranger = await connect(realtime, room.roomId);
    const otherEpoch = await helloFrames(stranger, room.viewCode, {
      epoch: uuid(),
      seq: 3,
    });
    assert.deepEqual(
      otherEpoch.map((frame: Frame) => `${frame.t}:${frame.seq}`),
      ["key:4"],
    );
    const future = await connect(realtime, room.roomId);
    const ahead = await helloFrames(future, room.viewCode, {
      epoch: key.epoch,
      seq: 99,
    });
    assert.deepEqual(
      ahead.map((frame: Frame) => `${frame.t}:${frame.seq}`),
      ["key:4"],
    );
  });

  test("reconnect after a server restart receives a keyframe", async () => {
    const { realtime, room, matchId } = await setup();
    const client = await connect(realtime, room.roomId);
    await helloFrames(client, room.editCode);
    await point(client, matchId, 3);
    const resume = client.position();
    await realtime.shutdown();
    assert.equal((await client.closed).code, 4012);

    const restarted = await startRealtime(api);
    servers.push(restarted);
    const again = await connect(restarted, room.roomId);
    const frames = await helloFrames(again, room.editCode, resume);
    assert.equal(frames.length, 1);
    assert.equal(frames[0].t, "key");
    assert.notEqual(frames[0].epoch, resume?.epoch);
    assert.equal(frames[0].seq, 0);
  });

  test("resync replays covered small gaps and keyframes large or evicted ones", async () => {
    const { realtime, room, matchId } = await setup({
      ring: { maxEntries: 30 },
    });
    const client = await connect(realtime, room.roomId);
    const [key] = await helloFrames(client, room.editCode);
    const keyBytes = JSON.stringify(key).length;

    let seq = 0;
    for (let index = 0; index < 3; index += 1)
      seq = await point(client, matchId);

    let since = client.mark();
    client.send({ t: "resync", fromSeq: seq - 2 });
    await client.waitFor((frame) => frame.t === "d" && frame.seq === seq, {
      since,
    });
    assert.deepEqual(
      client.messages
        .slice(since)
        .filter((frame: Frame) => frame.t === "d" || frame.t === "key")
        .map((frame: Frame) => `${frame.t}:${frame.seq}`),
      [`d:${seq - 1}`, `d:${seq}`],
    );

    // 남아 있지만 delta 합이 keyframe보다 크면 keyframe을 보낸다.
    const startSeq = seq;
    let deltaBytes = 0;
    while (deltaBytes <= keyBytes * 1.5) {
      const mark = client.mark();
      seq = await point(client, matchId);
      const frame = client.messages
        .slice(mark)
        .find((entry: Frame) => entry.t === "d" && entry.seq === seq);
      deltaBytes += JSON.stringify(frame).length;
    }
    assert.ok(seq - startSeq < 30, "the gap is still inside the ring");
    since = client.mark();
    client.send({ t: "resync", fromSeq: startSeq });
    const large = await client.waitFor(
      (frame) => frame.t === "key" || frame.t === "d",
      { since },
    );
    assert.equal(large.t, "key");
    assert.equal(large.seq, seq);

    // ring에서 밀려난 구간도 keyframe으로 복구한다.
    for (let index = 0; index < 31; index += 1) {
      seq = await point(client, matchId);
    }
    since = client.mark();
    client.send({ t: "resync", fromSeq: seq - 30 });
    const evicted = await client.waitFor(
      (frame) => frame.t === "key" || frame.t === "d",
      { since },
    );
    assert.equal(evicted.t, "key");
    assert.equal(evicted.seq, seq);
  });

  test("periodic keyframe after KEYFRAME_EVERY deltas", async () => {
    const { realtime, room, matchId } = await setup({ keyframeEvery: 3 });
    const client = await connect(realtime, room.roomId);
    await helloFrames(client, room.editCode);
    const since = client.mark();
    await point(client, matchId);
    await point(client, matchId);
    const third = await point(client, matchId);
    const key = await client.waitFor((frame) => frame.t === "key", { since });
    assert.equal(key.seq, third, "periodic keyframe does not consume a seq");
    const sequenced = client.messages
      .slice(since)
      .filter((frame: Frame) => frame.t === "d" || frame.t === "key")
      .map((frame: Frame) => `${frame.t}:${frame.seq}`);
    assert.deepEqual(sequenced, [
      `d:${third - 2}`,
      `d:${third - 1}`,
      `d:${third}`,
      `key:${third}`,
    ]);
    roomServerMessageSchema.parse(key);
  });

  test("an oversized delta is replaced by a sequenced keyframe", async () => {
    const realtime = await startRealtime(api);
    servers.push(realtime);
    const room = await api.createRoom({ kind: "blank", name: "큰 방" });
    const client = await connect(realtime, room.roomId);
    const [initial] = await helloFrames(client, room.editCode);
    assert.equal(initial.state.room.phase, "setup");

    for (let index = 0; index < 8; index += 1) {
      const cmdId = uuid();
      const since = client.mark();
      client.send({
        t: "cmd",
        cmdId,
        cmd: { type: "member.add", displayName: `선수 ${index + 1}` },
      });
      const ack = await client.waitFor(
        (frame) =>
          (frame.t === "ack" || frame.t === "nack") && frame.ref === cmdId,
        { since },
      );
      assert.equal(ack.t, "ack", JSON.stringify(ack));
    }
    const before = client.position();
    const cmdId = uuid();
    const since = client.mark();
    client.send({ t: "cmd", cmdId, cmd: { type: "schedule.generate" } });
    const ack = await client.waitFor(
      (frame) => frame.t === "ack" && frame.ref === cmdId,
      { since },
    );
    const frames = client.messages
      .slice(since)
      .filter((frame: Frame) => frame.t === "d" || frame.t === "key");
    assert.equal(frames.length, 1);
    assert.equal(frames[0].t, "key");
    assert.equal(frames[0].seq, (before?.seq ?? 0) + 1);
    assert.equal(frames[0].state.matches.length, 28);
    assert.equal(frames[0].revision, ack.revision);

    // keyframe으로 대체된 seq는 delta로 재생할 수 없다.
    const replay = client.mark();
    client.send({ t: "resync", fromSeq: before?.seq ?? 0 });
    const recovered = await client.waitFor(
      (frame) => frame.t === "key" || frame.t === "d",
      { since: replay },
    );
    assert.equal(recovered.t, "key");
  });
});
