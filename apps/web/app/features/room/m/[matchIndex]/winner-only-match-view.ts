import { countSets } from "@ttscore/domain/match/scoring";
import {
  isFinalMatchStatus,
  type MatchStatus,
  type WinnerOnlySetResult,
} from "@ttscore/domain/match/types";

type WinnerSide = "A" | "B";

type WinnerOnlyMatchViewInput = {
  activeSetIndex: number;
  bestOfSets: number;
  connectionMessage?: string;
  leftName: string;
  matchStatus: MatchStatus;
  pending?: boolean;
  readOnly: boolean;
  rightName: string;
  roomCompleted: boolean;
  saveError?: string;
  sets: WinnerOnlySetResult[];
};

export type WinnerOnlySetRailItem = {
  accessibilityLabel: string;
  active: boolean;
  index: number;
  label: string;
  resultLabel: string;
  selectable: boolean;
  winnerName?: string;
  winnerSide?: WinnerSide;
};

export type WinnerOnlyPlayerView = {
  accessibilityLabel: string;
  name: string;
  selected: boolean;
  setsWon: number;
  side: "left" | "right";
  winnerSide: WinnerSide;
};

export type WinnerOnlyMatchView = ReturnType<typeof winnerOnlyMatchView>;

export function winnerOnlyActiveSetIndex({
  bestOfSets,
  matchStatus,
  sets,
}: {
  bestOfSets: number;
  matchStatus: MatchStatus;
  sets: WinnerOnlySetResult[];
}) {
  const lastSetIndex = Math.max(0, bestOfSets - 1);
  const { playerASets, playerBSets } = countSets(sets);
  const winsRequired = Math.floor(Math.max(1, bestOfSets) / 2) + 1;
  const matchComplete =
    isFinalMatchStatus(matchStatus) ||
    playerASets >= winsRequired ||
    playerBSets >= winsRequired;

  return matchComplete
    ? Math.min(Math.max(sets.length - 1, 0), lastSetIndex)
    : Math.min(sets.length, lastSetIndex);
}

export function winnerOnlyMatchView({
  activeSetIndex,
  bestOfSets,
  connectionMessage = "",
  leftName,
  matchStatus,
  pending = false,
  readOnly,
  rightName,
  roomCompleted,
  saveError = "",
  sets,
}: WinnerOnlyMatchViewInput) {
  const safeBestOfSets = Math.max(1, bestOfSets);
  const safeActiveSetIndex = Math.min(
    Math.max(0, activeSetIndex),
    safeBestOfSets - 1,
  );
  const { playerASets: leftSets, playerBSets: rightSets } = countSets(sets);
  const winsRequired = Math.floor(safeBestOfSets / 2) + 1;
  const derivedWinnerSide =
    leftSets >= winsRequired
      ? "A"
      : rightSets >= winsRequired
        ? "B"
        : undefined;
  const matchComplete =
    isFinalMatchStatus(matchStatus) || derivedWinnerSide !== undefined;
  const locked = readOnly || roomCompleted;
  const interactionDisabled = locked || pending;
  const winnerName =
    derivedWinnerSide === "A"
      ? leftName
      : derivedWinnerSide === "B"
        ? rightName
        : undefined;

  return {
    activeSetIndex: safeActiveSetIndex,
    guidance: winnerOnlyGuidance({
      activeSetIndex: safeActiveSetIndex,
      connectionMessage,
      locked,
      matchComplete,
      pending,
      saveError,
      winnerName,
    }),
    hasSaveError: Boolean(saveError),
    interactionDisabled,
    left: playerView({
      activeSetIndex: safeActiveSetIndex,
      name: leftName,
      selected: sets[safeActiveSetIndex]?.winner === "A",
      setsWon: leftSets,
      side: "left",
      winnerSide: "A",
    }),
    locked,
    matchComplete,
    overallLabel: `${leftSets}:${rightSets}`,
    right: playerView({
      activeSetIndex: safeActiveSetIndex,
      name: rightName,
      selected: sets[safeActiveSetIndex]?.winner === "B",
      setsWon: rightSets,
      side: "right",
      winnerSide: "B",
    }),
    setRail: setRailItems({
      activeSetIndex: safeActiveSetIndex,
      bestOfSets: safeBestOfSets,
      interactionDisabled,
      leftName,
      matchComplete,
      rightName,
      sets,
    }),
    winnerName,
    winnerSide: derivedWinnerSide,
  };
}

function playerView({
  activeSetIndex,
  name,
  selected,
  setsWon,
  side,
  winnerSide,
}: {
  activeSetIndex: number;
  name: string;
  selected: boolean;
  setsWon: number;
  side: "left" | "right";
  winnerSide: WinnerSide;
}): WinnerOnlyPlayerView {
  return {
    accessibilityLabel: `${name}, ${activeSetIndex + 1}세트 승리 선택`,
    name,
    selected,
    setsWon,
    side,
    winnerSide,
  };
}

function setRailItems({
  activeSetIndex,
  bestOfSets,
  interactionDisabled,
  leftName,
  matchComplete,
  rightName,
  sets,
}: {
  activeSetIndex: number;
  bestOfSets: number;
  interactionDisabled: boolean;
  leftName: string;
  matchComplete: boolean;
  rightName: string;
  sets: WinnerOnlySetResult[];
}) {
  const lastWinnerIndex = sets.reduce(
    (lastIndex, set, index) => (set.winner ? index : lastIndex),
    -1,
  );
  const lastVisibleIndex = Math.min(
    bestOfSets - 1,
    Math.max(
      activeSetIndex,
      matchComplete ? lastWinnerIndex : lastWinnerIndex + 1,
      0,
    ),
  );

  return Array.from({ length: lastVisibleIndex + 1 }, (_, index) => {
    const winnerSide = sets[index]?.winner;
    const winnerName =
      winnerSide === "A"
        ? leftName
        : winnerSide === "B"
          ? rightName
          : undefined;
    const resultLabel = winnerName
      ? `${winnerName} 승`
      : index === activeSetIndex
        ? "승자 선택"
        : "선택 전";

    return {
      accessibilityLabel: `${index + 1}세트, ${resultLabel}`,
      active: index === activeSetIndex,
      index,
      label: `S${index + 1}`,
      resultLabel,
      selectable: !interactionDisabled,
      ...(winnerName ? { winnerName } : {}),
      ...(winnerSide ? { winnerSide } : {}),
    } satisfies WinnerOnlySetRailItem;
  });
}

function winnerOnlyGuidance({
  activeSetIndex,
  connectionMessage,
  locked,
  matchComplete,
  pending,
  saveError,
  winnerName,
}: {
  activeSetIndex: number;
  connectionMessage: string;
  locked: boolean;
  matchComplete: boolean;
  pending: boolean;
  saveError: string;
  winnerName?: string;
}) {
  if (saveError) {
    return saveError;
  }

  if (connectionMessage && !locked) {
    return connectionMessage;
  }

  if (pending) {
    return "승자를 저장하는 중입니다";
  }

  if (matchComplete) {
    return locked
      ? `${winnerName ?? "경기"} 승리`
      : "경기 완료 · 세트를 눌러 수정하세요";
  }

  if (locked) {
    return "진행 중인 경기입니다";
  }

  return `${activeSetIndex + 1}세트 승자를 선택하세요`;
}
