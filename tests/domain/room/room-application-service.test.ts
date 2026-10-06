import assert from "node:assert/strict";
import { describe, test } from "node:test";
import type { RoomAccessMode } from "../../../src/domain/room/access.ts";
import type { RoomDocument } from "../../../src/domain/room/document.ts";
import {
  decodeStoredRoomDocument,
  encodeStoredRoomDocument,
  roomScoreState,
} from "../../../src/domain/room/document-codec.ts";
import { generateRoundRobin } from "../../../src/domain/room/schedule/round-robin.ts";
import {
  applyScoreOperation,
  projectScoreSets,
} from "../../../src/domain/room/score-crdt.ts";
import {
  createUuidV7Bytes,
  createUuidV7String,
  uuidBytesToBase64Url,
} from "../../../src/server/ids.ts";
import { RoomApplicationService } from "../../../src/server/room/application-service.ts";
import type {
  NewRoomRecord,
  RoomDocumentStore,
  RoomRecord,
} from "../../../src/server/room/document-store.ts";
import { RoomAccessCodeConflictError } from "../../../src/server/room/document-store.ts";

describe("domain / room / room application service", () => {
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
      return this.record?.roomId === roomId
        ? structuredClone(this.record)
        : null;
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
        metadata: structuredClone(input.metadata),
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

    async replace(
      roomId: string,
      _roomCode: string,
      expectedRevision: number,
      document: Pick<RoomRecord, "data" | "metadata">,
    ) {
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
        data: structuredClone(document.data),
        metadata: structuredClone(document.metadata),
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

  test("final room creation inserts members and schedule in one write", async () => {
    const store = new MockRoomDocumentStore();
    const service = serviceWith(store);
    const longName = "동명이인".repeat(20);
    const roomCode = await service.createRoom({
      name: "League",
      matchFormat: "FT2",
      detailedScoreEnabled: false,
      handicap: { enabled: true, formula: "1+1", maxHandicap: 4 },
      members: [
        { displayName: ` ${longName} `, skillLevel: 8 },
        { displayName: longName, skillLevel: 5 },
      ],
      scheduleVariant: 0,
      shuffleEnabled: false,
    });

    const document = storedDocument(store);
    const editCode = [...store.accessCodes.entries()].find(
      ([, access]) => access.mode === "edit",
    )?.[0];

    assert.equal(store.insertCalls, 1);
    assert.equal(store.replaceCalls, 0);
    assert.equal(document.room.phase, "league");
    assert.equal(document.room.scoreMode, "winner_only");
    assert.equal(document.room.handicap.enabled, true);
    assert.equal(document.members.length, 2);
    assert.equal(document.members[0]?.displayName, longName);
    assert.equal(document.members[1]?.displayName, longName);
    assert.notEqual(document.members[0]?.id, document.members[1]?.id);
    assert.equal(document.matches.length, 1);
    assert.deepEqual(
      [
        document.matches[0]?.playerA.memberId,
        document.matches[0]?.playerB.memberId,
      ].sort(),
      document.members.map((member) => member.id).sort(),
    );
    assert.equal(document.matches[0]?.status, "scheduled");
    assert.equal(store.accessCodes.size, 2);
    assert.equal(roomCode, editCode);
  });

  test("final room creation rejects too few members before insert", async () => {
    const store = new MockRoomDocumentStore();
    const service = serviceWith(store);

    await assert.rejects(
      service.createRoom({
        name: "League",
        members: [{ displayName: "Alpha", skillLevel: 8 }],
      }),
      /참가자가 2명 이상/,
    );
    assert.equal(store.insertCalls, 0);
  });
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

  test("same display names keep distinct UUIDs and member-scoped affiliations", async () => {
    const store = new MockRoomDocumentStore();
    const service = serviceWith(store);
    const roomCode = await service.createRoom({ name: "League" });

    await service.addMember(roomCode, "Same Name", 7, " \u0000 North\u007f ");
    await service.addMember(roomCode, "Same Name", 6, "A".repeat(50));

    const members = storedDocument(store).members;
    const first = members[0];
    const second = members[1];
    assert.ok(first);
    assert.ok(second);
    assert.notEqual(first.id, second.id);
    assert.equal(first.affiliation, "North");
    assert.equal(second.affiliation, "A".repeat(40));

    const snapshot = await service.loadRoomSnapshot(roomCode);
    assert.deepEqual(
      snapshot?.members.map(({ displayName, affiliation }) => ({
        displayName,
        affiliation,
      })),
      [
        { displayName: "Same Name", affiliation: "North" },
        { displayName: "Same Name", affiliation: "A".repeat(40) },
      ],
    );

    await service.moveMember(roomCode, second.id, "up");
    assert.deepEqual(
      storedDocument(store).members.map((member) => member.id),
      [second.id, first.id],
    );

    await service.updateMemberSkillLevel(roomCode, first.id, 3);
    const updated = storedDocument(store).members;
    assert.equal(
      updated.find((member) => member.id === first.id)?.skillLevel,
      3,
    );
    assert.equal(
      updated.find((member) => member.id === second.id)?.affiliation,
      "A".repeat(40),
    );

    await service.deleteMember(roomCode, first.id);
    assert.deepEqual(
      storedDocument(store).members.map((member) => member.id),
      [second.id],
    );
  });

  test("new rooms and every match state write semantic v5 keys", async () => {
    const store = new MockRoomDocumentStore();
    const service = serviceWith(store);
    const roomCode = await service.createRoom({ name: "League" });

    assert.equal(store.record?.metadata.schemaVersion, 5);
    await service.addMember(roomCode, "Alpha", 8);
    await service.addMember(roomCode, "Beta", 5);
    await service.generateSchedule(roomCode);

    const scheduled = storedDocument(store).matches[0];
    assert.ok(scheduled);
    assert.equal(scheduled.status, "scheduled");
    assert.deepEqual(Object.keys(scheduled).sort(), [
      "id",
      "playerA",
      "playerB",
      "roundIndex",
      "sequenceIndex",
      "status",
    ]);
    assert.deepEqual(scheduled.playerA, {
      memberId: ids[0],
      displayName: "Alpha",
      skillLevel: 8,
    });
    assert.deepEqual(scheduled.playerB, {
      memberId: ids[1],
      displayName: "Beta",
      skillLevel: 5,
    });

    await service.saveMatchDraft(roomCode, {
      matchId: scheduled.id,
      operation: {
        id: createUuidV7String(),
        matchId: scheduled.id,
        generation: scheduled.id,
        changes: [
          { setIndex: 0, player: "A", delta: 1 },
          { setIndex: 0, player: "B", delta: 0 },
        ],
      },
    });
    const inProgress = storedDocument(store).matches[0];
    assert.ok(inProgress);
    assert.equal(inProgress.status, "in_progress");
    assert.equal("draft" in inProgress, true);
    assert.equal("sets" in inProgress, false);

    await service.saveMatchDraft(roomCode, {
      matchId: scheduled.id,
      operation: {
        id: createUuidV7String(),
        matchId: scheduled.id,
        generation: scheduled.id,
        changes: [
          { setIndex: 0, player: "A", delta: 10 },
          { setIndex: 0, player: "B", delta: 7 },
          { setIndex: 1, player: "A", delta: 11 },
          { setIndex: 1, player: "B", delta: 8 },
        ],
      },
    });
    const completed = storedDocument(store).matches[0];
    assert.ok(completed);
    assert.equal(completed.status, "completed");
    assert.equal("sets" in completed, true);
    assert.equal("draft" in completed, false);
    assert.doesNotMatch(
      JSON.stringify(store.record?.data),
      /playerAMemberId|playerBMemberId/,
    );
  });

  test("detailed matches persist one initial server and swap it without changing scores", async () => {
    const store = new MockRoomDocumentStore();
    let randomCalls = 0;
    const service = serviceWith(store, {
      randomInt: () => {
        randomCalls += 1;
        return 0;
      },
    });
    const roomCode = await service.createRoom({ name: "League" });
    await service.addMember(roomCode, "Alpha");
    await service.addMember(roomCode, "Beta");
    await service.generateSchedule(roomCode);
    const match = storedDocument(store).matches[0];
    assert.ok(match);

    const seeded = await service.ensureMatchSetInitialServer(roomCode, {
      matchId: match.id,
      setIndex: 0,
    });
    assert.equal(seeded.kind, "draft");
    assert.deepEqual(storedDocument(store).matches[0], {
      ...match,
      status: "in_progress",
      draft: {
        activeSetIndex: 0,
        sets: [{ initialServer: "A", playerAScore: 0, playerBScore: 0 }],
        updatedAt: now.toISOString(),
      },
    });
    assert.equal(randomCalls, 1);

    const revisionBeforeUnchanged = store.record?.revision;
    const replaceCallsBeforeUnchanged = store.replaceCalls;
    const unchanged = await service.ensureMatchSetInitialServer(roomCode, {
      matchId: match.id,
      setIndex: 0,
    });
    assert.equal(unchanged.revision, revisionBeforeUnchanged);
    assert.equal(store.replaceCalls, replaceCallsBeforeUnchanged);
    assert.equal(randomCalls, 1);

    await service.changeMatchDraftScore(roomCode, {
      id: createUuidV7String(),
      matchId: match.id,
      generation: match.id,
      changes: [{ setIndex: 0, player: "A", delta: 1 }],
    });
    assert.deepEqual(storedDocument(store).matches[0]?.draft?.sets[0], {
      initialServer: "A",
      playerAScore: 1,
      playerBScore: 0,
    });
    assert.equal(randomCalls, 1);

    await service.swapMatchSetServer(roomCode, {
      matchId: match.id,
      setIndex: 0,
    });
    assert.deepEqual(storedDocument(store).matches[0]?.draft?.sets[0], {
      initialServer: "B",
      playerAScore: 1,
      playerBScore: 0,
    });
  });

  test("server initialization reuses the random choice after a CAS conflict", async () => {
    const store = new MockRoomDocumentStore();
    let randomCalls = 0;
    const service = serviceWith(store, {
      randomInt: () => {
        randomCalls += 1;
        return 1;
      },
    });
    const roomCode = await service.createRoom({ name: "League" });
    await service.addMember(roomCode, "Alpha");
    await service.addMember(roomCode, "Beta");
    await service.generateSchedule(roomCode);
    const match = storedDocument(store).matches[0];
    assert.ok(match);
    store.conflictsRemaining = 1;
    store.onConflict = (record) => ({
      ...record,
      revision: record.revision + 1,
    });

    await service.ensureMatchSetInitialServer(roomCode, {
      matchId: match.id,
      setIndex: 0,
    });

    assert.equal(randomCalls, 1);
    assert.equal(storedDocument(store).matches[0]?.status, "in_progress");
    assert.deepEqual(storedDocument(store).matches[0]?.draft?.sets[0], {
      initialServer: "B",
      playerAScore: 0,
      playerBScore: 0,
    });
  });

  test("winner-only matches never persist server information", async () => {
    const store = new MockRoomDocumentStore();
    const service = serviceWith(store);
    const roomCode = await service.createRoom({
      name: "Winner only",
      detailedScoreEnabled: false,
    });
    await service.addMember(roomCode, "Alpha");
    await service.addMember(roomCode, "Beta");
    await service.generateSchedule(roomCode);
    const match = storedDocument(store).matches[0];
    assert.ok(match);

    await assert.rejects(
      service.ensureMatchSetInitialServer(roomCode, {
        matchId: match.id,
        setIndex: 0,
      }),
      /세부 점수 방에서만 서브를 기록할 수 있습니다/,
    );
    await service.selectMatchSetWinner(roomCode, {
      matchId: match.id,
      setIndex: 0,
      winner: "A",
    });
    const set = storedDocument(store).matches[0]?.draft?.sets[0];
    assert.deepEqual(set, { winner: "A" });
    assert.equal(set && "initialServer" in set, false);
  });

  test("v1 reads stay read-only and the first mutation rewrites the whole document as v5", async () => {
    const store = new MockRoomDocumentStore();
    const service = serviceWith(store);
    const roomCode = await service.createRoom({ name: "League" });
    await service.addMember(roomCode, "Alpha");
    await service.addMember(roomCode, "Beta");
    await service.generateSchedule(roomCode);
    const latest = storedDocument(store);
    const match = latest.matches[0];
    assert.ok(match);
    const revision = store.record?.revision;
    if (store.record) {
      store.record.metadata = {
        schemaVersion: 1,
        name: latest.room.name,
        phase: latest.room.phase,
        scoreMode: latest.room.scoreMode,
        handicapEnabled: latest.room.handicap.enabled,
      };
      store.record.data = legacyDocument(latest);
    }
    store.replaceCalls = 0;

    const before = await service.loadRoomSnapshot(roomCode);
    assert.equal(store.replaceCalls, 0);
    assert.equal(store.record?.revision, revision);
    assert.equal(store.record?.metadata.schemaVersion, 1);
    assert.equal(before?.matches[0]?.id, match.id);
    assert.equal(
      before?.matches[0]?.player_a_member_id,
      match.playerA.memberId,
    );

    await service.changeMatchDraftScore(roomCode, {
      id: createUuidV7String(),
      matchId: match.id,
      generation: match.id,
      changes: [{ setIndex: 0, player: "A", delta: 1 }],
    });

    const migrated = storedDocument(store);
    assert.equal(store.record?.metadata.schemaVersion, 5);
    assert.equal(store.replaceCalls, 1);
    assert.equal(migrated.matches[0]?.id, match.id);
    assert.equal(migrated.matches[0]?.playerA.memberId, match.playerA.memberId);
    assert.equal(migrated.matches[0]?.playerA.displayName, "Alpha");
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
    assert.equal(
      editSnapshot?.room.realtimeKey,
      viewSnapshot?.room.realtimeKey,
    );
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
      id: createUuidV7String(),
      matchId,
      generation: matchId,
      changes: [{ setIndex: 0, player: "A", delta: 1 }],
    });
    store.conflictsRemaining = 1;
    store.onConflict = (record) => {
      const decoded = decodeRecord(record);
      const document = structuredClone(decoded.document);
      const match = document.matches[0];
      assert.equal(match?.status, "in_progress");
      document.scoreState = applyScoreOperation(roomScoreState(document), {
        id: createUuidV7String(),
        matchId,
        generation: matchId,
        changes: [{ setIndex: 0, player: "A", delta: 1 }],
      });
      match.draft.sets = projectScoreSets(
        document.scoreState,
        matchId,
        match.draft.sets,
      );
      return {
        ...record,
        ...encodeStoredRoomDocument(document, decoded.source),
        revision: record.revision + 1,
      };
    };

    await service.changeMatchDraftScore(roomCode, {
      id: createUuidV7String(),
      matchId,
      generation: matchId,
      changes: [{ setIndex: 0, player: "A", delta: 1 }],
    });
    const snapshot = await service.loadRoomSnapshot(roomCode);
    assert.equal(snapshot?.matches[0]?.draft?.sets[0]?.playerAScore, 3);
  });

  test("approved operation retry is durable and rejected for viewers or mutated payloads", async () => {
    const store = new MockRoomDocumentStore();
    const service = serviceWith(store);
    const roomCode = await service.createRoom({ name: "League" });
    await service.addMember(roomCode, "Alpha");
    await service.addMember(roomCode, "Beta");
    await service.generateSchedule(roomCode);
    const matchId = (await service.loadRoomSnapshot(roomCode))?.matches[0]?.id;
    assert.ok(matchId);
    const operation = {
      id: createUuidV7String(),
      matchId,
      generation: matchId,
      changes: [{ setIndex: 0, player: "A" as const, delta: 1 }],
    };
    const saved = await service.changeMatchDraftScore(roomCode, operation);
    const writes = store.replaceCalls;
    const duplicate = await service.changeMatchDraftScore(roomCode, operation);
    assert.equal(duplicate.revision, saved.revision);
    assert.equal(store.replaceCalls, writes);
    assert.deepEqual(
      duplicate.snapshot.scoreState.operations[operation.id],
      operation,
    );
    await assert.rejects(
      service.changeMatchDraftScore(roomCode, {
        ...operation,
        changes: [{ setIndex: 0, player: "A", delta: 2 }],
      }),
    );
    const viewer = [...store.accessCodes.entries()].find(
      ([, access]) => access.mode === "view",
    )?.[0];
    assert.ok(viewer);
    await assert.rejects(service.changeMatchDraftScore(viewer, operation));
    await service.completeRoom(roomCode);
    const completedWrites = store.replaceCalls;
    await service.changeMatchDraftScore(roomCode, operation);
    assert.equal(store.replaceCalls, completedWrites);
    await assert.rejects(
      service.changeMatchDraftScore(roomCode, {
        ...operation,
        id: createUuidV7String(),
      }),
    );
  });

  test("concurrent identical requests commit once and batch validation is atomic", async () => {
    const store = new MockRoomDocumentStore();
    const service = serviceWith(store);
    const roomCode = await service.createRoom({ name: "League" });
    await service.addMember(roomCode, "Alpha");
    await service.addMember(roomCode, "Beta");
    await service.generateSchedule(roomCode);
    const matchId = (await service.loadRoomSnapshot(roomCode))?.matches[0]?.id;
    assert.ok(matchId);
    const operation = {
      id: createUuidV7String(),
      matchId,
      generation: matchId,
      changes: [
        { setIndex: 0, player: "A" as const, delta: 5 },
        { setIndex: 0, player: "B" as const, delta: 3 },
      ],
    };
    const revision = store.record?.revision;
    const results = await Promise.all([
      service.changeMatchDraftScore(roomCode, operation),
      service.changeMatchDraftScore(roomCode, operation),
    ]);
    assert.equal(store.record?.revision, (revision ?? 0) + 1);
    assert.equal(results[0].revision, results[1].revision);
    assert.equal(
      results[0].snapshot.matches[0]?.draft?.sets[0]?.playerAScore,
      5,
    );
    await service.changeMatchDraftScore(roomCode, {
      id: createUuidV7String(),
      matchId,
      generation: matchId,
      changes: [{ setIndex: 0, player: "A", delta: 1 }],
    });
    await service.saveMatchDraft(roomCode, {
      matchId,
      operation: {
        id: createUuidV7String(),
        matchId,
        generation: matchId,
        changes: [
          { setIndex: 0, player: "A", delta: 5 },
          { setIndex: 0, player: "B", delta: 1 },
        ],
      },
    });
    const snapshot = await service.loadRoomSnapshot(roomCode);
    assert.equal(snapshot?.matches[0]?.draft?.sets[0]?.playerAScore, 11);
    assert.equal(snapshot?.matches[0]?.draft?.sets[0]?.playerBScore, 4);
    const writes = store.replaceCalls;
    await assert.rejects(
      service.changeMatchDraftScore(roomCode, {
        ...operation,
        id: createUuidV7String(),
        changes: [
          { setIndex: 0, player: "A", delta: 1 },
          { setIndex: 6, player: "B", delta: 1 },
        ],
      }),
    );
    await assert.rejects(
      service.changeMatchDraftScore(roomCode, {
        ...operation,
        id: createUuidV7String(),
        generation: createUuidV7String(),
      }),
    );
    await assert.rejects(
      service.saveMatchDraft(roomCode, {
        matchId,
        activeSetIndex: 0,
        sets: [{ playerAScore: 1 }],
      }),
    );
    assert.equal(store.replaceCalls, writes);
  });

  test("handicap is seeded once and approved completion retries preserve the result", async () => {
    const store = new MockRoomDocumentStore();
    const service = serviceWith(store);
    const roomCode = await service.createRoom({ name: "Handicap" });
    await service.updateRoomHandicapSettings(roomCode, {
      enabled: true,
      formula: "1+1",
      maxHandicap: 5,
    });
    await service.updateRoomMatchFormat(roomCode, {
      matchFormat: "FT1",
      scoringRule: { bestOfSets: 1, targetPoints: 11, winBy: 2 },
    });
    await service.addMember(roomCode, "Alpha", 10);
    await service.addMember(roomCode, "Beta", 5);
    await service.generateSchedule(roomCode);
    const snapshot = await service.loadRoomSnapshot(roomCode);
    const matchId = snapshot?.matches[0]?.id;
    assert.ok(snapshot);
    assert.ok(matchId);
    const baseline = snapshot.scoreState.matches[matchId];
    const operation = {
      id: createUuidV7String(),
      matchId,
      generation: baseline.generation,
      changes: [
        {
          setIndex: 0,
          player: "A" as const,
          delta: 11 - (baseline.sets[0]?.playerAScore ?? 0),
        },
      ],
    };
    const saved = await service.changeMatchDraftScore(roomCode, operation);
    assert.equal(saved.kind, "final");
    assert.equal(
      saved.snapshot.matches[0]?.sets[0]?.playerBScore,
      baseline.sets[0]?.playerBScore,
    );
    assert.deepEqual(saved.snapshot.scoreState.matches[matchId], baseline);
    const writes = store.replaceCalls;
    const retry = await service.changeMatchDraftScore(roomCode, operation);
    assert.equal(retry.revision, saved.revision);
    assert.equal(store.replaceCalls, writes);
    assert.deepEqual(
      retry.snapshot.matches[0]?.sets,
      saved.snapshot.matches[0]?.sets,
    );
    const lateServerInitialization = await service.ensureMatchSetInitialServer(
      roomCode,
      {
        matchId,
        setIndex: 0,
      },
    );
    assert.equal(lateServerInitialization.revision, saved.revision);
    assert.equal(store.replaceCalls, writes);
    assert.equal(
      lateServerInitialization.snapshot.matches[0]?.status,
      "completed",
    );
    assert.deepEqual(
      lateServerInitialization.snapshot.matches[0]?.sets,
      saved.snapshot.matches[0]?.sets,
    );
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
      const decoded = decodeRecord(record);
      const document = structuredClone(decoded.document);
      document.members.push({
        id: ids[3],
        displayName: "Gamma",
        skillLevel: 10,
      });
      return {
        ...record,
        ...encodeStoredRoomDocument(document, decoded.source),
        revision: record.revision + 1,
      };
    };

    await assert.rejects(
      service.generateSchedule(roomCode),
      /대진 생성 후에는 참가자 관리를 변경할 수 없습니다/,
    );
    const document = storedDocument(store);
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
      matchId: match.id,
      operation: {
        id: createUuidV7String(),
        matchId: match.id,
        generation: match.id,
        changes: [
          { setIndex: 0, player: "A", delta: 11 },
          { setIndex: 0, player: "B", delta: 7 },
          { setIndex: 1, player: "A", delta: 11 },
          { setIndex: 1, player: "B", delta: 8 },
        ],
      },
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
      matchId: match.id,
      operation: {
        id: createUuidV7String(),
        matchId: match.id,
        generation: match.id,
        changes: [
          { setIndex: 0, player: "A", delta: 11 },
          { setIndex: 0, player: "B", delta: 7 },
          { setIndex: 1, player: "A", delta: 0 },
          { setIndex: 1, player: "B", delta: 0 },
        ],
      },
    });
    const snapshot = await service.loadRoomSnapshot(roomCode);
    const standing = snapshot?.standings.find(
      (candidate) => candidate.memberId === match.player_a_member_id,
    );

    assert.equal(standing?.played, 0);
    assert.equal(standing?.setDiff, 1);
    assert.equal(standing?.pointDiff, 4);
  });

  function storedDocument(store: MockRoomDocumentStore) {
    assert.ok(store.record);
    return decodeRecord(store.record).document;
  }

  function decodeRecord(record: Pick<RoomRecord, "data" | "metadata">) {
    return decodeStoredRoomDocument({
      data: record.data,
      metadata: record.metadata,
    });
  }

  function legacyDocument(document: RoomDocument) {
    const scoringRule = {
      ...document.room.pointRule,
      bestOfSets:
        document.room.matchFormat === "FT1"
          ? 1
          : document.room.matchFormat === "FT2"
            ? 3
            : document.room.matchFormat === "FT3"
              ? 5
              : 7,
    };
    return {
      schemaVersion: 1 as const,
      room: {
        name: document.room.name,
        matchFormat: document.room.matchFormat,
        phase: document.room.phase,
        scoringRule,
        handicap: document.room.handicap,
        detailedScoreEnabled: document.room.scoreMode === "detailed",
      },
      members: document.members,
      matches: document.matches.map((match) => ({
        id: match.id,
        roundIndex: match.roundIndex,
        sequenceIndex: match.sequenceIndex,
        playerAMemberId: match.playerA.memberId,
        playerBMemberId: match.playerB.memberId,
        status: match.status,
        sets:
          match.status === "completed" || match.status === "corrected"
            ? match.sets
            : [],
        draft: match.status === "in_progress" ? match.draft : null,
      })),
    };
  }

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
});
