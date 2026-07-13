import assert from "node:assert/strict";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import {
  displayNameInput,
  maximumDisplayNameLength,
} from "../src/lib/room-rules.ts";
import { scoringRuleForFormat } from "../src/server/tournament.ts";

test("room access is shared and participant changes stop after schedule creation", async () => {
  const dbPath = join(mkdtempSync(join(tmpdir(), "ttscore-")), "test.sqlite");
  process.env.TTSCORE_DB_PATH = dbPath;

  const {
    addMember,
    changeMatchDraftScore,
    createRoom,
    deleteMember,
    generateSchedule,
    getRoomByCode,
    loadRoomSnapshot,
    moveMember,
    saveMatchDraft,
    shuffleMembers,
    updateRoomDetailedScoreSetting,
  } = await import("../src/server/rooms.ts");

  const roomCode = await createRoom({
    name: "",
    matchFormat: "FT1",
    scoringRule: scoringRuleForFormat("FT1"),
  });
  const setupRoom = getRoomByCode(roomCode);

  assert.ok(setupRoom);

  await addMember(setupRoom, "Alpha");
  await addMember(setupRoom, "Beta");
  await assert.rejects(
    addMember(setupRoom, "X".repeat(maximumDisplayNameLength + 1)),
    new RegExp(displayNameInput("").message),
  );

  const setupSnapshot = await loadRoomSnapshot(roomCode, "http://test.local");
  assert.ok(setupSnapshot);
  assert.equal(setupSnapshot.room.shareUrl, `http://test.local/r/${roomCode}`);
  assert.equal(setupSnapshot.room.status, "setup");
  assert.equal(setupSnapshot.room.detailedScoreEnabled, true);
  assert.equal(setupSnapshot.members.length, 2);
  assert.deepEqual(
    setupSnapshot.members.map((member) => member.displayName),
    ["Alpha", "Beta"],
  );

  await updateRoomDetailedScoreSetting(setupRoom, false);
  const winnerOnlySnapshot = await loadRoomSnapshot(
    roomCode,
    "http://test.local",
  );
  assert.equal(winnerOnlySnapshot?.room.detailedScoreEnabled, false);

  await updateRoomDetailedScoreSetting(setupRoom, true);

  await shuffleMembers(setupRoom);

  const shuffledSnapshot = await loadRoomSnapshot(
    roomCode,
    "http://test.local",
  );
  assert.ok(shuffledSnapshot);
  assert.deepEqual(
    shuffledSnapshot.members.map((member) => member.displayName),
    ["Beta", "Alpha"],
  );

  await moveMember(setupRoom, shuffledSnapshot.members[1].id, "up");

  const movedSnapshot = await loadRoomSnapshot(roomCode, "http://test.local");
  assert.ok(movedSnapshot);
  assert.deepEqual(
    movedSnapshot.members.map((member) => member.displayName),
    ["Alpha", "Beta"],
  );

  await deleteMember(setupRoom, movedSnapshot.members[0].id);
  await addMember(setupRoom, "Alpha");
  await generateSchedule(setupRoom, { scheduleVariant: 1 });

  const runningSnapshot = await loadRoomSnapshot(roomCode, "http://test.local");
  assert.ok(runningSnapshot);
  assert.equal(runningSnapshot.matches.length, 1);
  await updateRoomDetailedScoreSetting(setupRoom, false);
  const lockedScoreSettingSnapshot = await loadRoomSnapshot(
    roomCode,
    "http://test.local",
  );
  assert.equal(lockedScoreSettingSnapshot?.room.detailedScoreEnabled, true);
  assert.deepEqual(
    runningSnapshot.matches.map((match) => [
      match.player_a_member_id,
      match.player_b_member_id,
    ]),
    [[runningSnapshot.members[0]?.id, runningSnapshot.members[1]?.id]],
  );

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
  await assert.rejects(
    shuffleMembers(setupRoom),
    /대진 생성 후에는 참가자 관리를 변경할 수 없습니다./,
  );

  const match = runningSnapshot.matches[0];
  assert.ok(match);

  await saveMatchDraft(setupRoom, {
    matchId: match.id,
    activeSetIndex: 0,
    sets: [
      { playerAScore: 0, playerBScore: 0 },
      { playerAScore: 11, playerBScore: 0 },
    ],
  });

  const emptyDraftSnapshot = await loadRoomSnapshot(
    roomCode,
    "http://test.local",
  );
  const emptyDraftMatch = emptyDraftSnapshot?.matches[0];

  assert.equal(emptyDraftMatch?.status, "scheduled");
  assert.equal(emptyDraftMatch?.draft, null);

  await changeMatchDraftScore(setupRoom, {
    delta: 1,
    matchId: match.id,
    player: "A",
    setIndex: 0,
  });
  await changeMatchDraftScore(setupRoom, {
    delta: 1,
    matchId: match.id,
    player: "A",
    setIndex: 0,
  });
  await changeMatchDraftScore(setupRoom, {
    matchId: match.id,
    player: "B",
    score: 3,
    setIndex: 0,
  });

  const draftSnapshot = await loadRoomSnapshot(roomCode, "http://test.local");
  const draftMatch = draftSnapshot?.matches[0];

  assert.equal(draftMatch?.draft?.sets[0]?.playerAScore, 2);
  assert.equal(draftMatch?.draft?.sets[0]?.playerBScore, 3);

  await saveMatchDraft(setupRoom, {
    matchId: match.id,
    activeSetIndex: 0,
    sets: [{ playerAScore: 11, playerBScore: 7 }],
  });

  const completedSnapshot = await loadRoomSnapshot(
    roomCode,
    "http://test.local",
  );
  const completedMatch = completedSnapshot?.matches[0];

  assert.ok(completedSnapshot);
  assert.equal(completedMatch?.status, "completed");
  assert.equal(completedSnapshot.standings[0]?.wins, 1);

  await saveMatchDraft(setupRoom, {
    matchId: match.id,
    activeSetIndex: 0,
    sets: [{ playerAScore: 5, playerBScore: 0 }],
  });

  const reopenedSnapshot = await loadRoomSnapshot(
    roomCode,
    "http://test.local",
  );
  const reopenedMatch = reopenedSnapshot?.matches[0];

  assert.ok(reopenedSnapshot);
  assert.equal(reopenedMatch?.status, "in_progress");
  assert.equal(reopenedMatch?.sets.length, 0);
  assert.equal(reopenedMatch?.draft?.sets[0]?.playerAScore, 5);
  assert.equal(reopenedSnapshot.standings[0]?.wins, 0);

  const ft2RoomCode = await createRoom({
    name: "",
    matchFormat: "FT2",
    scoringRule: scoringRuleForFormat("FT2"),
  });
  const ft2Room = getRoomByCode(ft2RoomCode);

  assert.ok(ft2Room);

  await addMember(ft2Room, "AA");
  await addMember(ft2Room, "BB");
  await generateSchedule(ft2Room, { scheduleVariant: 0 });

  const ft2Snapshot = await loadRoomSnapshot(ft2RoomCode, "http://test.local");
  const ft2Match = ft2Snapshot?.matches[0];

  assert.ok(ft2Match);

  await saveMatchDraft(ft2Room, {
    matchId: ft2Match.id,
    activeSetIndex: 2,
    sets: [
      { playerAScore: 11, playerBScore: 7 },
      { playerAScore: 11, playerBScore: 8 },
      { playerAScore: 0, playerBScore: 0 },
    ],
  });

  const ft2CompletedSnapshot = await loadRoomSnapshot(
    ft2RoomCode,
    "http://test.local",
  );
  const ft2CompletedMatch = ft2CompletedSnapshot?.matches[0];

  assert.equal(ft2CompletedMatch?.status, "completed");
  assert.equal(ft2CompletedMatch?.sets.length, 2);
  assert.equal(ft2CompletedMatch?.draft, null);
});
