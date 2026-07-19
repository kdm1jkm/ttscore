import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { decodeStoredRoomDocument } from "../../../src/domain/room-document-codec.ts";
import type { RoomRealtimeChange } from "../../../src/domain/room-events.ts";
import { RoomApplicationService } from "../../../src/server/room-application-service.ts";
import type {
  NewRoomRecord,
  RoomAccessRecord,
  RoomDocumentStore,
  RoomRecord,
} from "../../../src/server/room-document-store.ts";

describe("domain / room / room realtime mutations", () => {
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
        data: structuredClone(document.data),
        metadata: structuredClone(document.metadata),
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

    await service.addMember(roomCode, "Alpha", 99, " \u0000 North\u007f ");
    const alpha = storedDocument(store).members[0];
    assert.equal(alpha?.affiliation, "North");
    assert.deepEqual(store.commits.at(-1)?.change, {
      kind: "member.added",
      member: alpha,
    });

    await service.addMember(roomCode, "Beta", 8);
    const beta = storedDocument(store).members[1];
    assert.ok(beta);

    await service.moveMember(roomCode, beta.id, "up");
    assert.deepEqual(store.commits.at(-1)?.change, {
      kind: "members.reordered",
      memberIds: [beta.id, alpha?.id],
    });

    await service.shuffleMembers(roomCode);
    assert.deepEqual(store.commits.at(-1)?.change, {
      kind: "members.reordered",
      memberIds: storedDocument(store).members.map((member) => member.id),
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
      pointRule: { targetPoints: 11, winBy: 2 },
    });

    await service.updateRoomHandicapSettings(roomCode, {
      enabled: true,
      formula: "2+1",
      maxHandicap: 99,
    });
    assert.deepEqual(store.commits.at(-1)?.change, {
      kind: "room.handicap-updated",
      handicap: { enabled: true, formula: "2+1", maxHandicap: 10 },
    });

    await service.updateRoomDetailedScoreSetting(roomCode, false);
    assert.deepEqual(store.commits.at(-1)?.change, {
      kind: "room.score-mode-updated",
      scoreMode: "winner_only",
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
    const detailedDocument = storedDocument(detailedStore);
    const match = detailedDocument.matches[0];
    assert.ok(match);
    assert.deepEqual(detailedStore.commits.at(-1)?.change, {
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
    assert.deepEqual(detailedStore.commits.at(-1)?.change, {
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
    assert.deepEqual(detailedStore.commits.at(-1)?.change, {
      kind: "match.updated",
      match: storedDocument(detailedStore).matches[0],
    });

    await detailedService.changeMatchDraftScore(detailedRoom, {
      delta: 1,
      matchId: match.id,
      player: "A",
      setIndex: 0,
    });
    assert.deepEqual(detailedStore.commits.at(-1)?.change, {
      kind: "match.updated",
      match: storedDocument(detailedStore).matches[0],
    });

    await detailedService.changeMatchDraftScore(detailedRoom, {
      matchId: match.id,
      player: "A",
      score: null,
      setIndex: 0,
    });
    const clearedMatch = storedDocument(detailedStore).matches[0];
    assert.equal(clearedMatch?.status, "in_progress");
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
    const finalMatch = storedDocument(detailedStore).matches[0];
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
    const winnerMatch = storedDocument(winnerStore).matches[0];
    assert.ok(winnerMatch);

    await winnerService.selectMatchSetWinner(winnerRoom, {
      matchId: winnerMatch.id,
      setIndex: 0,
      winner: "A",
    });
    assert.deepEqual(winnerStore.commits.at(-1)?.change, {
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

    store.conflictsRemaining = 1;
    await service.addMember(roomCode, "Beta");
    assert.equal(store.commits.length, beforeUnchanged + 1);
    assert.equal(store.commits.at(-1)?.change.kind, "member.added");
  });

  function storedDocument(store: CapturingRoomDocumentStore) {
    assert.ok(store.record);
    return decodeStoredRoomDocument({
      data: store.record.data,
      metadata: store.record.metadata,
    }).document;
  }
});
