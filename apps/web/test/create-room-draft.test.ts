import assert from "node:assert/strict";
import test from "node:test";
import { createRoomDraft } from "../app/features/create/create-room-draft.ts";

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
