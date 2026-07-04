import assert from "node:assert/strict";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { scoringRuleForFormat } from "../src/server/tournament.ts";

test("room access is shared and participant changes stop after schedule creation", async () => {
  const dbPath = join(mkdtempSync(join(tmpdir(), "ttscore-")), "test.sqlite");
  process.env.TTSCORE_DB_PATH = dbPath;

  const {
    addMember,
    createRoom,
    deleteMember,
    generateSchedule,
    getRoomByCode,
    loadRoomSnapshot,
    moveMember,
    saveMatchDraft,
    submitResult,
  } = await import("../src/server/rooms.ts");

  const roomCode = await createRoom({
    name: "",
    maxPlayers: null,
    allowGuests: true,
    autoApprove: true,
    matchFormat: "FT1",
    resultPolicy: "confirm",
    tournamentMode: "round_robin",
    scoringRule: scoringRuleForFormat("FT1"),
    groupCount: 2,
    knockoutQualifiersPerGroup: 2,
  });
  const setupRoom = getRoomByCode(roomCode);

  assert.ok(setupRoom);

  await addMember(setupRoom, "Alpha");
  await addMember(setupRoom, "Beta");

  const setupSnapshot = await loadRoomSnapshot(roomCode, "http://test.local");
  assert.ok(setupSnapshot);
  assert.equal(setupSnapshot.members.length, 2);
  assert.deepEqual(
    setupSnapshot.members.map((member) => member.displayName),
    ["Alpha", "Beta"],
  );

  await moveMember(setupRoom, setupSnapshot.members[1].id, "up");

  const movedSnapshot = await loadRoomSnapshot(roomCode, "http://test.local");
  assert.ok(movedSnapshot);
  assert.deepEqual(
    movedSnapshot.members.map((member) => member.displayName),
    ["Beta", "Alpha"],
  );

  await deleteMember(setupRoom, movedSnapshot.members[0].id);
  await addMember(setupRoom, "Beta");
  await generateSchedule(setupRoom);

  const runningSnapshot = await loadRoomSnapshot(roomCode, "http://test.local");
  assert.ok(runningSnapshot);
  assert.equal(runningSnapshot.matches.length, 1);

  await assert.rejects(
    addMember(setupRoom, "Gamma"),
    /대진 생성 후에는 참가자 관리를 변경할 수 없습니다./,
  );
  await assert.rejects(
    deleteMember(setupRoom, runningSnapshot.members[0].id),
    /대진 생성 후에는 참가자 관리를 변경할 수 없습니다./,
  );
  await assert.rejects(
    moveMember(setupRoom, runningSnapshot.members[0].id, "down"),
    /대진 생성 후에는 참가자 관리를 변경할 수 없습니다./,
  );

  const match = runningSnapshot.matches[0];
  assert.ok(match);

  await saveMatchDraft(setupRoom, {
    matchId: match.id,
    activeSetIndex: 0,
    swapped: true,
    sets: [{ playerAScore: 3, playerBScore: 5 }],
  });

  const draftSnapshot = await loadRoomSnapshot(roomCode, "http://test.local");
  assert.equal(draftSnapshot?.matches[0]?.draft?.swapped, true);

  await submitResult(setupRoom, {
    matchId: match.id,
    sets: [{ playerAScore: 11, playerBScore: 7 }],
  });

  const completedSnapshot = await loadRoomSnapshot(
    roomCode,
    "http://test.local",
  );
  const completedMatch = completedSnapshot?.matches[0];

  assert.ok(completedSnapshot);
  assert.equal(completedMatch?.status, "completed");
  assert.ok(completedMatch?.confirmed_submission_id);
  assert.equal(completedSnapshot.standings[0]?.wins, 1);
});
