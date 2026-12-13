import {
  detailedSnapshot,
  recordedServeOffset,
  validSetWindow,
} from "@ttscore/domain/match/set-window";
import type { RoomSnapshot } from "@ttscore/domain/room/types";
import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router";
import {
  isFinalMatch,
  type MatchTableMatch,
} from "../../_matches/room-match-utils";
import { RoomPageView } from "../../_room/room-page";
import { type RoomTab, roomHref, roomTabHref } from "../../_room/room-tabs";
import { matchInputConnectionMessage } from "../../sync/connection-message";
import { MatchEditableScoreboard } from "./match-editable-scoreboard";
import { matchInputDisplay } from "./match-input-draft";
import {
  MatchInputActions,
  MatchInputPanelClose,
  MatchSetStrip,
} from "./match-input-layout";
import { nextMatchInputSetIndex } from "./match-input-sets-model";
import { matchInputGuidance } from "./match-input-validation";
import {
  scoreboardPointScore,
  setWinsForDisplay,
} from "./match-read-only-model";
import { MatchReadOnlyScreen } from "./match-read-only-screen";
import { ScoreCorrections } from "./match-score-controls";

import { matchServeDisplay } from "./match-serve-display";
import { useMatchInputSets } from "./use-match-input-sets";
import { useMatchInputSwapPreference } from "./use-match-input-swap-preference";
import { useMatchScoreSync } from "./use-match-score-sync";
import { useScoreboardFullscreen } from "./use-scoreboard-fullscreen.ts";

type MatchInputRoom = Pick<
  RoomSnapshot["room"],
  "access" | "code" | "phase" | "scoringRule"
>;

export function MatchInputClient({
  backgroundTab,
  match,
  room,
}: {
  /** 점수 입력 패널 뒤에 보여 줄 탭. */
  backgroundTab: RoomTab;
  match: MatchTableMatch;
  room: MatchInputRoom;
}) {
  const navigate = useNavigate();
  const [viewMode, setViewMode] = useState<"input" | "scoreboard">("input");
  const initialIsFinal = isFinalMatch(match.status);
  const roomCode = room.code;
  const { setSwapped, swapped } = useMatchInputSwapPreference({
    matchId: match.id,
    roomCode,
  });
  const { activeSetIndex, currentSet, goToSet, sets } = useMatchInputSets({
    isFinal: initialIsFinal,
    match,
    scoringRule: room.scoringRule,
  });
  const serverInitializationRef = useRef("");
  const [panel, setPanel] = useState<HTMLElement | null>(null);
  const panelHeight = useElementHeight(panel);
  const phoneLandscape = usePhoneLandscape();
  const {
    connection,
    ensureServer,
    hasPendingSave,
    isRoomCompleted,
    saveError,
    serverPending,
    setDisplaySide,
    stepDisplaySide,
    swapServer,
  } = useMatchScoreSync({
    activeSetIndex,
    match,
    optimisticEnabled: room.access === "edit",
    roomCompleted: room.phase === "completed",

    swapped,
  });

  const offset = recordedServeOffset(sets);
  useEffect(() => {
    const initializationKey = match.id;
    if (
      room.access !== "edit" ||
      isRoomCompleted ||
      initialIsFinal ||
      offset !== undefined ||
      serverPending ||
      serverInitializationRef.current === initializationKey
    ) {
      return;
    }

    serverInitializationRef.current = initializationKey;
    ensureServer();
  }, [
    offset,
    ensureServer,
    initialIsFinal,
    isRoomCompleted,
    match.id,
    room.access,
    serverPending,
  ]);

  const guidance = matchInputGuidance({
    currentSet,
    rule: room.scoringRule,
    sets,
  });
  const nextSetIndex = nextMatchInputSetIndex({
    activeSetIndex,
    scoringRule: room.scoringRule,
    sets,
  });
  const scoreboardActive =
    viewMode === "scoreboard" && !isRoomCompleted && room.access !== "view";
  const {
    exitFullscreen,
    fullscreenAvailable,
    isFullscreen,
    toggleFullscreen,
  } = useScoreboardFullscreen(scoreboardActive);

  function goBackToPreviousView() {
    if (window.history.length > 1) {
      window.history.back();
      return;
    }

    navigate(roomHref(roomCode));
  }

  function closePanel() {
    navigate(
      backgroundTab === "status"
        ? roomHref(roomCode)
        : roomTabHref({ roomCode, tab: backgroundTab }),
      { preventScrollReset: true },
    );
  }

  async function returnToInput() {
    await exitFullscreen();
    setViewMode("input");
  }

  const outputOnly =
    isRoomCompleted || room.access === "view" || scoreboardActive;
  const projection = validSetWindow(sets, room.scoringRule);
  const shownSets = outputOnly ? projection.validSets : sets;
  const shownIndex = outputOnly ? projection.currentSetIndex : activeSetIndex;
  const shownSet = shownSets[shownIndex] ?? {};
  const display = matchInputDisplay({
    currentSet: shownSet,
    match,
    scoringRule: room.scoringRule,
    sets: shownSets,
    swapped,
  });
  const scoreboardScore = scoreboardPointScore(shownSet, swapped);
  const setScore = setWinsForDisplay(sets, room.scoringRule, swapped);
  const readOnlyScoreboardScore =
    room.access === "view" && !isRoomCompleted && !projection.matchComplete
      ? scoreboardScore
      : undefined;
  // 서브는 점수·승패와 무관하므로 확정된 세트와 끝난 경기에서도 표시하고 바꿀 수 있다.
  const serveDisplay = !isRoomCompleted
    ? matchServeDisplay({
        snapshot: {
          serveOffset: offset ?? false,
          sets: detailedSnapshot(shownSets).sets,
        },
        setIndex: shownIndex,
        match,
        scoringRule: room.scoringRule,
        swapped,
      })
    : null;
  const connectionMessage = matchInputConnectionMessage({
    connection,
    hasPendingSave,
    optimisticEnabled: room.access === "edit",
    phoneLandscape,
  });
  const status =
    saveError || guidance.invalid
      ? { error: true, message: saveError || guidance.message }
      : {
          error: false,
          message:
            connectionMessage ||
            guidance.message ||
            (serverPending ? "서브 정보를 준비하고 있습니다." : ""),
        };
  const readOnlyScreenProps = {
    activeSetIndex: shownIndex,
    fullscreenAvailable,
    isFullscreen,
    leftName: display.leftName,
    onToggleFullscreen: toggleFullscreen,
    rightName: display.rightName,
    scoringRule: room.scoringRule,
    setCards: display.setCards,
    sets: shownSets,
    servingSide: serveDisplay?.side,
    swapped,
  };

  if (isRoomCompleted || room.access === "view") {
    return (
      <MatchReadOnlyScreen
        {...readOnlyScreenProps}
        onBack={goBackToPreviousView}
        scoreboardScore={readOnlyScoreboardScore}
      />
    );
  }

  if (scoreboardActive) {
    return (
      <MatchReadOnlyScreen
        {...readOnlyScreenProps}
        onReturnToInput={returnToInput}
        scoreboardScore={scoreboardScore}
      />
    );
  }

  return (
    <>
      {/* 가로 휴대폰에서는 패널이 화면 전체를 덮으므로 배경을 숨긴다. */}
      <div className="phone-landscape:hidden">
        <RoomPageView activeTab={backgroundTab} background />
        {/* 패널에 가린 배경의 끝부분까지 스크롤할 수 있도록 패널 높이만큼 여백을 둔다. */}
        <div aria-hidden="true" style={{ height: panelHeight }} />
      </div>
      <section
        aria-label="점수 입력"
        className="fixed inset-x-0 bottom-0 z-[80] grid max-h-dvh gap-2 overflow-y-auto border-t border-line-strong bg-background p-2 text-foreground [padding-bottom:max(.5rem,env(safe-area-inset-bottom))] [padding-left:max(.5rem,env(safe-area-inset-left))] [padding-right:max(.5rem,env(safe-area-inset-right))] sm:inset-x-auto sm:right-3 sm:bottom-3 sm:max-h-[calc(100dvh-1.5rem)] sm:w-[24rem] sm:border sm:p-3 phone-landscape:inset-0 phone-landscape:max-h-none phone-landscape:w-auto phone-landscape:grid-cols-[minmax(0,1fr)_minmax(0,20rem)] phone-landscape:grid-rows-[auto_minmax(0,1fr)] phone-landscape:gap-x-3 phone-landscape:overflow-hidden phone-landscape:border-0 phone-landscape:p-2 phone-landscape:[padding-left:max(.5rem,env(safe-area-inset-left))] phone-landscape:[padding-right:max(.5rem,env(safe-area-inset-right))]"
        ref={setPanel}
      >
        <div className="flex min-w-0 items-center gap-1">
          <div className="min-w-0 flex-1">
            <MatchSetStrip
              activeSetIndex={activeSetIndex}
              onSelectSet={goToSet}
              sets={display.setCards}
            />
          </div>
          <MatchInputPanelClose onClose={closePanel} />
        </div>

        <div className="min-w-0 phone-landscape:min-h-0">
          <MatchEditableScoreboard
            invalid={guidance.invalid}
            leftName={display.leftName}
            leftScore={display.leftScore}
            leftSetScore={setScore.left}
            onIncrement={(side) => stepDisplaySide(side, 1)}
            rightName={display.rightName}
            rightScore={display.rightScore}
            rightSetScore={setScore.right}
            servingSide={serveDisplay?.side}
          />
        </div>

        {/* 가로 휴대폰에서는 오른쪽 열 전체를 조작 영역으로 쓴다. */}
        <div className="min-w-0 phone-landscape:col-start-2 phone-landscape:row-span-2 phone-landscape:row-start-1 phone-landscape:min-h-0">
          <MatchInputActions
            nextSetIndex={nextSetIndex}
            onSelectSet={goToSet}
            onServerSwap={serveDisplay ? swapServer : undefined}
            onShowScoreboard={() => setViewMode("scoreboard")}
            onSwap={() => setSwapped((current) => !current)}
            serverSwapDisabled={serverPending}
            status={status}
          >
            <ScoreCorrections
              label={display.leftName}
              onDecrement={() => stepDisplaySide("left", -1)}
              onScoreChange={(score) => setDisplaySide("left", score)}
              score={display.leftScore}
            />
            <ScoreCorrections
              label={display.rightName}
              onDecrement={() => stepDisplaySide("right", -1)}
              onScoreChange={(score) => setDisplaySide("right", score)}
              score={display.rightScore}
            />
          </MatchInputActions>
        </div>
      </section>
    </>
  );
}

/** 요소의 높이를 따라간다. 요소가 없으면 0이다. */
function useElementHeight(element: HTMLElement | null) {
  const [height, setHeight] = useState(0);

  useEffect(() => {
    if (!element) {
      setHeight(0);
      return;
    }

    const observer = new ResizeObserver(() => {
      setHeight(element.offsetHeight);
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, [element]);

  return height;
}

const phoneLandscapeQuery = "(orientation: landscape) and (max-height: 520px)";

function usePhoneLandscape() {
  const [matches, setMatches] = useState(false);

  useEffect(() => {
    const media = window.matchMedia(phoneLandscapeQuery);
    const sync = () => setMatches(media.matches);
    sync();
    media.addEventListener("change", sync);
    return () => media.removeEventListener("change", sync);
  }, []);

  return matches;
}
