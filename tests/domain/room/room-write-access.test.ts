import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { roomMessages } from "../../../src/domain/room/messages.ts";
import {
  createUuidV7Bytes,
  createUuidV7String,
  uuidBytesToBase64Url,
} from "../../../src/server/ids.ts";
import { RoomApplicationService } from "../../../src/server/room/application-service.ts";
import type {
  NewRoomRecord,
  RoomAccessCode,
  RoomAccessRecord,
  RoomDocumentStore,
  RoomRecord,
} from "../../../src/server/room/document-store.ts";

describe("domain / room / room write access", () => {
  const now = new Date("2026-07-17T00:00:00.000Z");

  class MemoryRoomStore implements RoomDocumentStore {
    accessCodes = new Map<string, RoomAccessRecord>();
    record: RoomRecord | null = null;
    replaceCalls = 0;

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
      _roomCode: string,
      expectedRevision: number,
      document: Pick<RoomRecord, "data" | "metadata">,
    ) {
      this.replaceCalls += 1;
      if (!this.record || this.record.roomId !== roomId) return null;
      if (this.record.revision !== expectedRevision) return null;
      this.record = {
        ...this.record,
        data: structuredClone(document.data),
        metadata: structuredClone(document.metadata),
        revision: expectedRevision + 1,
        updatedAt: now,
      };
      return structuredClone(this.record);
    }

    codeFor(mode: RoomAccessCode["mode"]) {
      const code = [...this.accessCodes.values()].find(
        (access) => access.mode === mode,
      )?.code;
      assert.ok(code);
      return code;
    }
  }

  test("viewer code rejects every room mutation before persistence", async () => {
    const store = new MemoryRoomStore();
    let codeIndex = 0;
    const service = new RoomApplicationService(store, {
      createRoomAccessCode: () => roomCode(codeIndex++),
      now: () => now,
    });
    const editCode = await service.createRoom({ name: "League" });
    await service.addMember(editCode, "Alpha");
    await service.addMember(editCode, "Beta");
    await service.generateSchedule(editCode);
    const snapshot = await service.loadRoomSnapshot(editCode);
    const member = snapshot?.members[0];
    const match = snapshot?.matches[0];
    assert.ok(member);
    assert.ok(match);

    const viewCode = store.codeFor("view");
    const replaceCallsBefore = store.replaceCalls;
    const mutations = [
      () => service.addMember(viewCode, "Gamma"),
      () => service.deleteMember(viewCode, member.id),
      () => service.moveMember(viewCode, member.id, "up"),
      () => service.updateMemberSkillLevel(viewCode, member.id, 8),
      () =>
        service.updateRoomMatchFormat(viewCode, {
          matchFormat: "FT1",
          scoringRule: { bestOfSets: 1, targetPoints: 11, winBy: 2 },
        }),
      () =>
        service.updateRoomHandicapSettings(viewCode, {
          enabled: false,
        }),
      () => service.updateRoomDetailedScoreSetting(viewCode, true),
      () => service.generateSchedule(viewCode),
      () => service.completeRoom(viewCode),
      () =>
        service.saveMatchDraft(viewCode, {
          activeSetIndex: 0,
          matchId: match.id,
          sets: [{ playerAScore: 1, playerBScore: 0 }],
        }),
      () =>
        service.changeMatchDraftScore(viewCode, {
          id: createUuidV7String(),
          matchId: match.id,
          generation: match.id,
          changes: [{ setIndex: 0, player: "A", delta: 1 }],
        }),
      () =>
        service.selectMatchSetWinner(viewCode, {
          matchId: match.id,
          setIndex: 0,
          winner: "A",
        }),
      () =>
        service.ensureMatchSetInitialServer(viewCode, {
          matchId: match.id,
          setIndex: 0,
        }),
      () =>
        service.swapMatchSetServer(viewCode, {
          matchId: match.id,
          setIndex: 0,
        }),
    ];

    for (const mutate of mutations) {
      await assert.rejects(mutate, { message: roomMessages.readOnlyAccess });
    }
    assert.equal(store.replaceCalls, replaceCallsBefore);
  });

  function roomCode(index: number) {
    const bytes = createUuidV7Bytes(now);
    bytes[15] = index + 1;
    return uuidBytesToBase64Url(bytes);
  }
});
