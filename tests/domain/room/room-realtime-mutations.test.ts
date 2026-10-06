import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { decodeStoredRoomDocument } from "../../../src/domain/room/document-codec.ts";
import type { RoomRealtimeLiveEvent } from "../../../src/domain/room/events.ts";
import type { RoomRealtimePublisher } from "../../../src/server/data/realtime/composition.ts";
import { createUuidV7String } from "../../../src/server/ids.ts";
import { RoomApplicationService } from "../../../src/server/room/application-service.ts";
import type {
  NewRoomRecord,
  RoomAccessRecord,
  RoomDocumentStore,
  RoomRecord,
} from "../../../src/server/room/document-store.ts";

describe("domain / room / room realtime mutations", () => {
  const now = new Date("2026-07-17T00:00:00.000Z");
  const ownerCompetitionId = "0190f000-0000-7000-8000-000000000777";

  type CompetitionPhaseInvalidation = {
    readonly competitionId: string;
  };
  type CompetitionPhaseInvalidator = (
    invalidation: CompetitionPhaseInvalidation,
    options?: { readonly signal?: AbortSignal },
  ) => Promise<void>;
  type FutureRoomApplicationServiceDependencies = NonNullable<
    ConstructorParameters<typeof RoomApplicationService>[1]
  > & {
    readonly competitionPhaseInvalidator: CompetitionPhaseInvalidator;
  };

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
      if (typeof timer === "number") this.timers.delete(timer);
    }

    advanceToBudgetExhaustion() {
      const pending = [...this.timers.values()];
      this.timers.clear();
      for (const callback of pending) callback();
    }

    size() {
      return this.timers.size;
    }
  }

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

  function serviceWithPhaseInvalidator(
    store: CapturingRoomDocumentStore,
    competitionPhaseInvalidator: CompetitionPhaseInvalidator,
    timers = new FakePublicationTimers(),
  ) {
    let id = 1;
    const dependencies = {
      clearTimeout: (timer: unknown) => timers.clearTimeout(timer),
      competitionPhaseInvalidator,
      createUuid: () =>
        `0190f000-0000-7000-8000-${String(id++).padStart(12, "0")}`,
      now: () => now,
      publicationBudgetMs: 500,
      publisher: store.publisher,
      randomInt: () => 0,
      setTimeout: (callback: () => void, delayMs: number) =>
        timers.setTimeout(callback, delayMs),
    } satisfies FutureRoomApplicationServiceDependencies;
    return {
      service: new RoomApplicationService(store, dependencies),
      timers,
    };
  }

  function phaseInvalidationRoomInput(
    overrides: {
      readonly detailedScoreEnabled?: boolean;
      readonly matchFormat?: "FT1" | "FT2";
      readonly scheduleKind?: "round_robin" | "single_elimination";
    } = {},
  ) {
    return {
      name: "Phase invalidation room",
      ownership: {
        ownershipMode: "competition_owned" as const,
        ownerCompetitionId,
        ownerCompetitionViewCode: "C".repeat(22),
        ownerCompetitionNameSnapshot: "Competition",
      },
      ...overrides,
    };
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

    const firstOperation = {
      id: createUuidV7String(),
      matchId: match.id,
      generation: match.id,
      changes: [
        { setIndex: 0, player: "A" as const, delta: 1 },
        { setIndex: 0, player: "B" as const, delta: 0 },
      ],
    };
    await detailedService.saveMatchDraft(detailedRoom, {
      matchId: match.id,
      operation: firstOperation,
    });
    assert.deepEqual(lastProvisionalChange(detailedStore), {
      kind: "score.changed",
      operation: firstOperation,
    });
    const clientMutationId = "0190f000-0000-7000-8000-000000000090";
    const increment = {
      id: clientMutationId,
      matchId: match.id,
      generation: match.id,
      changes: [{ setIndex: 0, player: "A" as const, delta: 1 }],
    };
    await detailedService.changeMatchDraftScore(detailedRoom, increment);
    assert.deepEqual(lastProvisionalChange(detailedStore), {
      kind: "score.changed",
      operation: increment,
    });
    const reset = {
      id: createUuidV7String(),
      matchId: match.id,
      generation: match.id,
      changes: [{ setIndex: 0, player: "A" as const, delta: -2 }],
    };
    await detailedService.changeMatchDraftScore(detailedRoom, reset);
    assert.equal(
      storedDocument(detailedStore).matches[0]?.status,
      "in_progress",
    );
    assert.deepEqual(lastProvisionalChange(detailedStore), {
      kind: "score.changed",
      operation: reset,
    });
    const finalOperation = {
      id: createUuidV7String(),
      matchId: match.id,
      generation: match.id,
      changes: [
        { setIndex: 0, player: "A" as const, delta: 11 },
        { setIndex: 0, player: "B" as const, delta: 7 },
        { setIndex: 1, player: "A" as const, delta: 11 },
        { setIndex: 1, player: "B" as const, delta: 8 },
      ],
    };
    const final = await detailedService.saveMatchDraft(detailedRoom, {
      matchId: match.id,
      operation: finalOperation,
    });
    assert.equal(storedDocument(detailedStore).matches[0]?.status, "completed");
    assert.deepEqual(lastProvisionalChange(detailedStore), {
      kind: "score.changed",
      operation: finalOperation,
    });
    const eventsBeforeRetry = detailedStore.events.length;
    const retry = await detailedService.changeMatchDraftScore(
      detailedRoom,
      finalOperation,
    );
    assert.equal(retry.revision, final.revision);
    assert.equal(detailedStore.events.length, eventsBeforeRetry);
    assert.deepEqual(retry.snapshot.scoreState, final.snapshot.scoreState);
    const eventsBeforeInvalid = detailedStore.events.length;
    const commitsBeforeInvalid = detailedStore.commits.length;
    await assert.rejects(
      detailedService.changeMatchDraftScore(detailedRoom, {
        ...increment,
        id: createUuidV7String(),
        changes: [{ setIndex: 6, player: "A", delta: 1 }],
      }),
    );
    await assert.rejects(
      detailedService.changeMatchDraftScore(detailedRoom, {
        ...increment,
        id: createUuidV7String(),
        changes: [{ setIndex: 0, player: "A", delta: 0.5 }],
      }),
    );
    await assert.rejects(
      detailedService.changeMatchDraftScore(detailedRoom, {
        ...increment,
        changes: [{ setIndex: 0, player: "A", delta: 2 }],
      }),
    );
    assert.equal(detailedStore.events.length, eventsBeforeInvalid);
    assert.equal(detailedStore.commits.length, commitsBeforeInvalid);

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

  test("competition-owned authoritative snapshots use the app-relative Competition route", async () => {
    const store = new CapturingRoomDocumentStore();
    const service = serviceWith(store);
    const roomCode = await service.createRoom(phaseInvalidationRoomInput());

    await service.addMember(roomCode, "Alpha");

    const authoritative = store.events.at(-1);
    assert.equal(authoritative?.status, "authoritative");
    if (authoritative?.status !== "authoritative") return;
    assert.equal(
      authoritative.snapshot.room.competition?.viewUrl,
      `/c/${"C".repeat(22)}`,
    );
  });

  test("unchanged canonical phase skips competition invalidation for member, settings, and score commits", async () => {
    const store = new CapturingRoomDocumentStore();
    const invalidations: CompetitionPhaseInvalidation[] = [];
    const { service, timers } = serviceWithPhaseInvalidator(
      store,
      async (invalidation) => {
        invalidations.push(invalidation);
      },
    );
    const roomCode = await service.createRoom(phaseInvalidationRoomInput());

    // Given setup-phase member and settings commits
    await service.addMember(roomCode, "Alpha");
    const alpha = storedDocument(store).members[0];
    assert.ok(alpha);
    await service.updateMemberSkillLevel(roomCode, alpha.id, 8);
    await service.updateRoomDetailedScoreSetting(roomCode, false);
    assert.equal(invalidations.length, 0);

    // Given a league room whose schedule transition has already invalidated
    await service.addMember(roomCode, "Beta");
    await service.generateSchedule(roomCode);
    const invalidationsAfterSchedule = invalidations.length;
    const match = storedDocument(store).matches[0];
    assert.ok(match);

    // When a score commit leaves the canonical league phase unchanged
    await service.selectMatchSetWinner(roomCode, {
      matchId: match.id,
      setIndex: 0,
      winner: "A",
    });

    // Then no additional competition invalidation is emitted
    assert.equal(invalidations.length, invalidationsAfterSchedule);
    assert.equal(timers.size(), 0);
  });

  test("setup to league schedule generation invalidates exactly once after commit", async () => {
    const store = new CapturingRoomDocumentStore();
    const observations: Array<
      CompetitionPhaseInvalidation & {
        readonly committedPhase: "setup" | "league" | "completed";
        readonly committedRevision: number | undefined;
      }
    > = [];
    const { service, timers } = serviceWithPhaseInvalidator(
      store,
      async (invalidation) => {
        store.timeline.push("competition:invalidate");
        observations.push({
          ...invalidation,
          committedPhase: storedDocument(store).room.phase,
          committedRevision: store.record?.revision,
        });
      },
    );
    const roomCode = await service.createRoom(phaseInvalidationRoomInput());
    await service.addMember(roomCode, "Alpha");
    await service.addMember(roomCode, "Beta");
    store.timeline.length = 0;

    // When setup commits a generated schedule
    await service.generateSchedule(roomCode);

    // Then invalidation sees the canonical post-commit league row exactly once
    assert.deepEqual(observations, [
      {
        committedPhase: "league",
        committedRevision: 4,
        competitionId: ownerCompetitionId,
      },
    ]);
    assert.ok(
      store.timeline.indexOf("database:replace") <
        store.timeline.indexOf("competition:invalidate"),
    );
    assert.equal(timers.size(), 0);
  });

  test("explicit room completion invalidates exactly once after its commit", async () => {
    const store = new CapturingRoomDocumentStore();
    const invalidations: CompetitionPhaseInvalidation[] = [];
    const { service, timers } = serviceWithPhaseInvalidator(
      store,
      async (invalidation) => {
        invalidations.push(invalidation);
      },
    );
    const roomCode = await service.createRoom(phaseInvalidationRoomInput());
    await service.addMember(roomCode, "Alpha");
    await service.addMember(roomCode, "Beta");
    await service.generateSchedule(roomCode);
    const beforeCompletion = invalidations.length;

    // When the room is explicitly completed
    await service.completeRoom(roomCode);

    // Then only that phase-changing commit adds one completed invalidation
    assert.deepEqual(invalidations.slice(beforeCompletion), [
      {
        competitionId: ownerCompetitionId,
      },
    ]);
    assert.equal(timers.size(), 0);
  });

  test("automatic single-elimination completion invalidates exactly once", async () => {
    const store = new CapturingRoomDocumentStore();
    const invalidations: CompetitionPhaseInvalidation[] = [];
    const { service, timers } = serviceWithPhaseInvalidator(
      store,
      async (invalidation) => {
        invalidations.push(invalidation);
      },
    );
    const roomCode = await service.createRoom(
      phaseInvalidationRoomInput({
        detailedScoreEnabled: false,
        matchFormat: "FT1",
        scheduleKind: "single_elimination",
      }),
    );
    await service.addMember(roomCode, "Alpha");
    await service.addMember(roomCode, "Beta");
    await service.generateSchedule(roomCode);
    const match = storedDocument(store).matches[0];
    assert.ok(match);
    const beforeFinal = invalidations.length;

    // When the only elimination match produces the champion
    await service.selectMatchSetWinner(roomCode, {
      matchId: match.id,
      setIndex: 0,
      winner: "A",
    });

    // Then automatic league-to-completed invalidation is emitted once
    assert.equal(storedDocument(store).room.phase, "completed");
    assert.deepEqual(invalidations.slice(beforeFinal), [
      {
        competitionId: ownerCompetitionId,
      },
    ]);
    assert.equal(timers.size(), 0);
  });

  test("CAS conflicts invalidate only the successful phase-changing commit", async () => {
    const store = new CapturingRoomDocumentStore();
    const invalidations: CompetitionPhaseInvalidation[] = [];
    const { service, timers } = serviceWithPhaseInvalidator(
      store,
      async (invalidation) => {
        store.timeline.push("competition:invalidate");
        invalidations.push(invalidation);
      },
    );
    const roomCode = await service.createRoom(phaseInvalidationRoomInput());
    await service.addMember(roomCode, "Alpha");
    await service.addMember(roomCode, "Beta");
    store.conflictsRemaining = 1;
    store.timeline.length = 0;

    // When schedule generation retries one CAS conflict
    await service.generateSchedule(roomCode);

    // Then the failed attempt does not invalidate and the committed retry does
    assert.deepEqual(invalidations, [
      {
        competitionId: ownerCompetitionId,
      },
    ]);
    assert.equal(
      store.timeline.filter((entry) => entry === "database:replace").length,
      2,
    );
    assert.equal(store.commits.length, 3);
    assert.equal(store.timeline.at(-1), "competition:invalidate");
    assert.equal(timers.size(), 0);
  });

  test("invalidator rejection preserves the committed Room row without another write", async () => {
    const store = new CapturingRoomDocumentStore();
    const invalidations: CompetitionPhaseInvalidation[] = [];
    const { service, timers } = serviceWithPhaseInvalidator(
      store,
      async (invalidation) => {
        invalidations.push(invalidation);
        throw new Error("forced invalidation failure");
      },
    );
    const roomCode = await service.createRoom(phaseInvalidationRoomInput());
    await service.addMember(roomCode, "Alpha");
    await service.addMember(roomCode, "Beta");
    const commitsBeforeSchedule = store.commits.length;

    // When post-commit competition invalidation rejects
    const result = await service.generateSchedule(roomCode);

    // Then the Room commit remains authoritative and is not written again
    assert.equal(result.changed, true);
    assert.equal(result.realtime.authoritative, "failed");
    assert.equal(storedDocument(store).room.phase, "league");
    assert.equal(store.commits.length, commitsBeforeSchedule + 1);
    assert.equal(invalidations.length, 1);
    assert.equal(timers.size(), 0);
  });

  test("invalidation budget exhaustion preserves one Room commit and clears timers", async () => {
    const store = new CapturingRoomDocumentStore();
    const timers = new FakePublicationTimers();
    let resolveInvalidationStarted: (() => void) | undefined;
    const invalidationStarted = new Promise<void>((resolve) => {
      resolveInvalidationStarted = resolve;
    });
    const signals: AbortSignal[] = [];
    const { service } = serviceWithPhaseInvalidator(
      store,
      async (_invalidation, options) => {
        resolveInvalidationStarted?.();
        const signal = options?.signal;
        if (!signal) throw new Error("missing publication budget signal");
        signals.push(signal);
        await new Promise<void>((_resolve, reject) => {
          signal.addEventListener(
            "abort",
            () => reject(new Error("invalidation budget exhausted")),
            { once: true },
          );
        });
      },
      timers,
    );
    const roomCode = await service.createRoom(phaseInvalidationRoomInput());
    await service.addMember(roomCode, "Alpha");
    await service.addMember(roomCode, "Beta");
    const commitsBeforeSchedule = store.commits.length;

    // When invalidation consumes the remaining shared publication budget
    const mutation = service.generateSchedule(roomCode);
    const firstCompletion = await Promise.race([
      invalidationStarted.then(() => "invalidation-started" as const),
      mutation.then(() => "mutation-completed" as const),
    ]);
    assert.equal(firstCompletion, "invalidation-started");
    assert.equal(timers.size(), 1);
    timers.advanceToBudgetExhaustion();
    const result = await mutation;

    // Then timeout is best-effort and cannot roll back or repeat the Room write
    assert.equal(result.changed, true);
    assert.equal(result.realtime.authoritative, "failed");
    assert.equal(storedDocument(store).room.phase, "league");
    assert.equal(store.commits.length, commitsBeforeSchedule + 1);
    assert.equal(signals.length, 1);
    assert.equal(signals[0]?.aborted, true);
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
      id: clientMutationId,
      matchId: match.id,
      generation: match.id,
      changes: [{ setIndex: 0, player: "A", delta: 1 }],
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
