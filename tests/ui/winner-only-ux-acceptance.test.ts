import assert from "node:assert/strict";
import { join } from "node:path";
import { describe, test } from "node:test";
import {
  winnerOnlyActiveSetIndex,
  winnerOnlyMatchView,
} from "../../src/app/r/[roomCode]/m/[matchIndex]/winner-only-match-view.ts";
import type {
  MatchStatus,
  WinnerOnlySetResult,
} from "../../src/domain/match/types.ts";
import { readUiContractSource as readFileSync } from "../support/ui-contract-source.ts";

const leftName = "김탁구";
const rightName = "이공";

function view({
  activeSetIndex = 0,
  matchStatus = "scheduled",
  pending = false,
  readOnly = false,
  roomCompleted = false,
  saveError = "",
  sets = [],
}: {
  activeSetIndex?: number;
  matchStatus?: MatchStatus;
  pending?: boolean;
  readOnly?: boolean;
  roomCompleted?: boolean;
  saveError?: string;
  sets?: WinnerOnlySetResult[];
} = {}) {
  return winnerOnlyMatchView({
    activeSetIndex,
    bestOfSets: 5,
    leftName,
    matchStatus,
    pending,
    readOnly,
    rightName,
    roomCompleted,
    saveError,
    sets,
  });
}

describe("ui / winner only ux acceptance", () => {
  test("winner-only acceptance flow keeps progress, correction, and completion understandable", () => {
    const initial = view();
    assert.equal(initial.overallLabel, "0:0");
    assert.equal(initial.guidance, "1세트 승자를 선택하세요");
    assert.deepEqual(
      initial.setRail.map(({ label, resultLabel }) => ({ label, resultLabel })),
      [{ label: "S1", resultLabel: "승자 선택" }],
    );

    const oneEach = view({
      activeSetIndex: 2,
      matchStatus: "in_progress",
      sets: [{ winner: "A" }, { winner: "B" }],
    });
    assert.equal(oneEach.overallLabel, "1:1");
    assert.equal(oneEach.guidance, "3세트 승자를 선택하세요");
    assert.deepEqual(
      oneEach.setRail.map(({ resultLabel }) => resultLabel),
      ["김탁구 승", "이공 승", "승자 선택"],
    );

    const corrected = view({
      activeSetIndex: 1,
      matchStatus: "in_progress",
      sets: [{ winner: "B" }, { winner: "B" }],
    });
    assert.equal(corrected.overallLabel, "0:2");
    assert.equal(corrected.left.selected, false);
    assert.equal(corrected.right.selected, true);

    const completedSets: WinnerOnlySetResult[] = [
      { winner: "B" },
      { winner: "B" },
      { winner: "B" },
    ];
    const completed = view({
      activeSetIndex: 2,
      matchStatus: "completed",
      sets: completedSets,
    });
    assert.equal(completed.matchComplete, true);
    assert.equal(completed.winnerName, rightName);
    assert.equal(completed.winnerSide, "B");
    assert.equal(completed.guidance, "경기 완료 · 세트를 눌러 수정하세요");
    assert.equal(completed.setRail.length, 3);
    assert.equal(
      completed.setRail.every((set) => set.selectable),
      true,
    );

    const readOnly = view({
      activeSetIndex: 2,
      matchStatus: "completed",
      readOnly: true,
      sets: completedSets,
    });
    assert.equal(readOnly.guidance, "이공 승리");
    assert.equal(readOnly.interactionDisabled, true);
    assert.equal(
      readOnly.setRail.some((set) => set.selectable),
      false,
    );
    assert.equal(readOnly.overallLabel, completed.overallLabel);
  });

  test("winner-only active set follows scoreless progress and stops at the completed set", () => {
    assert.equal(
      winnerOnlyActiveSetIndex({
        bestOfSets: 5,
        matchStatus: "scheduled",
        sets: [],
      }),
      0,
    );
    assert.equal(
      winnerOnlyActiveSetIndex({
        bestOfSets: 5,
        matchStatus: "in_progress",
        sets: [{ winner: "A" }, { winner: "B" }],
      }),
      2,
    );
    assert.equal(
      winnerOnlyActiveSetIndex({
        bestOfSets: 5,
        matchStatus: "completed",
        sets: [{ winner: "A" }, { winner: "A" }, { winner: "A" }],
      }),
      2,
    );
  });

  test("winner-only copy exposes player names instead of internal winner sides", () => {
    const display = view({
      activeSetIndex: 2,
      matchStatus: "in_progress",
      sets: [{ winner: "A" }, { winner: "B" }],
    });
    const visibleCopy = JSON.stringify({
      guidance: display.guidance,
      left: display.left.accessibilityLabel,
      right: display.right.accessibilityLabel,
      setRail: display.setRail.map((set) => ({
        accessibilityLabel: set.accessibilityLabel,
        label: set.label,
        resultLabel: set.resultLabel,
      })),
    });

    assert.doesNotMatch(visibleCopy, /[AB] 승/);
    assert.match(visibleCopy, /김탁구 승/);
    assert.match(visibleCopy, /이공 승/);
  });

  test("winner-only guidance prioritizes errors and pending state", () => {
    assert.equal(
      view({ pending: true, saveError: "승자를 저장하지 못했습니다" }).guidance,
      "승자를 저장하지 못했습니다",
    );
    assert.equal(view({ pending: true }).guidance, "승자를 저장하는 중입니다");
    assert.equal(
      view({ roomCompleted: true }).guidance,
      "진행 중인 경기입니다",
    );
  });

  test("winner-only room surfaces use action language and hide detailed set cards", () => {
    const roomRoute = join(process.cwd(), "src", "app", "r", "[roomCode]");
    const controls = readFileSync(
      join(roomRoute, "_controls", "room-controls.tsx"),
      "utf8",
    );
    const matches = readFileSync(
      join(roomRoute, "_matches", "room-matches.tsx"),
      "utf8",
    );
    const row = readFileSync(
      join(roomRoute, "_matches", "room-match-row.tsx"),
      "utf8",
    );

    assert.match(controls, /label="경기 결과 기록"/);
    assert.match(controls, /label: "세트별 점수"/);
    assert.match(controls, /label: "세트 승자만"/);
    assert.match(controls, /각 세트에서 이긴 선수만 선택/);
    assert.match(matches, /scoreMode === "detailed" && canEdit/);
    assert.match(row, /scoreMode === "detailed" \? \(/);
    assert.match(row, /\{canEdit \? "결과 입력" : "결과 보기"\}/);
  });

  test("winner-only match screen reuses the detailed input shell without synthetic scores", () => {
    const matchRoute = join(
      process.cwd(),
      "src",
      "app",
      "r",
      "[roomCode]",
      "m",
      "[matchIndex]",
    );
    const input = readFileSync(
      join(matchRoute, "winner-only-match-input.tsx"),
      "utf8",
    );
    const layout = readFileSync(
      join(matchRoute, "winner-only-match-layout.tsx"),
      "utf8",
    );

    assert.match(input, /<WinnerOnlyMatchLayout/);
    assert.match(input, /readOnly: access === "view"/);
    assert.doesNotMatch(
      input,
      /MatchReadOnlyScreen|playerAScore: 1|playerBScore: 1/,
    );
    assert.match(layout, /<MatchSetStrip/);
    assert.match(
      layout,
      /grid-template-columns:minmax\(0,1fr\)_auto_minmax\(0,1fr\)/,
    );
    assert.match(layout, /aria-live="polite"/);
    assert.match(layout, /aria-pressed=\{player\.selected\}/);
    assert.doesNotMatch(layout, /WinnerOnlyJudgeSurface/);
    assert.match(layout, /view\.locked \? \(/);
  });
});
