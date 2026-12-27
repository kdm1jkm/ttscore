import {
  validSetWindow,
  visibleSetCount,
} from "@ttscore/domain/match/set-window";

type WinnerSlot = { winner?: "A" | "B" };
function winnerView(sets: WinnerSlot[], bestOfSets: number) {
  return validSetWindow(sets, { bestOfSets, targetPoints: 1, winBy: 1 });
}
type WinnerSide = "A" | "B";

type WinnerOnlyMatchViewInput = {
  activeSetIndex: number;
  bestOfSets: number;
  connectionMessage?: string;
  leftHandicap?: number;
  leftName: string;
  pending?: boolean;
  readOnly: boolean;
  rightHandicap?: number;
  rightName: string;
  roomCompleted: boolean;
  saveError?: string;
  sets: WinnerSlot[];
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
  handicap: number;
  name: string;
  selected: boolean;
  setsWon: number;
  side: "left" | "right";
  winnerSide: WinnerSide;
};

export type WinnerOnlyMatchView = ReturnType<typeof winnerOnlyMatchView>;

export function winnerOnlyActiveSetIndex({
  bestOfSets,
  sets,
}: {
  bestOfSets: number;
  sets: WinnerSlot[];
}) {
  return winnerView(sets, bestOfSets).currentSetIndex;
}

export function winnerOnlyMatchView({
  activeSetIndex,
  bestOfSets,
  connectionMessage = "",
  leftHandicap = 0,
  leftName,
  pending = false,
  readOnly,
  rightHandicap = 0,
  rightName,
  roomCompleted,
  saveError = "",
  sets,
}: WinnerOnlyMatchViewInput) {
  const safeBestOfSets = Math.max(1, bestOfSets);
  const projection = winnerView(sets, safeBestOfSets);
  const locked = readOnly || roomCompleted;
  const slots: WinnerSlot[] = locked
    ? projection.completedSets.map((set) => ("winner" in set ? set : {}))
    : sets;
  const safeActiveSetIndex = Math.min(
    Math.max(0, locked ? projection.currentSetIndex : activeSetIndex),
    safeBestOfSets - 1,
  );
  const {
    playerASets: leftSets,
    playerBSets: rightSets,
    matchComplete,
  } = projection;
  const derivedWinnerSide = projection.winner ?? undefined;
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
      handicap: leftHandicap,
      name: leftName,
      selected: slots[safeActiveSetIndex]?.winner === "A",
      setsWon: leftSets,
      side: "left",
      winnerSide: "A",
    }),
    locked,
    matchComplete,
    overallLabel: `${leftSets}:${rightSets}`,
    right: playerView({
      activeSetIndex: safeActiveSetIndex,
      handicap: rightHandicap,
      name: rightName,
      selected: slots[safeActiveSetIndex]?.winner === "B",
      setsWon: rightSets,
      side: "right",
      winnerSide: "B",
    }),
    setRail: setRailItems({
      activeSetIndex: safeActiveSetIndex,
      bestOfSets: safeBestOfSets,
      interactionDisabled,
      locked,
      leftName,
      matchComplete,
      rightName,
      sets: slots,
    }),
    winnerName,
    winnerSide: derivedWinnerSide,
  };
}

function playerView({
  activeSetIndex,
  handicap,
  name,
  selected,
  setsWon,
  side,
  winnerSide,
}: {
  activeSetIndex: number;
  handicap: number;
  name: string;
  selected: boolean;
  setsWon: number;
  side: "left" | "right";
  winnerSide: WinnerSide;
}): WinnerOnlyPlayerView {
  return {
    accessibilityLabel: `${name}, ${activeSetIndex + 1}세트 승리 선택`,
    handicap,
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
  locked,
  leftName,
  matchComplete,
  rightName,
  sets,
}: {
  activeSetIndex: number;
  bestOfSets: number;
  interactionDisabled: boolean;
  locked: boolean;
  leftName: string;
  matchComplete: boolean;
  rightName: string;
  sets: WinnerSlot[];
}) {
  // 편집에서는 중간 세트를 비워 둔 채 다음 세트를 선택할 수 있다.
  const count = locked
    ? Math.min(bestOfSets, Math.max(1, sets.length + Number(!matchComplete)))
    : visibleSetCount(bestOfSets, sets.length);
  return Array.from({ length: count }, (_, index) => {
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
