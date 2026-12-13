import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { winnerOnlyMatchView } from "../app/features/room/m/[matchIndex]/winner-only-match-view.ts";
import {
  matchInputConnectionMessage,
  roomConnectionMessage,
} from "../app/features/room/sync/connection-message.ts";

describe("roomConnectionMessage", () => {
  test("연결 중이거나 연결되어 있으면 빈 문자열을 반환한다", () => {
    assert.equal(roomConnectionMessage("live"), "");
    assert.equal(roomConnectionMessage("connecting"), "");
  });

  test("재연결 중과 연결 끊김 상태만 짧게 반환한다", () => {
    assert.equal(roomConnectionMessage("reconnecting"), "다시 연결 중");
    assert.equal(roomConnectionMessage("offline"), "연결 끊김");
  });
});

describe("matchInputConnectionMessage", () => {
  test("세로·데스크톱에서 미저장 입력이 없으면 이중 표시하지 않는다", () => {
    assert.equal(
      matchInputConnectionMessage({
        connection: "reconnecting",
        hasPendingSave: false,
        optimisticEnabled: true,
        phoneLandscape: false,
      }),
      "",
    );
  });

  test("미저장 입력이 있으면 연결 끊김 상태를 표시한다", () => {
    assert.equal(
      matchInputConnectionMessage({
        connection: "reconnecting",
        hasPendingSave: true,
        optimisticEnabled: true,
        phoneLandscape: false,
      }),
      "다시 연결 중",
    );
  });

  test("가로 휴대폰에서는 미저장 입력이 없어도 연결 상태를 표시한다", () => {
    assert.equal(
      matchInputConnectionMessage({
        connection: "offline",
        hasPendingSave: false,
        optimisticEnabled: true,
        phoneLandscape: true,
      }),
      "연결 끊김",
    );
  });

  test("읽기 전용이면 표시하지 않는다", () => {
    assert.equal(
      matchInputConnectionMessage({
        connection: "offline",
        hasPendingSave: true,
        optimisticEnabled: false,
        phoneLandscape: true,
      }),
      "",
    );
  });
});

describe("winnerOnlyMatchView 연결 안내", () => {
  const base = {
    activeSetIndex: 0,
    bestOfSets: 3,
    leftName: "A",
    matchStatus: "scheduled" as const,
    readOnly: false,
    rightName: "B",
    roomCompleted: false,
    sets: [],
  };
  const connectionMessage = roomConnectionMessage("reconnecting");

  test("저장 대기 중 연결이 끊기면 저장 중 대신 연결 상태를 보인다", () => {
    assert.equal(
      winnerOnlyMatchView({ ...base, connectionMessage, pending: true })
        .guidance,
      connectionMessage,
    );
  });

  test("저장 오류가 연결 안내보다 앞선다", () => {
    const view = winnerOnlyMatchView({
      ...base,
      connectionMessage,
      saveError: "실패",
    });
    assert.equal(view.guidance, "실패");
    assert.equal(view.hasSaveError, true);
  });

  test("연결 안내는 저장 오류로 표시하지 않는다", () => {
    assert.equal(
      winnerOnlyMatchView({ ...base, connectionMessage }).hasSaveError,
      false,
    );
  });

  test("읽기 전용이면 연결 안내를 보이지 않는다", () => {
    assert.equal(
      winnerOnlyMatchView({ ...base, connectionMessage, readOnly: true })
        .guidance,
      "진행 중인 경기입니다",
    );
  });

  test("빈칸 뒤의 승자는 입력 위치를 유지하되 승수와 읽기 화면에서는 제외한다", () => {
    const input = {
      ...base,
      sets: [{ winner: "A" as const }, {}, { winner: "A" as const }],
    };
    assert.equal(winnerOnlyMatchView(base).setRail[2].selectable, true);
    const edit = winnerOnlyMatchView(input);
    assert.equal(edit.overallLabel, "1:0");
    assert.equal(edit.setRail[2].winnerSide, "A");
    assert.equal(edit.matchComplete, false);
    assert.equal(
      winnerOnlyMatchView({ ...input, readOnly: true }).setRail[2]?.winnerSide,
      undefined,
    );
  });

  test("초기 연결 상태에서는 기본 안내를 유지한다", () => {
    assert.equal(
      winnerOnlyMatchView({
        ...base,
        connectionMessage: roomConnectionMessage("connecting"),
      }).guidance,
      "1세트 승자를 선택하세요",
    );
  });
});
