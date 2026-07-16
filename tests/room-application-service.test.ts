import assert from "node:assert/strict";
import test from "node:test";
import type { RoomAccessMode } from "../src/domain/room-access.ts";
import { parseRoomDocument } from "../src/domain/room-document.ts";
import { generateRoundRobin } from "../src/domain/tournament.ts";
import { createUuidV7Bytes, uuidBytesToBase64Url } from "../src/server/ids.ts";
import { RoomApplicationService } from "../src/server/room-application-service.ts";
import type {
  NewRoomRecord,
  RoomDocumentStore,
  RoomRecord,
} from "../src/server/room-document-store.ts";
import { RoomAccessCodeConflictError } from "../src/server/room-document-store.ts";

const ids = [
  "0190f000-0000-7000-8000-000000000001",
  "0190f000-0000-7000-8000-000000000002",
  "0190f000-0000-7000-8000-000000000003",
  "0190f000-0000-7000-8000-000000000004",
  "0190f000-0000-7000-8000-000000000005",
  "0190f000-0000-7000-8000-000000000006",
];
const now = new Date("2026-07-13T12:00:00.000Z");

class MockRoomDocumentStore implements RoomDocumentStore {
  accessCodeConflictsRemaining = 0;
  accessCodes = new Map<string, { mode: RoomAccessMode; roomId: string }>();
  findAccessCodeCalls = 0;
  record: RoomRecord | null = null;
  findCalls = 0;
  insertCalls = 0;
  replaceCalls = 0;
  conflictsRemaining = 0;
  onConflict?: (record: RoomRecord) => RoomRecord;

  async find(roomId: string) {
    this.findCalls += 1;
    return this.record?.roomId === roomId ? structuredClone(this.record) : null;
  }

  async findAccessCode(code: string) {
    this.findAccessCodeCalls += 1;
    const access = this.accessCodes.get(code);
    return access ? { code, ...access } : null;
  }

  async findAccessCodes(roomId: string) {
    return [...this.accessCodes.entries()]
      .filter(([, access]) => access.roomId === roomId)
      .map(([code, access]) => ({ code, mode: access.mode }));
  }

  async insert(input: NewRoomRecord) {
    this.insertCalls += 1;
    if (this.accessCodeConflictsRemaining > 0) {
      this.accessCodeConflictsRemaining -= 1;
      throw new RoomAccessCodeConflictError();
    }
    this.record = {
      roomId: input.roomId,
      data: structuredClone(input.data),
      revision: 1,
      createdAt: now,
      updatedAt: now,
    };
    this.accessCodes.clear();
    for (const accessCode of input.accessCodes) {
      this.accessCodes.set(accessCode.code, {
        mode: accessCode.mode,
        roomId: input.roomId,
      });
    }
    return structuredClone(this.record);
  }

  async replace(roomId: string, expectedRevision: number, data: unknown) {
    this.replaceCalls += 1;
    if (!this.record || this.record.roomId !== roomId) {
      return null;
    }
    if (this.conflictsRemaining > 0) {
      this.conflictsRemaining -= 1;
      if (this.onConflict) {
        this.record = this.onConflict(structuredClone(this.record));
      }
      return null;
    }
    if (this.record.revision !== expectedRevision) {
      return null;
    }
    this.record = {
      ...this.record,
      data: structuredClone(data),
      revision: expectedRevision + 1,
      updatedAt: now,
    };
    return structuredClone(this.record);
  }
}

function serviceWith(
  store: MockRoomDocumentStore,
  {
    randomInt = () => 0,
  }: { randomInt?: (exclusiveMax: number) => number } = {},
) {
  let accessCodeIndex = 0;
  let idIndex = 0;
  return new RoomApplicationService(store, {
    createUuid: () => ids[idIndex++] ?? ids[0],
    createRoomAccessCode: () => roomAccessCode(accessCodeIndex++),
    now: () => now,
    randomInt,
  });
}

function roomAccessCode(index: number) {
  const bytes = createUuidV7Bytes(now);
  bytes[15] = index + 1;
  return uuidBytesToBase64Url(bytes);
}

test("snapshot is built from one mocked document read", async () => {
  const store = new MockRoomDocumentStore();
  const service = serviceWith(store);
  const roomCode = await service.createRoom({ name: "League" });
  const snapshot = await service.loadRoomSnapshot(
    roomCode,
    "https://example.com/",
  );

  assert.equal(store.findCalls, 1);
  assert.equal(store.findAccessCodeCalls, 1);
  assert.equal(snapshot?.revision, 1);
  assert.equal(snapshot?.room.access, "edit");
  assert.equal(snapshot?.room.shareUrl, `https://example.com/r/${roomCode}`);
});

test("editor and viewer codes resolve one room without exposing the editor code", async () => {
  const store = new MockRoomDocumentStore();
  const service = serviceWith(store);
  const editCode = await service.createRoom({ name: "League" });
  const viewCode = [...store.accessCodes.entries()].find(
    ([, access]) => access.mode === "view",
  )?.[0];
  assert.ok(viewCode);

  const editSnapshot = await service.loadRoomSnapshot(editCode);
  const viewSnapshot = await service.loadRoomSnapshot(viewCode);

  assert.equal(editSnapshot?.room.access, "edit");
  assert.equal(viewSnapshot?.room.access, "view");
  assert.equal(editSnapshot?.room.name, viewSnapshot?.room.name);
  assert.equal(editSnapshot?.room.realtimeKey, viewSnapshot?.room.realtimeKey);
  assert.deepEqual(editSnapshot?.room.shareUrls, {
    edit: `/r/${editCode}`,
    view: `/r/${viewCode}`,
  });
  assert.equal(viewSnapshot?.room.shareUrl, `/r/${viewCode}`);
  assert.equal(viewSnapshot?.room.shareUrls, undefined);
  assert.equal(JSON.stringify(viewSnapshot).includes(editCode), false);
});

test("malformed access codes do not reach the store", async () => {
  const store = new MockRoomDocumentStore();
  const service = serviceWith(store);

  assert.equal(await service.findRoom("invalid"), null);
  assert.equal(store.findAccessCodeCalls, 0);
});

test("room creation retries a conflicting access code", async () => {
  const store = new MockRoomDocumentStore();
  store.accessCodeConflictsRemaining = 1;
  const service = serviceWith(store);

  const editCode = await service.createRoom({ name: "League" });

  assert.equal(store.insertCalls, 2);
  assert.equal(store.accessCodes.get(editCode)?.mode, "edit");
  assert.equal(
    [...store.accessCodes.values()].filter((access) => access.mode === "view")
      .length,
    1,
  );
});

test("CAS conflicts re-read the document and reapply score increments", async () => {
  const store = new MockRoomDocumentStore();
  const service = serviceWith(store);
  const roomCode = await service.createRoom({ name: "League" });
  await service.addMember(roomCode, "Alpha");
  await service.addMember(roomCode, "Beta");
  await service.generateSchedule(roomCode);
  const matchId = (await service.loadRoomSnapshot(roomCode))?.matches[0]?.id;
  assert.ok(matchId);

  await service.changeMatchDraftScore(roomCode, {
    delta: 1,
    matchId,
    player: "A",
    setIndex: 0,
  });
  store.conflictsRemaining = 1;
  store.onConflict = (record) => {
    const document = structuredClone(parseRoomDocument(record.data));
    const draft = document.matches[0]?.draft;
    assert.ok(draft);
    const set = draft.sets[0];
    assert.ok(set);
    set.playerAScore += 1;
    return { ...record, data: document, revision: record.revision + 1 };
  };

  await service.changeMatchDraftScore(roomCode, {
    delta: 1,
    matchId,
    player: "A",
    setIndex: 0,
  });
  const snapshot = await service.loadRoomSnapshot(roomCode);
  assert.equal(snapshot?.matches[0]?.draft?.sets[0]?.playerAScore, 3);
});

test("explicitly clearing the last entered score removes the persisted draft", async () => {
  const store = new MockRoomDocumentStore();
  const service = serviceWith(store);
  const roomCode = await service.createRoom({ name: "League" });
  await service.addMember(roomCode, "Alpha");
  await service.addMember(roomCode, "Beta");
  await service.generateSchedule(roomCode);
  const matchId = (await service.loadRoomSnapshot(roomCode))?.matches[0]?.id;
  assert.ok(matchId);

  const saved = await service.changeMatchDraftScore(roomCode, {
    matchId,
    player: "A",
    score: 0,
    setIndex: 0,
  });
  assert.equal(saved.kind, "draft");
  assert.deepEqual(saved.draft.sets, [{ playerAScore: 0 }]);

  const cleared = await service.changeMatchDraftScore(roomCode, {
    matchId,
    player: "A",
    score: null,
    setIndex: 0,
  });
  assert.equal(cleared.kind, "clear");

  const snapshot = await service.loadRoomSnapshot(roomCode);
  assert.equal(snapshot?.matches[0]?.draft, null);
  assert.deepEqual(snapshot?.matches[0]?.sets, []);
  assert.equal(snapshot?.matches[0]?.status, "scheduled");
});

test("CAS stops after eight conflicts with a stable user-facing error", async () => {
  const store = new MockRoomDocumentStore();
  const service = serviceWith(store);
  const roomCode = await service.createRoom({ name: "League" });
  store.conflictsRemaining = 8;

  await assert.rejects(
    service.addMember(roomCode, "Alpha"),
    /동시 수정이 많아 저장하지 못했습니다/,
  );
  assert.equal(store.replaceCalls, 8);
});

test("schedule retry never drops a concurrently added member", async () => {
  const store = new MockRoomDocumentStore();
  const service = serviceWith(store);
  const roomCode = await service.createRoom({ name: "League" });
  await service.addMember(roomCode, "Alpha");
  await service.addMember(roomCode, "Beta");
  store.conflictsRemaining = 1;
  store.onConflict = (record) => {
    const document = structuredClone(parseRoomDocument(record.data));
    document.members.push({
      id: ids[3],
      displayName: "Gamma",
      skillLevel: 10,
    });
    return { ...record, data: document, revision: record.revision + 1 };
  };

  await assert.rejects(
    service.generateSchedule(roomCode),
    /대진 생성 후에는 참가자 관리를 변경할 수 없습니다/,
  );
  const document = parseRoomDocument(store.record?.data);
  assert.equal(document.members.length, 3);
  assert.equal(document.matches.length, 0);
});

test("schedule shuffles only when the request enables it", async () => {
  const unshuffledStore = new MockRoomDocumentStore();
  const unshuffledService = serviceWith(unshuffledStore);
  const unshuffledRoomCode = await addThreeMembers(unshuffledService);
  await unshuffledService.generateSchedule(unshuffledRoomCode);

  const shuffledStore = new MockRoomDocumentStore();
  const shuffledService = serviceWith(shuffledStore);
  const shuffledRoomCode = await addThreeMembers(shuffledService);
  await shuffledService.generateSchedule(shuffledRoomCode, {
    shuffleEnabled: true,
  });

  const originalMemberIds = ids.slice(0, 3);
  const shuffledMemberIds = [ids[1], ids[2], ids[0]];
  assert.deepEqual(
    matchPairs(await unshuffledService.loadRoomSnapshot(unshuffledRoomCode)),
    matchPairsFrom(generateRoundRobin(originalMemberIds)),
  );
  assert.deepEqual(
    matchPairs(await shuffledService.loadRoomSnapshot(shuffledRoomCode)),
    matchPairsFrom(generateRoundRobin(shuffledMemberIds)),
  );
});

test("shuffled schedule reuses its first random order after a CAS retry", async () => {
  const store = new MockRoomDocumentStore();
  let randomCalls = 0;
  const service = serviceWith(store, {
    randomInt: () => {
      randomCalls += 1;
      return 0;
    },
  });
  const roomCode = await addThreeMembers(service);
  store.conflictsRemaining = 1;
  store.onConflict = (record) => ({
    ...record,
    revision: record.revision + 1,
  });

  await service.generateSchedule(roomCode, { shuffleEnabled: true });

  assert.equal(randomCalls, 2);
  assert.deepEqual(
    matchPairs(await service.loadRoomSnapshot(roomCode)),
    matchPairsFrom(generateRoundRobin([ids[1], ids[2], ids[0]])),
  );
});

test("final sets and standings are projected from the same document", async () => {
  const store = new MockRoomDocumentStore();
  const service = serviceWith(store);
  const roomCode = await service.createRoom({ name: "League" });
  await service.addMember(roomCode, "Alpha");
  await service.addMember(roomCode, "Beta");
  await service.generateSchedule(roomCode);
  const before = await service.loadRoomSnapshot(roomCode);
  const match = before?.matches[0];
  assert.ok(match);

  await service.saveMatchDraft(roomCode, {
    activeSetIndex: 1,
    matchId: match.id,
    sets: [
      { playerAScore: 11, playerBScore: 7 },
      { playerAScore: 11, playerBScore: 8 },
    ],
  });
  const snapshot = await service.loadRoomSnapshot(roomCode);

  assert.equal(snapshot?.matches[0]?.draft, null);
  assert.deepEqual(snapshot?.matches[0]?.sets, [
    { playerAScore: 11, playerBScore: 7 },
    { playerAScore: 11, playerBScore: 8 },
  ]);
  assert.equal(snapshot?.standings[0]?.wins, 1);
  assert.equal(snapshot?.standings[0]?.memberId, match.player_a_member_id);
});

test("persisted live drafts feed snapshot standings before match completion", async () => {
  const store = new MockRoomDocumentStore();
  const service = serviceWith(store);
  const roomCode = await service.createRoom({ name: "League" });
  await service.addMember(roomCode, "Alpha");
  await service.addMember(roomCode, "Beta");
  await service.generateSchedule(roomCode);
  const match = (await service.loadRoomSnapshot(roomCode))?.matches[0];
  assert.ok(match);

  await service.saveMatchDraft(roomCode, {
    activeSetIndex: 1,
    matchId: match.id,
    sets: [
      { playerAScore: 11, playerBScore: 7 },
      { playerAScore: 0, playerBScore: 0 },
    ],
  });
  const snapshot = await service.loadRoomSnapshot(roomCode);
  const standing = snapshot?.standings.find(
    (candidate) => candidate.memberId === match.player_a_member_id,
  );

  assert.equal(standing?.played, 0);
  assert.equal(standing?.setDiff, 1);
  assert.equal(standing?.pointDiff, 4);
});

async function addThreeMembers(service: RoomApplicationService) {
  const roomCode = await service.createRoom({ name: "League" });
  await service.addMember(roomCode, "Alpha");
  await service.addMember(roomCode, "Beta");
  await service.addMember(roomCode, "Gamma");
  return roomCode;
}

function matchPairs(
  snapshot: Awaited<ReturnType<RoomApplicationService["loadRoomSnapshot"]>>,
) {
  return (snapshot?.matches ?? []).map((match) => [
    match.player_a_member_id,
    match.player_b_member_id,
  ]);
}

function matchPairsFrom(matches: ReturnType<typeof generateRoundRobin>) {
  return matches.map((match) => [match.playerAId, match.playerBId]);
}
