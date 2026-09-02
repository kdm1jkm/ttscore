import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { decodeStoredRoomDocument } from "../../../src/domain/room/document-codec.ts";
import type { RoomRealtimeLiveEvent } from "../../../src/domain/room/events.ts";
import type { RoomRealtimePublisher } from "../../../src/server/data/realtime/composition.ts";
import { RoomApplicationService } from "../../../src/server/room/application-service.ts";
import type {
  NewRoomRecord,
  RoomAccessRecord,
  RoomDocumentStore,
  RoomRecord,
} from "../../../src/server/room/document-store.ts";

describe("domain / room / room realtime mutations", () => {
  const now = new Date("2026-07-17T00:00:00.000Z");

  class CapturingRoomDocumentStore implements RoomDocumentStore {
    accessCodes = new Map<string, RoomAccessRecord>();
    record: RoomRecord | null = null;
    conflictsRemaining = 0;
    replaceError: Error | null = null;
    failPublishStatuses = new Set<RoomRealtimeLiveEvent["status"]>();
    timeline: string[] = [];
    events: RoomRealtimeLiveEvent[] = [];
    commits: Array<{
      revision: number;
      roomCode: string;
    }> = [];
    publisher: RoomRealtimePublisher = {
      publish: async (event) => {
        this.timeline.push(`broadcast:${event.status}`);
        this.events.push(structuredClone(event));
        if (this.failPublishStatuses.has(event.status)) {
          throw new Error("forced broadcast failure");
        }
      },
    };

    async find(roomId: string) {
      return this.record?.roomId === roomId
        ? structuredClone(this.record)
        : null;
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
        metadata: structuredClone(input.metadata),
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
      document: Pick<RoomRecord, "data" | "metadata">,
    ) {
      this.timeline.push("database:replace");
      if (this.replaceError) {
        throw this.replaceError;
      }
      if (!this.record || this.record.roomId !== roomId) return null;
      if (this.conflictsRemaining > 0) {
        this.conflictsRemaining -= 1;
        return null;
      }
      if (this.record.revision !== expectedRevision) return null;

      this.record = {
        ...this.record,
        data: structuredClone(document.data),
        metadata: structuredClone(document.metadata),
        revision: expectedRevision + 1,
        updatedAt: now,
      };
      this.commits.push({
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
      publisher: store.publisher,
      randomInt: () => 0,
    });
  }

  test("setup mutations commit authoritative member and setting deltas", async () => {
    const store = new CapturingRoomDocumentStore();
    const service = serviceWith(store);
    const roomCode = await service.createRoom({ name: "League" });

    await service.addMember(roomCode, "Alpha", 99, " \u0000 North\u007f ");
    const alpha = storedDocument(store).members[0];
    assert.equal(alpha?.affiliation, "North");
    assert.deepEqual(lastProvisionalChange(store), {
      kind: "member.added",
      member: alpha,
    });

    await service.addMember(roomCode, "Beta", 8);
    const beta = storedDocument(store).members[1];
    assert.ok(beta);

    await service.moveMember(roomCode, beta.id, "up");
    assert.deepEqual(lastProvisionalChange(store), {
      kind: "members.reordered",
      memberIds: [beta.id, alpha?.id],
    });

    await service.shuffleMembers(roomCode);
    assert.deepEqual(lastProvisionalChange(store), {
      kind: "members.reordered",
      memberIds: storedDocument(store).members.map((member) => member.id),
    });

    assert.ok(alpha);
    await service.updateMemberSkillLevel(roomCode, alpha.id, -10);
    assert.deepEqual(lastProvisionalChange(store), {
      kind: "member.skill-updated",
      memberId: alpha.id,
      skillLevel: 1,
    });

    await service.updateRoomMatchFormat(roomCode, {
      matchFormat: "FT3",
      scoringRule: { targetPoints: 11, winBy: 2, bestOfSets: 5 },
    });
    assert.deepEqual(lastProvisionalChange(store), {
      kind: "room.match-format-updated",
      matchFormat: "FT3",
      pointRule: { targetPoints: 11, winBy: 2 },
    });

    await service.updateRoomHandicapSettings(roomCode, {
      enabled: true,
      formula: "2+1",
      maxHandicap: 99,
    });
    assert.deepEqual(lastProvisionalChange(store), {
      kind: "room.handicap-updated",
      handicap: { enabled: true, formula: "2+1", maxHandicap: 10 },
    });

    await service.updateRoomDetailedScoreSetting(roomCode, false);
    assert.deepEqual(lastProvisionalChange(store), {
      kind: "room.score-mode-updated",
      scoreMode: "winner_only",
    });

    await service.deleteMember(roomCode, beta.id);
    assert.deepEqual(lastProvisionalChange(store), {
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
    const detailedDocument = storedDocument(detailedStore);
    const match = detailedDocument.matches[0];
    assert.ok(match);
    assert.deepEqual(lastProvisionalChange(detailedStore), {
      kind: "schedule.generated",
      matches: detailedDocument.matches,
      phase: "league",
    });

    await detailedService.ensureMatchSetInitialServer(detailedRoom, {
      matchId: match.id,
      setIndex: 0,
    });
    const seededMatch = storedDocument(detailedStore).matches[0];
    assert.deepEqual(seededMatch?.status, "in_progress");
    assert.deepEqual(
      seededMatch?.status === "in_progress"
        ? seededMatch.draft.sets
        : undefined,
      [{ initialServer: "A", playerAScore: 0, playerBScore: 0 }],
    );
    assert.deepEqual(lastProvisionalChange(detailedStore), {
      kind: "match.updated",
      match: seededMatch,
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
    assert.deepEqual(lastProvisionalChange(detailedStore), {
      kind: "match.updated",
      match: storedDocument(detailedStore).matches[0],
    });

    const clientMutationId = "0190f000-0000-7000-8000-000000000090";
    await detailedService.changeMatchDraftScore(detailedRoom, {
      clientMutationId,
      delta: 1,
      intent: "step",
      matchId: match.id,
      observedScore: 1,
      player: "A",
      score: 2,
      setIndex: 0,
    });
    assert.deepEqual(lastProvisionalChange(detailedStore), {
      kind: "match.updated",
      match: storedDocument(detailedStore).matches[0],
    });
    assert.equal(
      detailedStore.events.some(
        (event) =>
          event.mutationId === clientMutationId &&
          event.status === "provisional",
      ),
      true,
    );

    await detailedService.changeMatchDraftScore(detailedRoom, {
      matchId: match.id,
      player: "A",
      score: null,
      setIndex: 0,
    });
    const clearedMatch = storedDocument(detailedStore).matches[0];
    assert.equal(clearedMatch?.status, "in_progress");
    assert.deepEqual(lastProvisionalChange(detailedStore), {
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
    const finalMatch = storedDocument(detailedStore).matches[0];
    assert.equal(finalMatch?.status, "completed");
    assert.deepEqual(lastProvisionalChange(detailedStore), {
      kind: "match.updated",
      match: finalMatch,
    });

    await detailedService.completeRoom(detailedRoom);
    assert.deepEqual(lastProvisionalChange(detailedStore), {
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
    const winnerMatch = storedDocument(winnerStore).matches[0];
    assert.ok(winnerMatch);

    await winnerService.selectMatchSetWinner(winnerRoom, {
      matchId: winnerMatch.id,
      setIndex: 0,
      winner: "A",
    });
    assert.deepEqual(lastProvisionalChange(winnerStore), {
      kind: "match.updated",
      match: storedDocument(winnerStore).matches[0],
    });
    const firstWinnerDraft = storedDocument(winnerStore).matches[0];
    assert.equal(firstWinnerDraft?.status, "in_progress");
    assert.deepEqual(
      firstWinnerDraft?.status === "in_progress"
        ? firstWinnerDraft.draft.sets
        : undefined,
      [{ winner: "A" }],
    );

    await winnerService.selectMatchSetWinner(winnerRoom, {
      matchId: winnerMatch.id,
      setIndex: 1,
      winner: "A",
    });
    const completedWinnerMatch = storedDocument(winnerStore).matches[0];
    assert.equal(completedWinnerMatch?.status, "completed");
    assert.deepEqual(
      completedWinnerMatch?.status === "completed"
        ? completedWinnerMatch.sets
        : undefined,
      [{ winner: "A" }, { winner: "A" }],
    );

    await winnerService.selectMatchSetWinner(winnerRoom, {
      matchId: winnerMatch.id,
      setIndex: 0,
      winner: "B",
    });
    const reopenedWinnerMatch = storedDocument(winnerStore).matches[0];
    assert.equal(reopenedWinnerMatch?.status, "in_progress");
    assert.deepEqual(
      reopenedWinnerMatch?.status === "in_progress"
        ? reopenedWinnerMatch.draft.sets
        : undefined,
      [{ winner: "B" }, { winner: "A" }],
    );

    await winnerService.selectMatchSetWinner(winnerRoom, {
      matchId: winnerMatch.id,
      setIndex: 2,
      winner: "B",
    });
    const recompletedWinnerMatch = storedDocument(winnerStore).matches[0];
    assert.equal(recompletedWinnerMatch?.status, "completed");
    assert.deepEqual(
      recompletedWinnerMatch?.status === "completed"
        ? recompletedWinnerMatch.sets
        : undefined,
      [{ winner: "B" }, { winner: "A" }, { winner: "B" }],
    );
  });

  test("unchanged, failed, and conflicted attempts never create extra events", async () => {
    const store = new CapturingRoomDocumentStore();
    const service = serviceWith(store);
    const roomCode = await service.createRoom({ name: "League" });
    await service.addMember(roomCode, "Alpha");
    const member = storedDocument(store).members[0];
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

    const eventsBeforeConflict = store.events.length;
    store.conflictsRemaining = 1;
    await service.addMember(roomCode, "Beta");
    assert.equal(store.commits.length, beforeUnchanged + 1);
    assert.equal(lastProvisionalChange(store)?.kind, "member.added");
    const conflictEvents = store.events.slice(eventsBeforeConflict);
    assert.deepEqual(
      conflictEvents.map((event) => event.status),
      ["provisional", "rejected", "provisional", "authoritative"],
    );
    assert.notEqual(
      conflictEvents[0]?.mutationId,
      conflictEvents[2]?.mutationId,
    );
  });

  test("one logical mutation shares a 500ms publication budget across a CAS retry", async () => {
    class FakePublicationTimers {
      private nextId = 1;
      private readonly timers = new Map<number, () => void>();

      setTimeout(callback: () => void, delayMs: number) {
        assert.equal(delayMs, 500);
        const id = this.nextId++;
        this.timers.set(id, callback);
        return id;
      }

      clearTimeout(timer: unknown) {
        this.timers.delete(timer as number);
      }

      advanceToBudgetExhaustion() {
        const pending = [...this.timers.values()];
        this.timers.clear();
        for (const callback of pending) {
          callback();
        }
      }

      size() {
        return this.timers.size;
      }
    }

    class StalledFirstPublisher implements RoomRealtimePublisher {
      readonly statuses: RoomRealtimeLiveEvent["status"][] = [];
      private readonly firstPublicationStarted: Promise<void>;
      private resolveFirstPublicationStarted: (() => void) | undefined;

      constructor() {
        this.firstPublicationStarted = new Promise((resolve) => {
          this.resolveFirstPublicationStarted = resolve;
        });
      }

      async waitForFirstPublication() {
        await this.firstPublicationStarted;
      }

      publish(
        event: RoomRealtimeLiveEvent,
        options?: { signal?: AbortSignal },
      ) {
        this.statuses.push(event.status);
        if (this.statuses.length === 1) {
          this.resolveFirstPublicationStarted?.();
        }
        if (options?.signal?.aborted) {
          return Promise.reject(new Error("publication budget exhausted"));
        }
        return new Promise<void>((_resolve, reject) => {
          options?.signal?.addEventListener(
            "abort",
            () => reject(new Error("publication budget exhausted")),
            { once: true },
          );
        });
      }
    }

    const timers = new FakePublicationTimers();
    const publisher = new StalledFirstPublisher();
    const store = new CapturingRoomDocumentStore();
    store.publisher = publisher;
    let id = 1;
    const service = new RoomApplicationService(store, {
      clearTimeout: (timer: unknown) => timers.clearTimeout(timer),
      createUuid: () =>
        `0190f000-0000-7000-8000-${String(id++).padStart(12, "0")}`,
      now: () => now,
      publicationBudgetMs: 500,
      publisher,
      randomInt: () => 0,
      setTimeout: (callback: () => void, delayMs: number) =>
        timers.setTimeout(callback, delayMs),
    });
    const roomCode = await service.createRoom({ name: "League" });
    store.conflictsRemaining = 1;

    const mutation = service.updateRoomMatchFormat(roomCode, {
      matchFormat: "FT3",
      scoringRule: { targetPoints: 11, winBy: 2, bestOfSets: 5 },
    });
    await publisher.waitForFirstPublication();
    assert.equal(timers.size(), 1);

    timers.advanceToBudgetExhaustion();
    const result = await mutation;

    assert.equal(store.commits.length, 1);
    assert.deepEqual(publisher.statuses, ["provisional"]);
    assert.equal(result.realtime.provisional, "failed");
    assert.equal(result.realtime.authoritative, "failed");
    assert.equal(timers.size(), 0);
  });

  test("client mutation conflict retry preserves one logical mutation through authoritative success", async () => {
    const store = new CapturingRoomDocumentStore();
    const service = serviceWith(store);
    const roomCode = await service.createRoom({ name: "Detailed" });
    await service.addMember(roomCode, "Alpha");
    await service.addMember(roomCode, "Beta");
    await service.generateSchedule(roomCode);
    const match = storedDocument(store).matches[0];
    assert.ok(match);

    const clientMutationId = "0190f000-0000-7000-8000-000000000090";
    const eventsBeforeConflict = store.events.length;
    store.conflictsRemaining = 1;

    const result = await service.changeMatchDraftScore(roomCode, {
      clientMutationId,
      delta: 1,
      intent: "step",
      matchId: match.id,
      observedScore: 0,
      player: "A",
      score: 1,
      setIndex: 0,
    });

    const conflictEvents = store.events.slice(eventsBeforeConflict);
    assert.deepEqual(
      conflictEvents.map((event) => event.status),
      ["provisional", "rejected", "provisional", "authoritative"],
    );
    assert.equal(
      conflictEvents.every((event) => event.mutationId === clientMutationId),
      true,
    );
    assert.equal(result.revision, store.record?.revision);
  });

  test("sends provisional before persistence and authoritative after persistence", async () => {
    const store = new CapturingRoomDocumentStore();
    const service = serviceWith(store);
    const roomCode = await service.createRoom({ name: "League" });

    const result = await service.addMember(roomCode, "Alpha");
    assert.equal(result.realtime.provisional, "sent");
    assert.equal(result.realtime.authoritative, "sent");
    assert.deepEqual(store.timeline, [
      "broadcast:provisional",
      "database:replace",
      "broadcast:authoritative",
    ]);
    assert.equal(store.events[0]?.status, "provisional");
    const authoritative = store.events[1];
    assert.equal(authoritative?.status, "authoritative");
    if (authoritative?.status !== "authoritative") {
      return;
    }
    assert.equal(authoritative.revision, 2);
    assert.equal(authoritative.snapshot.revision, 2);
    assert.equal(authoritative.snapshot.room.code, store.record?.roomId);
    assert.equal("access" in authoritative.snapshot.room, false);
    assert.equal("shareUrl" in authoritative.snapshot.room, false);
    assert.equal(authoritative.snapshot.members[0]?.displayName, "Alpha");
  });

  test("storage failure rejects the provisional mutation without changing the SOT", async () => {
    const store = new CapturingRoomDocumentStore();
    const service = serviceWith(store);
    const roomCode = await service.createRoom({ name: "League" });
    store.replaceError = new Error("storage failed");

    await assert.rejects(
      service.addMember(roomCode, "Alpha"),
      /storage failed/,
    );
    assert.equal(store.record?.revision, 1);
    assert.deepEqual(
      store.events.map((event) => event.status),
      ["provisional", "rejected"],
    );
    const rejected = store.events[1];
    assert.equal(rejected?.status, "rejected");
    if (rejected?.status === "rejected") {
      assert.equal(rejected.reason, "storage-failed");
    }
  });

  test("Broadcast failure is reported separately after the DB row is saved", async () => {
    const store = new CapturingRoomDocumentStore();
    const service = serviceWith(store);
    const roomCode = await service.createRoom({ name: "League" });
    store.failPublishStatuses.add("authoritative");

    const result = await service.addMember(roomCode, "Alpha");
    assert.equal(result.changed, true);
    assert.equal(result.realtime.provisional, "sent");
    assert.equal(result.realtime.authoritative, "failed");
    assert.equal(store.record?.revision, 2);
  });

  test("provisional Broadcast failure emits a rejection but does not block persistence", async () => {
    const store = new CapturingRoomDocumentStore();
    const service = serviceWith(store);
    const roomCode = await service.createRoom({ name: "League" });
    store.failPublishStatuses.add("provisional");

    const result = await service.addMember(roomCode, "Alpha");
    assert.equal(result.realtime.provisional, "failed");
    assert.equal(result.realtime.authoritative, "sent");
    assert.deepEqual(
      store.events.map((event) => event.status),
      ["provisional", "rejected", "authoritative"],
    );
    const rejected = store.events[1];
    assert.equal(rejected?.status, "rejected");
    if (rejected?.status === "rejected") {
      assert.equal(rejected.reason, "broadcast-failed");
    }
    assert.equal(store.record?.revision, 2);
  });

  test("match save results expose Broadcast delivery delay warnings", async () => {
    const store = new CapturingRoomDocumentStore();
    const service = serviceWith(store);
    const roomCode = await service.createRoom({ name: "League" });
    await service.addMember(roomCode, "Alpha");
    await service.addMember(roomCode, "Beta");
    await service.generateSchedule(roomCode);
    const match = storedDocument(store).matches[0];
    assert.ok(match);

    store.failPublishStatuses.add("authoritative");
    const result = await service.ensureMatchSetInitialServer(roomCode, {
      matchId: match.id,
      setIndex: 0,
    });

    assert.equal(result.kind, "draft");
    assert.equal(result.realtimeWarning, "broadcast-delayed");
    assert.equal(store.record?.revision, 5);
  });

  function storedDocument(store: CapturingRoomDocumentStore) {
    assert.ok(store.record);
    return decodeStoredRoomDocument({
      data: store.record.data,
      metadata: store.record.metadata,
    }).document;
  }

  function lastProvisionalChange(store: CapturingRoomDocumentStore) {
    return [...store.events]
      .reverse()
      .find((event) => event.status === "provisional")?.change;
  }
});
