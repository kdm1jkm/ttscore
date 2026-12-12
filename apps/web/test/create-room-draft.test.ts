import assert from "node:assert/strict";
import test from "node:test";
import {
  createRoomDraft,
  createRoomScheduleOptions,
  withDraftMembers,
} from "../app/features/create/create-room-draft.ts";

test("설정 초안은 지정한 이름과 기본 경기 형식을 사용한다", () => {
  assert.deepEqual(createRoomDraft("League"), {
    name: "League",
    matchFormat: "FT2",
    detailedScoreEnabled: true,
    handicap: { enabled: false },
    members: [],
    scheduleVariant: 0,
    shuffleEnabled: false,
  });
});

function draftWithMembers(count: number, scheduleVariant: number) {
  return {
    ...createRoomDraft(),
    members: membersOf(count),
    scheduleVariant,
  };
}

function membersOf(count: number) {
  return Array.from({ length: count }, (_, index) => ({
    id: `m${index}`,
    displayName: `참가자${index + 1}`,
    skillLevel: 10,
  }));
}

test("참가자를 바꿔도 고른 경기 순서가 남아 있으면 유지한다", () => {
  const draft = withDraftMembers(draftWithMembers(5, 1), membersOf(6));

  assert.equal(draft.members.length, 6);
  assert.equal(draft.scheduleVariant, 1);
});

test("참가자를 바꿔 고른 경기 순서가 사라지면 기본 순서로 되돌린다", () => {
  assert.equal(
    withDraftMembers(draftWithMembers(7, 2), membersOf(6)).scheduleVariant,
    0,
  );
  assert.equal(
    withDraftMembers(draftWithMembers(5, 1), membersOf(4)).scheduleVariant,
    0,
  );
});

test("참가자가 2명 미만이면 경기 순서는 기본 순서다", () => {
  assert.equal(
    withDraftMembers(draftWithMembers(5, 1), membersOf(1)).scheduleVariant,
    0,
  );
});

test("경기 순서 후보는 참가자 5명부터 둘 이상이다", () => {
  assert.equal(createRoomScheduleOptions(4).length, 1);
  assert.equal(createRoomScheduleOptions(5).length, 2);
});
