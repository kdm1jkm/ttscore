import assert from "node:assert/strict";
import test from "node:test";
import {
  parseStoredRoomDocument,
  type RoomDocumentV2,
  serializeRoomDocument,
} from "../src/domain/room-document.ts";

const memberAId = "018f0000-0000-7000-8000-000000000001";
const memberBId = "018f0000-0000-7000-8000-000000000002";
const matchIds = [
  "018f0000-0000-7000-8000-000000000011",
  "018f0000-0000-7000-8000-000000000012",
  "018f0000-0000-7000-8000-000000000013",
  "018f0000-0000-7000-8000-000000000014",
] as const;
const updatedAt = "2026-07-16T10:00:00.000Z";

function legacyDocument(detailedScoreEnabled = true) {
  const progressSet = detailedScoreEnabled
    ? { playerAScore: 3, playerBScore: 4 }
    : { playerAScore: 0, playerBScore: 0, winner: "A" as const };
  const finalSets = detailedScoreEnabled
    ? [
        { playerAScore: 11, playerBScore: 8 },
        { playerAScore: 11, playerBScore: 9 },
      ]
    : [
        { playerAScore: 0, playerBScore: 0, winner: "A" as const },
        { playerAScore: 0, playerBScore: 0, winner: "A" as const },
      ];

  return {
    schemaVersion: 1 as const,
    room: {
      name: "League",
      matchFormat: "FT2" as const,
      phase: "league" as const,
      scoringRule: { targetPoints: 11, winBy: 2, bestOfSets: 3 },
      handicap: { enabled: true, formula: "1+1" as const, maxHandicap: 5 },
      detailedScoreEnabled,
    },
    members: [
      { id: memberAId, displayName: "Alpha", skillLevel: 7 },
      { id: memberBId, displayName: "Beta", skillLevel: 9 },
    ],
    matches: [
      {
        id: matchIds[0],
        roundIndex: 1,
        sequenceIndex: 1,
        playerAMemberId: memberAId,
        playerBMemberId: memberBId,
        status: "scheduled" as const,
        sets: [],
        draft: null,
      },
      {
        id: matchIds[1],
        roundIndex: 1,
        sequenceIndex: 2,
        playerAMemberId: memberBId,
        playerBMemberId: memberAId,
        status: "in_progress" as const,
        sets: [],
        draft: { activeSetIndex: 0, sets: [progressSet], updatedAt },
      },
      {
        id: matchIds[2],
        roundIndex: 2,
        sequenceIndex: 3,
        playerAMemberId: memberAId,
        playerBMemberId: memberBId,
        status: "completed" as const,
        sets: finalSets,
        draft: null,
      },
      {
        id: matchIds[3],
        roundIndex: 2,
        sequenceIndex: 4,
        playerAMemberId: memberBId,
        playerBMemberId: memberAId,
        status: "corrected" as const,
        sets: finalSets,
        draft: null,
      },
    ],
  };
}

test("v1 documents convert to semantic v2 player snapshots", () => {
  const latest = parseStoredRoomDocument(legacyDocument());

  assert.equal(latest.schemaVersion, 2);
  assert.deepEqual(latest.room, legacyDocument().room);
  assert.deepEqual(latest.members, legacyDocument().members);
  assert.deepEqual(latest.matches[0], {
    id: matchIds[0],
    roundIndex: 1,
    sequenceIndex: 1,
    playerA: {
      memberId: memberAId,
      displayName: "Alpha",
      skillLevel: 7,
    },
    playerB: {
      memberId: memberBId,
      displayName: "Beta",
      skillLevel: 9,
    },
    status: "scheduled",
  });
  assert.deepEqual(latest.matches[1], {
    id: matchIds[1],
    roundIndex: 1,
    sequenceIndex: 2,
    playerA: {
      memberId: memberBId,
      displayName: "Beta",
      skillLevel: 9,
    },
    playerB: {
      memberId: memberAId,
      displayName: "Alpha",
      skillLevel: 7,
    },
    status: "in_progress",
    draft: {
      activeSetIndex: 0,
      sets: [{ playerAScore: 3, playerBScore: 4 }],
      updatedAt,
    },
  });
  assert.deepEqual(latest.matches[2], {
    id: matchIds[2],
    roundIndex: 2,
    sequenceIndex: 3,
    playerA: {
      memberId: memberAId,
      displayName: "Alpha",
      skillLevel: 7,
    },
    playerB: {
      memberId: memberBId,
      displayName: "Beta",
      skillLevel: 9,
    },
    status: "completed",
    sets: [
      { playerAScore: 11, playerBScore: 8 },
      { playerAScore: 11, playerBScore: 9 },
    ],
  });
  assert.equal(latest.matches[3]?.status, "corrected");
});

test("v2 parsing and serialization preserve IDs and semantic fields", () => {
  const latest = parseStoredRoomDocument(legacyDocument());
  const reparsed = parseStoredRoomDocument(latest);
  const serialized = serializeRoomDocument(reparsed);
  const json = JSON.stringify(serialized);

  assert.deepEqual(serialized, latest);
  assert.match(json, new RegExp(memberAId));
  assert.match(json, new RegExp(matchIds[0]));
  assert.match(json, /"roundIndex":1/);
  assert.match(json, /"sequenceIndex":1/);
  assert.match(json, /"status":"scheduled"/);
  assert.match(json, /"updatedAt":"2026-07-16T10:00:00.000Z"/);
  assert.doesNotMatch(json, /playerAMemberId|playerBMemberId/);
  assert.equal("sets" in serialized.matches[0], false);
  assert.equal("draft" in serialized.matches[0], false);
  assert.equal("sets" in serialized.matches[1], false);
  assert.equal("draft" in serialized.matches[2], false);
});

test("winner-only v1 score objects retain their semantic winner field", () => {
  const latest = parseStoredRoomDocument(legacyDocument(false));
  const progress = latest.matches[1];
  const completed = latest.matches[2];

  assert.equal(progress?.status, "in_progress");
  assert.equal(
    progress?.status === "in_progress" ? progress.draft.sets[0]?.winner : null,
    "A",
  );
  assert.equal(completed?.status, "completed");
  assert.equal(
    completed?.status === "completed" ? completed.sets[0]?.winner : null,
    "A",
  );
});

test("v2 rejects player snapshots that diverge from the stable member ID", () => {
  const wrongName = latestDocument();
  wrongName.matches[0].playerA.displayName = "Changed";
  assertInvalid(wrongName);

  const wrongSkill = latestDocument();
  wrongSkill.matches[0].playerA.skillLevel = 10;
  assertInvalid(wrongSkill);

  const unknownMember = latestDocument();
  unknownMember.matches[0].playerA.memberId =
    "018f0000-0000-7000-8000-000000000099";
  assertInvalid(unknownMember);

  const samePlayers = latestDocument();
  samePlayers.matches[0].playerB = structuredClone(
    samePlayers.matches[0].playerA,
  );
  assertInvalid(samePlayers);
});

test("v2 rejects unknown, mixed-version, and status-inconsistent keys", () => {
  const unknownRoot = Object.assign(latestDocument(), { unexpected: true });
  assertInvalid(unknownRoot);

  const mixedMatch = latestDocument();
  Object.assign(mixedMatch.matches[0], { playerAMemberId: memberAId });
  assertInvalid(mixedMatch);

  const scheduledWithSets = latestDocument();
  Object.assign(scheduledWithSets.matches[0], {
    sets: [{ playerAScore: 11, playerBScore: 8 }],
  });
  assertInvalid(scheduledWithSets);

  const progressWithoutDraft = latestDocument();
  Reflect.deleteProperty(progressWithoutDraft.matches[1], "draft");
  assertInvalid(progressWithoutDraft);

  const finalWithoutSets = latestDocument();
  Reflect.deleteProperty(finalWithoutSets.matches[2], "sets");
  assertInvalid(finalWithoutSets);
});

test("v1 compatibility rejects app-impossible status and score shapes", () => {
  const scheduledWithDraft = legacyDocument();
  scheduledWithDraft.matches[0].draft = {
    activeSetIndex: 0,
    sets: [{ playerAScore: 1, playerBScore: 0 }],
    updatedAt,
  };
  assertInvalid(scheduledWithDraft);

  const finalWithoutSets = legacyDocument();
  finalWithoutSets.matches[2].sets = [];
  assertInvalid(finalWithoutSets);
});

test("v2 errors remain generic and serialization refuses v1 documents", () => {
  assert.throws(
    () => parseStoredRoomDocument({ schemaVersion: 2, room: "secret-detail" }),
    { message: "저장된 경기방 데이터를 읽을 수 없습니다." },
  );
  assert.throws(
    () => serializeRoomDocument(legacyDocument() as unknown as RoomDocumentV2),
    { message: "저장된 경기방 데이터를 읽을 수 없습니다." },
  );
});

function latestDocument() {
  return structuredClone(
    parseStoredRoomDocument(legacyDocument()),
  ) as RoomDocumentV2;
}

function assertInvalid(value: unknown) {
  assert.throws(() => parseStoredRoomDocument(value), {
    message: "저장된 경기방 데이터를 읽을 수 없습니다.",
  });
}
