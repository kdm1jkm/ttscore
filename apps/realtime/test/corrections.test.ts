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

type Realtime = Awaited<ReturnType<typeof startRealtime>>;

describe("server choice, set correction and winner-only rooms", () => {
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
    await client.waitFor((frame) => frame.t === "key");
    return client;
  }

  /** 요청 하나를 보내고 같은 ref의 ack/nack을 기다린다. */
  async function request(client: TestClient, frame: Frame, ref: string) {
    const since = client.mark();
    client.send(frame);
    const reply = await client.waitFor(
      (entry) => (entry.t === "ack" || entry.t === "nack") && entry.ref === ref,
      { since },
    );
    roomServerMessageSchema.parse(reply);
    return { reply, since };
  }

  function sendPoint(
    client: TestClient,
    matchId: string,
    setIndex: number,
    player: "A" | "B",
    delta: number,
  ) {
    const opId = uuid();
    return request(
      client,
      { t: "point", opId, matchId, changes: [{ setIndex, player, delta }] },
      opId,
    );
  }

  /** 세트를 A 11:0으로 끝내고 durable 확정 delta를 기다린다. */
  async function winSet(client: TestClient, matchId: string, setIndex: number) {
    const { since } = await sendPoint(client, matchId, setIndex, "A", 11);
    return client.waitFor(
      (frame) => frame.t === "d" && frame.d.k === "durable",
      { since },
    );
  }

  test("server ensure assigns once and swap flips it", async () => {
    const room = await api.createRoom();
    const matchId = (await api.bootstrap(room.editCode)).state.matches[0].id;
    const client = await join(room.roomId, room.editCode);

    const ensureId = uuid();
    const ensured = await request(
      client,
      { t: "server", opId: ensureId, matchId, setIndex: 0, action: "ensure" },
      ensureId,
    );
    assert.equal(ensured.reply.t, "ack");
    assert.equal(typeof ensured.reply.seq, "number");
    const first = mirrorLive(client.messages)[matchId].cells[0].s;
    assert.ok(first === "A" || first === "B");

    const againId = uuid();
    const again = await request(
      client,
      { t: "server", opId: againId, matchId, setIndex: 0, action: "ensure" },
      againId,
    );
    assert.equal(again.reply.noop, true);

    const swapId = uuid();
    await request(
      client,
      { t: "server", opId: swapId, matchId, setIndex: 0, action: "swap" },
      swapId,
    );
    const swapped = mirrorLive(client.messages)[matchId].cells[0].s;
    assert.equal(swapped, first === "A" ? "B" : "A");

    // 같은 opId 재전송은 다시 뒤집지 않는다.
    await request(
      client,
      { t: "server", opId: swapId, matchId, setIndex: 0, action: "swap" },
      swapId,
    );
    assert.equal(mirrorLive(client.messages)[matchId].cells[0].s, swapped);

    // 점수 입력 세트도 서브가 이미 있으면 그대로 유지된다.
    await sendPoint(client, matchId, 0, "B", 1);
    assert.equal(mirrorLive(client.messages)[matchId].cells[0].s, swapped);
    const stored = await api.bootstrap(room.editCode);
    assert.equal(stored.state.matches[0].status, "scheduled");
  });

  test("correcting the last committed set reopens the match; earlier sets are rejected", async () => {
    const room = await api.createRoom();
    const matchId = (await api.bootstrap(room.editCode)).state.matches[0].id;
    const client = await join(room.roomId, room.editCode);

    await winSet(client, matchId, 0);
    const final = await winSet(client, matchId, 1);
    assert.equal(final.d.changes[0].match.status, "completed");
    assert.equal(
      (await api.bootstrap(room.editCode)).state.matches[0].status,
      "completed",
    );

    // ensure on a finished match is a noop; swap flips the server without reopening.
    const ensureId = uuid();
    const ensure = await request(
      client,
      { t: "server", opId: ensureId, matchId, setIndex: 1, action: "ensure" },
      ensureId,
    );
    assert.equal(ensure.reply.noop, true);
    type StoredSet = {
      playerAScore: number;
      playerBScore: number;
      initialServer?: "A" | "B";
    };
    const storedMatch = async () => {
      const stored = (await api.bootstrap(room.editCode)).state.matches[0];
      return { status: stored.status, sets: stored.sets as StoredSet[] };
    };
    const before = await storedMatch();
    const beforeServer = before.sets[1].initialServer;
    assert.notEqual(before.sets[0].initialServer, beforeServer);
    assert.ok(beforeServer === "A" || beforeServer === "B");
    const swapId = uuid();
    const swap = await request(
      client,
      { t: "server", opId: swapId, matchId, setIndex: 1, action: "swap" },
      swapId,
    );
    assert.equal(swap.reply.t, "ack");
    const swapped = await storedMatch();
    const flipped = beforeServer === "A" ? "B" : "A";
    assert.equal(swapped.status, "completed");
    assert.equal(swapped.sets[1].initialServer, flipped);
    assert.equal(swapped.sets[0].initialServer, beforeServer);
    assert.deepEqual(
      swapped.sets.map((set) => [set.playerAScore, set.playerBScore]),
      before.sets.map((set) => [set.playerAScore, set.playerBScore]),
    );
    // 같은 opId 재전송은 다시 뒤집지 않는다.
    await request(
      client,
      { t: "server", opId: swapId, matchId, setIndex: 1, action: "swap" },
      swapId,
    );
    assert.equal((await storedMatch()).sets[1].initialServer, flipped);

    const earlier = await sendPoint(client, matchId, 0, "A", -2);
    assert.equal(earlier.reply.t, "nack");
    assert.equal(earlier.reply.code, "invalid_correction");
    assert.equal(earlier.reply.retryable, false);

    const last = await sendPoint(client, matchId, 1, "A", -2);
    assert.equal(last.reply.t, "ack");
    assert.equal(typeof last.reply.revision, "number");
    const reopened = await client.waitFor(
      (frame) => frame.t === "d" && frame.d.k === "durable",
      { since: last.since },
    );
    const match = reopened.d.changes[0].match;
    assert.equal(match.status, "in_progress");
    assert.equal(match.draft.sets[1].playerAScore, 9);

    const stored = (await api.bootstrap(room.editCode)).state.matches[0];
    assert.equal(stored.status, "in_progress");
    assert.equal(stored.draft?.sets[1].playerAScore, 9);

    // 되돌린 세트는 다시 live로 이어서 진행할 수 있다.
    const resumed = await sendPoint(client, matchId, 1, "A", 2);
    assert.equal(resumed.reply.t, "ack");
    const done = await client.waitFor(
      (frame) => frame.t === "d" && frame.d.k === "durable",
      { since: resumed.since },
    );
    assert.equal(done.d.changes[0].match.status, "completed");
    assert.equal(done.d.changes[0].match.sets[1].playerAScore, 11);
  });

  test("reverting to zero is scheduled on the wire and in the next keyframe", async () => {
    const room = await api.createRoom();
    const matchId = (await api.bootstrap(room.editCode)).state.matches[0].id;
    const client = await join(room.roomId, room.editCode);
    await sendPoint(client, matchId, 0, "A", 3);
    const { since } = await sendPoint(client, matchId, 0, "A", -3);
    const delta = await client.waitFor((f) => f.t === "d" && f.d.k === "live", {
      since,
    });
    assert.equal(delta.d.status, "scheduled");
    const observer = await join(room.roomId, room.viewCode);
    const key = observer.messages.find((f) => f.t === "key");
    roomServerMessageSchema.parse(key);
    assert.equal(key?.state.matches[0].status, "scheduled");
  });

  test("a swap from an uncommitted set flips the whole match exactly once", async () => {
    const room = await api.createRoom();
    const matchId = (await api.bootstrap(room.editCode)).state.matches[0].id;
    const client = await join(room.roomId, room.editCode);
    await winSet(client, matchId, 0);
    await sendPoint(client, matchId, 2, "B", 3);
    const first = async () =>
      (await api.bootstrap(room.editCode)).state.matches[0].draft?.sets[0]
        .initialServer;
    const before = await first();
    const swap = async (opId: string) =>
      request(
        client,
        { t: "server", opId, matchId, setIndex: 2, action: "swap" },
        opId,
      );
    const id = uuid();
    await swap(id);
    await swap(id);
    assert.notEqual(await first(), before);
    await swap(uuid());
    assert.equal(await first(), before);
    const joined = await join(room.roomId, room.editCode);
    const state = joined.messages.find((f) => f.t === "key")?.state;
    assert.equal(state.matches[0].draft.sets[2].playerBScore, 3);
    assert.equal(state.matches[0].draft.sets[2].initialServer, before);
  });

  test("a repeated winning point does not become a score correction", async () => {
    const room = await api.createRoom();
    const matchId = (await api.bootstrap(room.editCode)).state.matches[0].id;
    const client = await join(room.roomId, room.editCode);
    const opId = uuid();
    const frame = {
      t: "point",
      opId,
      matchId,
      changes: [{ setIndex: 0, player: "A", delta: 11 }],
    };
    const { since } = await request(client, frame, opId);
    await client.waitFor((f) => f.t === "d" && f.d.k === "durable", { since });
    const again = await request(client, frame, opId);
    assert.equal(again.reply.t, "ack");
    assert.equal(
      (await api.bootstrap(room.editCode)).state.matches[0].draft?.sets[0]
        .playerAScore,
      11,
    );
  });

  test("closing a room preserves a future score without counting it", async () => {
    const room = await api.createRoom();
    const matchId = (await api.bootstrap(room.editCode)).state.matches[0].id;
    const client = await join(room.roomId, room.editCode);
    await sendPoint(client, matchId, 2, "B", 5);
    const cmdId = uuid();
    const result = await request(
      client,
      { t: "cmd", cmdId, cmd: { type: "room.complete" } },
      cmdId,
    );
    assert.equal(result.reply.t, "ack");
    const state = (await api.bootstrap(room.viewCode)).state;
    assert.equal(state.matches[0].status, "scheduled");
    assert.equal(state.matches[0].draft?.sets[2].playerBScore, 5);
    assert.equal(state.standings[0].played, 0);
  });

  test("later live points survive a finished match and become visible after correction", async () => {
    const room = await api.createRoom();
    const matchId = (await api.bootstrap(room.editCode)).state.matches[0].id;
    const client = await join(room.roomId, room.editCode);
    await sendPoint(client, matchId, 2, "B", 5);
    await winSet(client, matchId, 0);
    await winSet(client, matchId, 1);
    const stored = (await api.bootstrap(room.editCode)).state.matches[0];
    assert.equal(stored.status, "completed");
    assert.equal(stored.sets.length, 2);
    assert.equal(stored.remainingSets?.[0].playerBScore, 5);
    const other = await join(room.roomId, room.editCode);
    const opId = uuid();
    const result = await request(
      other,
      {
        t: "point",
        opId,
        matchId,
        changes: [
          { setIndex: 1, player: "A", delta: -11 },
          { setIndex: 1, player: "B", delta: 11 },
        ],
      },
      opId,
    );
    assert.equal(result.reply.t, "ack");
    const reopened = (await api.bootstrap(room.editCode)).state.matches[0];
    assert.equal(reopened.draft?.sets[2].playerBScore, 5);
  });

  for (const detailedScoreEnabled of [true, false]) {
    test(`FT5 finishes 5:4 over realtime (detailed=${detailedScoreEnabled})`, async () => {
      const room = await api.createRoom({
        kind: "setup",
        draft: {
          name: "9판",
          matchFormat: "FT5",
          detailedScoreEnabled,
          handicap: { enabled: false },
          members: [
            { displayName: "가", skillLevel: 5 },
            { displayName: "나", skillLevel: 5 },
          ],
          scheduleVariant: 0,
          shuffleEnabled: false,
        },
      });
      const matchId = (await api.bootstrap(room.editCode)).state.matches[0].id;
      const client = await join(room.roomId, room.editCode);
      for (let setIndex = 0; setIndex < 9; setIndex++) {
        const winner = setIndex % 2 ? "B" : "A";
        const cmdId = uuid();
        const { reply, since } = detailedScoreEnabled
          ? await sendPoint(client, matchId, setIndex, winner, 11)
          : await request(
              client,
              {
                t: "cmd",
                cmdId,
                cmd: { type: "match.winner", matchId, setIndex, winner },
              },
              cmdId,
            );
        assert.equal(reply.t, "ack");
        await client.waitFor(
          (frame) => frame.t === "d" && frame.d.k === "durable",
          { since },
        );
      }
      const stored = (await api.bootstrap(room.editCode)).state.matches[0];
      assert.equal(stored.status, "completed");
      assert.equal(stored.sets.length, 9);
    });
  }

  test("winner-only rooms use match.winner commands", async () => {
    const room = await api.createRoom({
      kind: "setup",
      draft: {
        name: "승패만",
        matchFormat: "FT2",
        detailedScoreEnabled: false,
        handicap: { enabled: false },
        members: [
          { displayName: "가", skillLevel: 5 },
          { displayName: "나", skillLevel: 5 },
        ],
        scheduleVariant: 0,
        shuffleEnabled: false,
      },
    });
    const matchId = (await api.bootstrap(room.editCode)).state.matches[0].id;
    const client = await join(room.roomId, room.editCode);

    const rejected = await sendPoint(client, matchId, 0, "A", 1);
    assert.equal(rejected.reply.t, "nack");
    assert.equal(rejected.reply.code, "validation");

    for (const setIndex of [2, 0, 1]) {
      const cmdId = uuid();
      const result = await request(
        client,
        {
          t: "cmd",
          cmdId,
          cmd: { type: "match.winner", matchId, setIndex, winner: "B" },
        },
        cmdId,
      );
      assert.equal(result.reply.t, "ack");
      const durable = await client.waitFor(
        (frame) => frame.t === "d" && frame.d.cmdId === cmdId,
        { since: result.since },
      );
      assert.equal(durable.d.k, "durable");
    }
    const stored = (await api.bootstrap(room.editCode)).state.matches[0];
    assert.equal(stored.status, "completed");
    assert.deepEqual(stored.sets, [{ winner: "B" }, { winner: "B" }]);
    assert.deepEqual(stored.remainingSets, [{ winner: "B" }]);

    // 같은 cmdId 재전송은 L1이 재생해도 상태를 다시 바꾸지 않는다.
    const noopId = uuid();
    const unchanged = await request(
      client,
      {
        t: "cmd",
        cmdId: noopId,
        cmd: { type: "room.score-mode", scoreMode: "winner_only" },
      },
      noopId,
    );
    assert.equal(unchanged.reply.noop, true);

    const failId = uuid();
    const failed = await request(
      client,
      { t: "cmd", cmdId: failId, cmd: { type: "schedule.generate" } },
      failId,
    );
    assert.equal(failed.reply.t, "nack");
    assert.equal(failed.reply.code, "duplicate_schedule");
  });
});
