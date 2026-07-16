"use client";

import { ArrowLeft, Maximize2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState, useTransition } from "react";
import { selectMatchSetWinnerAction } from "@/app/actions/rooms";
import { Button } from "@/components/ui/button";
import type { RoomAccessMode } from "@/domain/room-access";
import type { SetScore } from "@/domain/tournament";
import { useFullscreenWakeLock } from "@/lib/use-fullscreen-wake-lock";
import {
  initialRoomEventSequence,
  type RoomEventSequenceState,
  receiveRoomRealtimeEvent,
  replaceRoomRealtimeSnapshot,
  requestRoomRealtimeRecovery,
} from "../../room-live-model";
import { draftSetScores, type MatchTableMatch } from "../../room-match-utils";
import { roomHref } from "../../room-tabs";
import { MatchReadOnlyScreen } from "./match-read-only-screen";
import { matchScoreAdapter } from "./match-score-adapter";
import {
  applyMatchRealtimeEvent,
  initialMatchRealtimeSnapshot,
  type MatchRealtimeSnapshot,
  matchRealtimeSnapshotFromSaved,
} from "./match-score-sync-model";

export function WinnerOnlyMatchInput({
  access,
  initialRoomCompleted,
  match,
  roomCode,
  realtimeKey,
  bestOfSets,
  revision,
}: {
  access: RoomAccessMode;
  initialRoomCompleted: boolean;
  match: MatchTableMatch;
  roomCode: string;
  realtimeKey: string;
  bestOfSets: number;
  revision: number;
}) {
  const router = useRouter();
  const { fullscreenAvailable, isFullscreen, toggleFullscreen } =
    useFullscreenWakeLock();
  const initialSets = match.draft?.sets.length
    ? draftSetScores(match.draft.sets)
    : match.sets;
  const [sets, setSets] = useState<SetScore[]>(initialSets);
  const [activeSetIndex, setActiveSetIndex] = useState(
    match.draft?.activeSetIndex ?? Math.min(initialSets.length, 6),
  );
  const [pending, startTransition] = useTransition();
  const [saveError, setSaveError] = useState("");
  const [roomCompleted, setRoomCompleted] = useState(initialRoomCompleted);
  const sequenceRef = useRef<RoomEventSequenceState<MatchRealtimeSnapshot>>(
    initialRoomEventSequence(
      realtimeKey,
      revision,
      initialMatchRealtimeSnapshot(match, roomCode, initialRoomCompleted),
    ),
  );
  const recoveryInFlightRef = useRef(false);

  const applySurface = useCallback((surface: MatchRealtimeSnapshot) => {
    setRoomCompleted(surface.roomCompleted);
    if (surface.draft) {
      setSets(draftSetScores(surface.draft.sets));
      setActiveSetIndex(surface.draft.activeSetIndex);
    } else {
      setSets([]);
      setActiveSetIndex(0);
    }
  }, []);

  const startRecovery = useCallback(() => {
    sequenceRef.current = requestRoomRealtimeRecovery(sequenceRef.current);
    if (recoveryInFlightRef.current) return;
    recoveryInFlightRef.current = true;
    router.refresh();
  }, [router]);

  useEffect(() => {
    const recoveredSurface = initialMatchRealtimeSnapshot(
      match,
      roomCode,
      initialRoomCompleted,
    );
    sequenceRef.current = replaceRoomRealtimeSnapshot(
      sequenceRef.current,
      revision,
      recoveredSurface,
      (surface, event) =>
        applyMatchRealtimeEvent(surface, event, match.id, roomCode),
    );
    recoveryInFlightRef.current = false;
    applySurface(sequenceRef.current.snapshot);
    if (sequenceRef.current.recoveryRequired) startRecovery();
  }, [
    applySurface,
    initialRoomCompleted,
    match,
    revision,
    roomCode,
    startRecovery,
  ]);

  useEffect(() => {
    return matchScoreAdapter.subscribe(realtimeKey, {
      onEvent: (event) => {
        const previous = sequenceRef.current;
        sequenceRef.current = receiveRoomRealtimeEvent(
          previous,
          event,
          (surface, nextEvent) =>
            applyMatchRealtimeEvent(surface, nextEvent, match.id, roomCode),
        );
        if (sequenceRef.current.snapshot !== previous.snapshot) {
          applySurface(sequenceRef.current.snapshot);
        }
        if (sequenceRef.current.recoveryRequired) startRecovery();
      },
      onReconnect: startRecovery,
    });
  }, [applySurface, match.id, realtimeKey, roomCode, startRecovery]);

  function goBack() {
    if (window.history.length > 1) {
      window.history.back();
      return;
    }
    router.push(roomHref(roomCode));
  }

  function chooseWinner(winner: "A" | "B") {
    startTransition(async () => {
      setSaveError("");
      try {
        const saved = await selectMatchSetWinnerAction({
          matchId: match.id,
          roomCode,
          setIndex: activeSetIndex,
          winner,
        });
        const savedSurface = matchRealtimeSnapshotFromSaved(
          sequenceRef.current.snapshot,
          saved,
        );
        sequenceRef.current = replaceRoomRealtimeSnapshot(
          sequenceRef.current,
          saved.revision,
          savedSurface,
          (surface, event) =>
            applyMatchRealtimeEvent(surface, event, match.id, roomCode),
        );
        applySurface(sequenceRef.current.snapshot);
        if (sequenceRef.current.recoveryRequired) startRecovery();
      } catch (error) {
        setSaveError(
          error instanceof Error
            ? error.message
            : "점수를 저장하지 못했습니다. 다시 시도해 주세요.",
        );
        startRecovery();
      }
    });
  }

  if (access === "view") {
    const readOnlySets = sets.map((set) =>
      set.winner === "A"
        ? { playerAScore: 1, playerBScore: 0 }
        : set.winner === "B"
          ? { playerAScore: 0, playerBScore: 1 }
          : set,
    );
    return (
      <MatchReadOnlyScreen
        activeSetIndex={activeSetIndex}
        fullscreenAvailable={fullscreenAvailable}
        isFullscreen={isFullscreen}
        leftName={match.player_a_name}
        onBack={goBack}
        onToggleFullscreen={toggleFullscreen}
        rightName={match.player_b_name}
        setCards={readOnlySets.map((set, index) => ({
          index,
          leftScore: set.playerAScore,
          rightScore: set.playerBScore,
        }))}
        sets={readOnlySets}
        swapped={false}
      />
    );
  }

  return (
    <main className="fixed inset-0 overflow-hidden bg-background p-2 text-foreground sm:p-3">
      <div className="grid h-full min-h-0 gap-2 [grid-template-rows:auto_auto_minmax(0,1fr)]">
        <header className="flex items-center gap-2 rounded-lg border border-border bg-card p-2">
          <Button
            aria-label="경기방으로 돌아가기"
            onClick={goBack}
            size="icon-sm"
            variant="outline"
          >
            <ArrowLeft />
          </Button>
          <div className="flex min-w-0 flex-1 gap-1 overflow-x-auto">
            {Array.from({ length: bestOfSets }, (_, index) => {
              const winner = sets[index]?.winner;
              if (
                index >= 1 &&
                !sets[index - 1]?.winner &&
                index > activeSetIndex
              ) {
                return null;
              }
              return (
                <button
                  className={`min-w-14 rounded-md border px-2 py-1.5 font-mono text-xs font-black ${
                    index === activeSetIndex
                      ? "border-primary bg-primary text-primary-foreground"
                      : "border-border bg-background text-foreground"
                  }`}
                  key={`set-${index + 1}`}
                  onClick={() => setActiveSetIndex(index)}
                  type="button"
                >
                  S{index + 1} {winner ?? "-"}
                </button>
              );
            })}
          </div>
          {fullscreenAvailable ? (
            <Button
              aria-label="전체화면"
              onClick={toggleFullscreen}
              size="icon-sm"
              variant="outline"
            >
              <Maximize2 />
            </Button>
          ) : null}
        </header>

        <p className="m-0 text-center text-sm font-extrabold text-muted-foreground">
          {saveError ||
            (roomCompleted
              ? "완료된 경기입니다"
              : `S${activeSetIndex + 1} 승자를 선택하세요`)}
        </p>

        <section className="grid min-h-0 grid-cols-2 gap-2">
          <WinnerButton
            disabled={pending || roomCompleted}
            name={match.player_a_name}
            onClick={() => chooseWinner("A")}
            selected={sets[activeSetIndex]?.winner === "A"}
          />
          <WinnerButton
            disabled={pending || roomCompleted}
            name={match.player_b_name}
            onClick={() => chooseWinner("B")}
            selected={sets[activeSetIndex]?.winner === "B"}
          />
        </section>
      </div>
    </main>
  );
}

function WinnerButton({
  disabled,
  name,
  onClick,
  selected,
}: {
  disabled: boolean;
  name: string;
  onClick: () => void;
  selected: boolean;
}) {
  return (
    <button
      className={`grid min-h-0 place-items-center rounded-xl border-2 p-4 text-center transition focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-ring/40 ${
        selected
          ? "border-primary bg-primary text-primary-foreground"
          : "border-border bg-card text-foreground hover:border-primary hover:bg-accent"
      }`}
      disabled={disabled}
      onClick={onClick}
      type="button"
    >
      <span className="grid gap-3">
        <strong className="text-[clamp(24px,6vw,64px)] font-black leading-tight">
          {name}
        </strong>
        <span className="text-sm font-extrabold opacity-75">이 세트 승리</span>
      </span>
    </button>
  );
}
