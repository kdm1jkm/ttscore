import assert from "node:assert/strict";
import test from "node:test";
import { parseStoredRoomDocument } from "../src/domain/room-document.ts";
import type { RoomRealtimeChange } from "../src/domain/room-events.ts";
import { RoomApplicationService } from "../src/server/room-application-service.ts";
import type {
  NewRoomRecord,
  RoomAccessRecord,
  RoomDocumentStore,
  RoomRecord,
} from "../src/server/room-document-store.ts";

const now = new Date("2026-07-17T00:00:00.000Z");

class CapturingRoomDocumentStore implements RoomDocumentStore {
  accessCodes = new Map<string, RoomAccessRecord>();
  record: RoomRecord | null = null;
  conflictsRemaining = 0;
  commits: Array<{
    change: RoomRealtimeChange;
    revision: number;
    roomCode: string;
  }> = [];

  async find(roomId: string) {
    return this.record?.roomId === roomId ? structuredClone(this.record) : null;
  }

  async findAccessCode(code: string) {
    const access = this.accessCodes.get(code);
    return access ? structuredClone(access) : null;
  }

  async findAccessCodes(roomId: string) {
    return [...this.accessCodes.values()]
      .filter((access) => access.roomId === roomId)
      .map(({ code, mode }) => ({ code, mode }));
  }

  async insert(input: NewRoomRecord) {
    this.record = {
      roomId: input.roomId,
      data: structuredClone(input.data),
      revision: 1,
      createdAt: now,
      updatedAt: now,
    };
    for (const accessCode of input.accessCodes) {
      this.accessCodes.set(accessCode.code, {
        ...accessCode,
        roomId: input.roomId,
      });
    }
    return structuredClone(this.record);
  }

  async replace(
    roomId: string,
    roomCode: string,
    expectedRevision: number,
    data: unknown,
    change: RoomRealtimeChange,
  ) {
    if (!this.record || this.record.roomId !== roomId) return null;
    if (this.conflictsRemaining > 0) {
      this.conflictsRemaining -= 1;
      return null;
    }
    if (this.record.revision !== expectedRevision) return null;

    this.record = {
      ...this.record,
      data: structuredClone(data),
      revision: expectedRevision + 1,
      updatedAt: now,
    };
    this.commits.push({
      change: structuredClone(change),
      revision: this.record.revision,
      roomCode,
    });
    return structuredClone(this.record);
  }
}

function serviceWith(store: CapturingRoomDocumentStore) {
  let id = 1;
  return new RoomApplicationService(store, {
    createUuid: () =>
      `0190f000-0000-7000-8000-${String(id++).padStart(12, "0")}`,
    now: () => now,
    randomInt: () => 0,
  });
}

test("setup mutations commit authoritative member and setting deltas", async () => {
  const store = new CapturingRoomDocumentStore();
  const service = serviceWith(store);
  const roomCode = await service.createRoom({ name: "League" });

  await service.addMember(roomCode, "Alpha", 99);
  const alpha = parseStoredRoomDocument(store.record?.data).members[0];
  assert.deepEqual(store.commits.at(-1)?.change, {
    kind: "member.added",
    member: alpha,
  });

  await service.addMember(roomCode, "Beta", 8);
  const beta = parseStoredRoomDocument(store.record?.data).members[1];
  assert.ok(beta);

  await service.moveMember(roomCode, beta.id, "up");
  assert.deepEqual(store.commits.at(-1)?.change, {
    kind: "members.reordered",
    memberIds: [beta.id, alpha?.id],
  });

  await service.shuffleMembers(roomCode);
  assert.deepEqual(store.commits.at(-1)?.change, {
    kind: "members.reordered",
    memberIds: parseStoredRoomDocument(store.record?.data).members.map(
      (member) => member.id,
    ),
  });

  assert.ok(alpha);
  await service.updateMemberSkillLevel(roomCode, alpha.id, -10);
  assert.deepEqual(store.commits.at(-1)?.change, {
    kind: "member.skill-updated",
    memberId: alpha.id,
    skillLevel: 1,
  });

  await service.updateRoomMatchFormat(roomCode, {
    matchFormat: "FT3",
    scoringRule: { targetPoints: 11, winBy: 2, bestOfSets: 5 },
  });
  assert.deepEqual(store.commits.at(-1)?.change, {
    kind: "room.match-format-updated",
    matchFormat: "FT3",
    scoringRule: { targetPoints: 11, winBy: 2, bestOfSets: 5 },
  });

  await service.updateRoomHandicapSettings(roomCode, {
    enabled: true,
    formula: "2+1",
    maxHandicap: 99,
  });
  assert.deepEqual(store.commits.at(-1)?.change, {
    kind: "room.handicap-updated",
    enabled: true,
    formula: "2+1",
    maxHandicap: 10,
  });

  await service.updateRoomDetailedScoreSetting(roomCode, false);
  assert.deepEqual(store.commits.at(-1)?.change, {
    kind: "room.detailed-score-updated",
    detailedScoreEnabled: false,
  });

  await service.deleteMember(roomCode, beta.id);
  assert.deepEqual(store.commits.at(-1)?.change, {
    kind: "member.removed",
    memberId: beta.id,
  });

  assert.deepEqual(
    store.commits.map((commit) => commit.revision),
    Array.from({ length: store.commits.length }, (_, index) => index + 2),
  );
  assert.ok(
    store.commits.every((commit) => commit.roomCode === store.record?.roomId),
  );
});

test("schedule, score, winner-only, and completion mutations commit match deltas", async () => {
  const detailedStore = new CapturingRoomDocumentStore();
  const detailedService = serviceWith(detailedStore);
  const detailedRoom = await detailedService.createRoom({ name: "Detailed" });
  await detailedService.addMember(detailedRoom, "Alpha");
  await detailedService.addMember(detailedRoom, "Beta");
  await detailedService.generateSchedule(detailedRoom);
  const detailedDocument = parseStoredRoomDocument(detailedStore.record?.data);
  const match = detailedDocument.matches[0];
  assert.ok(match);
  assert.deepEqual(detailedStore.commits.at(-1)?.change, {
    kind: "schedule.generated",
    matches: detailedDocument.matches,
    phase: "league",
  });

  const beforeUnchangedSetting = detailedStore.commits.length;
  const unchangedSetting = await detailedService.updateRoomMatchFormat(
    detailedRoom,
    {
      matchFormat: "FT3",
      scoringRule: { targetPoints: 11, winBy: 2, bestOfSets: 5 },
    },
  );
  assert.equal(unchangedSetting.changed, false);
  assert.equal(detailedStore.commits.length, beforeUnchangedSetting);

  await detailedService.saveMatchDraft(detailedRoom, {
    activeSetIndex: 0,
    matchId: match.id,
    sets: [{ playerAScore: 1 }],
  });
  assert.deepEqual(detailedStore.commits.at(-1)?.change, {
    kind: "match.updated",
    match: parseStoredRoomDocument(detailedStore.record?.data).matches[0],
  });

  await detailedService.changeMatchDraftScore(detailedRoom, {
    delta: 1,
    matchId: match.id,
    player: "A",
    setIndex: 0,
  });
  assert.deepEqual(detailedStore.commits.at(-1)?.change, {
    kind: "match.updated",
    match: parseStoredRoomDocument(detailedStore.record?.data).matches[0],
  });

  await detailedService.changeMatchDraftScore(detailedRoom, {
    matchId: match.id,
    player: "A",
    score: null,
    setIndex: 0,
  });
  const clearedMatch = parseStoredRoomDocument(detailedStore.record?.data)
    .matches[0];
  assert.equal(clearedMatch?.status, "scheduled");
  assert.deepEqual(detailedStore.commits.at(-1)?.change, {
    kind: "match.updated",
    match: clearedMatch,
  });

  await detailedService.saveMatchDraft(detailedRoom, {
    activeSetIndex: 1,
    matchId: match.id,
    sets: [
      { playerAScore: 11, playerBScore: 7 },
      { playerAScore: 11, playerBScore: 8 },
    ],
  });
  const finalMatch = parseStoredRoomDocument(detailedStore.record?.data)
    .matches[0];
  assert.equal(finalMatch?.status, "completed");
  assert.deepEqual(detailedStore.commits.at(-1)?.change, {
    kind: "match.updated",
    match: finalMatch,
  });

  await detailedService.completeRoom(detailedRoom);
  assert.deepEqual(detailedStore.commits.at(-1)?.change, {
    kind: "room.completed",
    phase: "completed",
  });

  const winnerStore = new CapturingRoomDocumentStore();
  const winnerService = serviceWith(winnerStore);
  const winnerRoom = await winnerService.createRoom({
    name: "Winner only",
    detailedScoreEnabled: false,
  });
  await winnerService.addMember(winnerRoom, "Alpha");
  await winnerService.addMember(winnerRoom, "Beta");
  await winnerService.generateSchedule(winnerRoom);
  const winnerMatch = parseStoredRoomDocument(winnerStore.record?.data)
    .matches[0];
  assert.ok(winnerMatch);

  await winnerService.selectMatchSetWinner(winnerRoom, {
    matchId: winnerMatch.id,
    setIndex: 0,
    winner: "A",
  });
  assert.deepEqual(winnerStore.commits.at(-1)?.change, {
    kind: "match.updated",
    match: parseStoredRoomDocument(winnerStore.record?.data).matches[0],
  });
});

test("unchanged, failed, and conflicted attempts never create extra events", async () => {
  const store = new CapturingRoomDocumentStore();
  const service = serviceWith(store);
  const roomCode = await service.createRoom({ name: "League" });
  await service.addMember(roomCode, "Alpha");
  const member = parseStoredRoomDocument(store.record?.data).members[0];
  assert.ok(member);

  const beforeUnchanged = store.commits.length;
  const unchanged = await service.moveMember(roomCode, member.id, "up");
  assert.equal(unchanged.changed, false);
  assert.equal(store.commits.length, beforeUnchanged);

  await assert.rejects(
    service.deleteMember(roomCode, "0190f000-0000-7000-8000-999999999999"),
    /참가자를 찾을 수 없습니다/,
  );
  assert.equal(store.commits.length, beforeUnchanged);

  store.conflictsRemaining = 1;
  await service.addMember(roomCode, "Beta");
  assert.equal(store.commits.length, beforeUnchanged + 1);
  assert.equal(store.commits.at(-1)?.change.kind, "member.added");
});
