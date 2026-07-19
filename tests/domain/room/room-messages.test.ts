import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { roomMessages } from "../../../src/domain/room-messages.ts";

describe("domain / room / room messages", () => {
  test("room domain messages keep lookup failures consistent", () => {
    assert.equal(roomMessages.memberNotFound, "참가자를 찾을 수 없습니다.");
    assert.equal(roomMessages.matchNotFound, "경기를 찾을 수 없습니다.");
    assert.equal(
      roomMessages.missingProgressScore,
      "진행 점수를 찾을 수 없습니다.",
    );
  });

  test("room domain messages keep room state failures consistent", () => {
    assert.equal(
      roomMessages.duplicateMemberName,
      "이미 같은 이름의 참가자가 있습니다.",
    );
    assert.equal(roomMessages.duplicateSchedule, "이미 대진이 생성되었습니다.");
    assert.equal(
      roomMessages.participantSetupClosed,
      "대진 생성 후에는 참가자 관리를 변경할 수 없습니다.",
    );
    assert.equal(
      roomMessages.readOnlyAccess,
      "읽기 전용 링크에서는 경기방을 변경할 수 없습니다.",
    );
    assert.equal(
      roomMessages.roomClosed,
      "종료된 방은 더 이상 변경할 수 없습니다.",
    );
  });
});
