import assert from "node:assert/strict";
import test from "node:test";
import { createCompetitionRoomDocument } from "../../src/competition/room-document.ts";

const members = [
  {
    id: "0190f000-0000-7000-8000-000000000001",
    displayName: "가",
    skillLevel: 5,
  },
  {
    id: "0190f000-0000-7000-8000-000000000002",
    displayName: "나",
    skillLevel: 7,
  },
];
const ownership = {
  ownershipMode: "competition_owned" as const,
  ownerCompetitionId: "0190f000-0000-7000-8000-00000000c001",
  ownerCompetitionViewCode: "ABCDEFGHIJKLMNOPQRSTUV",
  ownerCompetitionNameSnapshot: "봄 대회",
};

test("대회 경기방 문서는 setup 단계의 기본 설정으로 만든다", () => {
  const document = createCompetitionRoomDocument({
    name: "group-a",
    members,
    scheduleKind: "round_robin",
    ownership,
  });
  assert.deepEqual(document.room, {
    name: "group-a",
    matchFormat: "FT2",
    pointRule: { targetPoints: 11, winBy: 2 },
    handicap: { enabled: false },
    archived: false,
    phase: "setup",
    scoreMode: "detailed",
  });
  assert.deepEqual(document.members, members);
  assert.deepEqual(document.matches, []);
  assert.deepEqual(document.ownership, ownership);
});

test("대회 경기방 문서는 설정 입력을 정규화하고 잘못된 소유 관계를 거부한다", () => {
  const document = createCompetitionRoomDocument({
    name: "final",
    members,
    scheduleKind: "single_elimination",
    ownership,
    matchFormat: "FT3",
    detailedScoreEnabled: false,
    handicap: { enabled: true, formula: "2+1", maxHandicap: 50 },
  });
  assert.equal(document.room.scoreMode, "winner_only");
  assert.deepEqual(document.room.handicap, {
    enabled: true,
    formula: "2+1",
    maxHandicap: 10,
  });
  assert.throws(() =>
    createCompetitionRoomDocument({
      name: "x",
      members,
      scheduleKind: "round_robin",
      ownership: { ...ownership, ownerCompetitionViewCode: "short" },
    }),
  );
});
