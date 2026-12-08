import assert from "node:assert/strict";
import { after, before, describe, test } from "node:test";
import { channelServerMessageSchema } from "@ttscore/protocol/ws/server";
import {
  type ApiHandle,
  type Frame,
  startApi,
  startRealtime,
  TestClient,
  uuid,
} from "./helpers.ts";

const groupsToKnockoutDsl = JSON.stringify({
  dslVersion: 1,
  root: {
    key: "finals",
    kind: "single_elimination",
    slots: 4,
    participants: ["group-a", "group-b"].map((roomKey) => ({
      source: { kind: "room_result", roomKey },
      selector: { kind: "rank", positions: [1, 2] },
    })),
    children: [0, 1].map((partitionIndex) => ({
      key: partitionIndex === 0 ? "group-a" : "group-b",
      kind: "round_robin",
      slots: 2,
      participants: [
        {
          source: { kind: "competition_entries" },
          selector: {
            kind: "balanced_partition",
            partitionIndex,
            partitionCount: 2,
            partitionSize: 2,
            emptyPolicy: "allow",
          },
        },
      ],
      children: [],
    })),
  },
});

describe("event & competition invalidation channels", () => {
  let api: ApiHandle;
  let realtime: Awaited<ReturnType<typeof startRealtime>>;
  const clients: TestClient[] = [];

  before(async () => {
    api = await startApi({ eventsAndCompetitionsEnabled: true });
    realtime = await startRealtime(api);
  });

  after(async () => {
    await Promise.all(clients.map((client) => client.close()));
    await realtime.shutdown();
    await api.close();
  });

  async function subscribe(
    kind: "events" | "competitions",
    id: string,
    code: string,
  ) {
    const client = await TestClient.connect(realtime.url, `/rt/${kind}/${id}`);
    clients.push(client);
    client.send({ t: "hello", v: 1, code });
    const welcome = await client.waitFor((frame) => frame.t === "welcome");
    channelServerMessageSchema.parse(welcome);
    return client;
  }

  function waitInv(client: TestClient, mutation: string, since = 0) {
    return client.waitFor(
      (frame) => frame.t === "inv" && frame.mutation === mutation,
      { since },
    );
  }

  test("HTTP mutations and competition room completion fan out as inv frames", async () => {
    const created = await api.request("POST", "/api/events", {
      name: "봄 행사",
    });
    const event = created.body as {
      eventId: string;
      editCode: string;
      viewCode: string;
    };
    const eventSocket = await subscribe(
      "events",
      event.eventId,
      event.viewCode,
    );

    // 다른 리소스의 코드는 4003, 모르는 코드는 4001로 닫는다.
    const room = await api.createRoom();
    const wrong = await TestClient.connect(
      realtime.url,
      `/rt/events/${event.eventId}`,
    );
    clients.push(wrong);
    wrong.send({ t: "hello", v: 1, code: room.viewCode });
    assert.equal((await wrong.closed).code, 4003);

    let since = eventSocket.mark();
    const renamed = await api.request(
      "PATCH",
      `/api/events/${event.editCode}`,
      {
        expectedRevision: 1,
        name: "여름 행사",
      },
    );
    assert.equal(renamed.status, 200);
    const nameInv = await waitInv(eventSocket, "event.name-updated", since);
    channelServerMessageSchema.parse(nameInv);
    assert.deepEqual(nameInv.resource, { kind: "event", id: event.eventId });
    assert.equal(nameInv.revision, 2);

    since = eventSocket.mark();
    const competition = (
      await api.request("POST", `/api/events/${event.editCode}/competitions`, {
        name: "조별 본선",
      })
    ).body as { competitionId: string; editCode: string; viewCode: string };
    await waitInv(eventSocket, "event.competition-created", since);

    const competitionSocket = await subscribe(
      "competitions",
      competition.competitionId,
      competition.viewCode,
    );
    const code = competition.editCode;
    since = competitionSocket.mark();
    assert.equal(
      (
        await api.request("POST", `/api/competitions/${code}/dsl/compile`, {
          expectedRevision: 1,
          dslText: groupsToKnockoutDsl,
        })
      ).status,
      200,
    );
    await api.request("PUT", `/api/competitions/${code}/entries`, {
      expectedRevision: 2,
      entriesText: "선수A\n선수B\n선수C\n선수D",
    });
    await api.request("POST", `/api/competitions/${code}/start`, {
      expectedRevision: 3,
    });
    await waitInv(competitionSocket, "competition.entries-saved", since);
    const started = await waitInv(
      competitionSocket,
      "competition.started",
      since,
    );
    assert.deepEqual(started.resource, {
      kind: "competition",
      id: competition.competitionId,
    });
    const eventStarted = await waitInv(eventSocket, "competition.started", 0);
    assert.deepEqual(eventStarted.resource, {
      kind: "competition",
      id: competition.competitionId,
    });
    assert.deepEqual(started.resource, {
      kind: "competition",
      id: competition.competitionId,
    });

    const page = (await api.request("GET", `/api/competitions/${code}`)).body;
    const groupA = page.nodes.find((node: Frame) => node.nodeKey === "group-a");
    const roomEditCode = groupA.roomEditCode as string;
    const bootstrap = await api.bootstrap(roomEditCode);
    const roomId = bootstrap.roomId;

    const roomSocket = await TestClient.connect(
      realtime.url,
      `/rt/rooms/${roomId}`,
    );
    clients.push(roomSocket);
    await roomSocket.hello(roomEditCode);
    const key = await roomSocket.waitFor((frame) => frame.t === "key");
    assert.equal(key.state.room.phase, "setup");
    assert.equal(key.state.room.competition.name, "조별 본선");

    // 대회 알림(/internal/notify)은 그 대회의 경기방 actor를 다시 hydrate해 sequenced keyframe을 보낸다.
    const renameMark = roomSocket.mark();
    const competitionRevision = (
      await api.request("GET", `/api/competitions/${code}`)
    ).body.revision as number;
    const renamedCompetition = await api.request(
      "PATCH",
      `/api/competitions/${code}`,
      { expectedRevision: competitionRevision, name: "조별 본선 A" },
    );
    assert.equal(renamedCompetition.status, 200);
    const rehydrated = await roomSocket.waitFor((frame) => frame.t === "key", {
      since: renameMark,
    });
    assert.equal(rehydrated.seq, key.seq + 1);
    assert.equal(rehydrated.epoch, key.epoch);

    const runCommand = async (cmd: Frame) => {
      const cmdId = uuid();
      const mark = roomSocket.mark();
      roomSocket.send({ t: "cmd", cmdId, cmd });
      const reply = await roomSocket.waitFor(
        (frame) =>
          (frame.t === "ack" || frame.t === "nack") && frame.ref === cmdId,
        { since: mark },
      );
      assert.equal(reply.t, "ack", JSON.stringify(reply));
      return reply;
    };

    const eventMark = eventSocket.mark();
    const competitionMark = competitionSocket.mark();
    const generated = await runCommand({ type: "schedule.generate" });
    for (const [socket, mark] of [
      [competitionSocket, competitionMark],
      [eventSocket, eventMark],
    ] as const) {
      const inv = await waitInv(socket, "competition.room-updated", mark);
      assert.equal(inv.revision, generated.revision);
    }

    // 모든 경기를 live 점수로 끝낸다(세트마다 11:0 → 자동 set.commit).
    let state = (await api.bootstrap(roomEditCode)).state;
    for (const match of state.matches) {
      for (let setIndex = 0; setIndex < 7; setIndex += 1) {
        const current = (await api.bootstrap(roomEditCode)).state.matches.find(
          (candidate) => candidate.id === match.id,
        );
        if (current?.status === "completed") break;
        const opId = uuid();
        const mark = roomSocket.mark();
        roomSocket.send({
          t: "point",
          opId,
          matchId: match.id,
          changes: [{ setIndex, player: "A", delta: 11 }],
        });
        await roomSocket.waitFor(
          (frame) => frame.t === "d" && frame.d.k === "durable",
          { since: mark },
        );
      }
    }
    state = (await api.bootstrap(roomEditCode)).state;
    assert.ok(state.matches.every((match) => match.status === "completed"));

    const eventBefore = eventSocket.mark();
    const competitionBefore = competitionSocket.mark();
    const completed = await runCommand({ type: "room.complete" });
    for (const [socket, mark, kind, id] of [
      [
        competitionSocket,
        competitionBefore,
        "competition",
        competition.competitionId,
      ],
      [eventSocket, eventBefore, "event", event.eventId],
    ] as const) {
      const updated = await waitInv(socket, "competition.room-updated", mark);
      const advanced = await waitInv(socket, "competition.room-advanced", mark);
      for (const inv of [updated, advanced]) {
        channelServerMessageSchema.parse(inv);
        assert.deepEqual(inv.resource, { kind, id });
        assert.equal(inv.revision, completed.revision);
      }
    }
    const finalPage = (await api.request("GET", `/api/competitions/${code}`))
      .body;
    assert.equal(
      finalPage.nodes.find((node: Frame) => node.nodeKey === "group-a").status,
      "completed",
    );
  });

  test("unknown access codes close channel sockets with 4001", async () => {
    const event = (await api.request("POST", "/api/events", { name: "행사" }))
      .body;
    const client = await TestClient.connect(
      realtime.url,
      `/rt/events/${event.eventId}`,
    );
    clients.push(client);
    client.send({ t: "hello", v: 1, code: "B".repeat(22) });
    assert.equal((await client.closed).code, 4001);
  });
});
