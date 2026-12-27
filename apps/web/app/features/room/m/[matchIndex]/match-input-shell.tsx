import type { RoomAccessMode } from "@ttscore/domain/room/access";
import { type ReactNode, useEffect, useState } from "react";
import { useNavigate } from "react-router";
import { RoomShell } from "../../_room/room-shell";
import { roomHref } from "../../_room/room-tabs";
import {
  MatchInputActions,
  MatchInputPanelClose,
  MatchSetStrip,
} from "./match-input-layout";
import {
  MatchReadOnlyScreen,
  type MatchReadOnlyScreenProps,
} from "./match-read-only-screen";
import type { ScoreboardSetCard } from "./match-scoreboard-surface";
import { useScoreboardFullscreen } from "./use-scoreboard-fullscreen.ts";

export type MatchInputShellReadOnly = Omit<
  MatchReadOnlyScreenProps,
  | "fullscreenAvailable"
  | "isFullscreen"
  | "onBack"
  | "onReturnToInput"
  | "onToggleFullscreen"
>;

export function MatchInputShell({
  activeSetIndex,
  children,
  corrections,
  isRoomCompleted,
  nextSetIndex,
  onSelectSet,
  onServerSwap,
  onSwap,
  readOnly,
  roomAccess,
  roomCode,
  serverSwapDisabled = false,
  setCards,
  status,
}: {
  activeSetIndex: number;
  children: ReactNode;
  corrections?: ReactNode;
  isRoomCompleted: boolean;
  nextSetIndex: number | null;
  onSelectSet: (index: number) => void;
  onServerSwap?: () => void;
  onSwap: () => void;
  readOnly: MatchInputShellReadOnly;
  roomAccess: RoomAccessMode;
  roomCode: string;
  serverSwapDisabled?: boolean;
  setCards: ScoreboardSetCard[];
  status: { error: boolean; message: string };
}) {
  const navigate = useNavigate();
  const [viewMode, setViewMode] = useState<"input" | "scoreboard">("input");
  const [panel, setPanel] = useState<HTMLElement | null>(null);
  const panelHeight = useElementHeight(panel);
  const locked = isRoomCompleted || roomAccess === "view";
  const scoreboardActive = viewMode === "scoreboard" && !locked;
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
    navigate(roomHref(roomCode), { preventScrollReset: true });
  }

  async function returnToInput() {
    await exitFullscreen();
    setViewMode("input");
  }

  if (locked) {
    return (
      <MatchReadOnlyScreen
        {...readOnly}
        fullscreenAvailable={fullscreenAvailable}
        isFullscreen={isFullscreen}
        onBack={goBackToPreviousView}
        onToggleFullscreen={toggleFullscreen}
      />
    );
  }

  if (scoreboardActive) {
    return (
      <MatchReadOnlyScreen
        {...readOnly}
        fullscreenAvailable={fullscreenAvailable}
        isFullscreen={isFullscreen}
        onReturnToInput={returnToInput}
        onToggleFullscreen={toggleFullscreen}
      />
    );
  }

  return (
    <>
      <div>
        <RoomShell background />
        {/* 패널에 가린 배경의 끝부분까지 스크롤할 수 있도록 패널 높이만큼 여백을 둔다. */}
        <div aria-hidden="true" style={{ height: panelHeight + 16 }} />
      </div>
      <section aria-label="점수 입력" className="league-input" ref={setPanel}>
        <div className="score-input-panel">
          <div className="flex min-w-0 items-center gap-1">
            <div className="min-w-0 flex-1">
              <MatchSetStrip
                activeSetIndex={activeSetIndex}
                onSelectSet={onSelectSet}
                sets={setCards}
              />
            </div>
            <MatchInputPanelClose onClose={closePanel} />
          </div>

          <div className="min-w-0">{children}</div>

          <div className="min-w-0">
            <MatchInputActions
              nextSetIndex={nextSetIndex}
              onSelectSet={onSelectSet}
              onServerSwap={onServerSwap}
              onShowScoreboard={() => setViewMode("scoreboard")}
              onSwap={onSwap}
              serverSwapDisabled={serverSwapDisabled}
              status={status}
            >
              {corrections}
            </MatchInputActions>
          </div>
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

export function usePhoneLandscape() {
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
