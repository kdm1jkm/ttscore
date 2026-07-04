"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { io } from "socket.io-client";
import {
  correctResultAction,
  saveMatchDraftAction,
  submitResultAction,
} from "@/app/actions/rooms";
import { Button } from "@/components/ui/button";
import type { RoomSnapshot } from "@/server/rooms";

type Match = RoomSnapshot["matches"][number];
type SetScore = { playerAScore: number; playerBScore: number };
type SetDraft = SetScore & { key: string };
type MatchDraft = {
  roomCode: string;
  matchId: string;
  activeSetIndex: number;
  sets: SetScore[];
  updatedAt?: number;
};

type WakeLockSentinelLike = {
  release: () => Promise<void>;
  addEventListener: (type: "release", listener: () => void) => void;
};

type NavigatorWithWakeLock = Navigator & {
  wakeLock?: {
    request: (type: "screen") => Promise<WakeLockSentinelLike>;
  };
};

let setDraftCounter = 0;

export function MatchInputClient({
  snapshot,
  match,
  matchIndex,
}: {
  snapshot: RoomSnapshot;
  match: Match;
  matchIndex: number;
}) {
  const router = useRouter();
  const isFinal = match.status === "completed" || match.status === "corrected";
  const initialDraftSets =
    !isFinal && match.draft?.sets.length
      ? match.draft.sets
      : match.sets.length > 0
        ? match.sets
        : [{ playerAScore: 0, playerBScore: 0 }];
  const [sets, setSets] = useState<SetDraft[]>(
    initialDraftSets.map(createSetDraft),
  );
  const skipNextDraftSaveRef = useRef(false);
  const [activeSetIndex, setActiveSetIndex] = useState(
    !isFinal && match.draft
      ? Math.min(match.draft.activeSetIndex, initialDraftSets.length - 1)
      : 0,
  );
  const [swapped, setSwapped] = useState(false);
  const [fullscreenAvailable, setFullscreenAvailable] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const wakeLockRef = useRef<WakeLockSentinelLike | null>(null);
  const currentSet = sets[activeSetIndex] ?? sets[0];
  const roomCode = snapshot.room.code;
  const canSubmit = !snapshot.room.isCompleted;
  const action = isFinal ? correctResultAction : submitResultAction;
  const validation = useMemo(
    () => validateLocalSets(sets, snapshot.room.scoringRule),
    [sets, snapshot.room.scoringRule],
  );
  const currentSetCompletion = validateSetCompletion(
    currentSet,
    snapshot.room.scoringRule,
  );

  function updateSet(
    index: number,
    next: SetScore | ((current: SetScore) => SetScore),
  ) {
    setSets((current) =>
      current.map((set, setIndex) => {
        if (setIndex !== index) {
          return set;
        }

        const nextSet = typeof next === "function" ? next(set) : next;

        return { ...nextSet, key: set.key };
      }),
    );
  }

  function stepPoint(player: "A" | "B", delta: number) {
    const key = player === "A" ? "playerAScore" : "playerBScore";
    updateSet(activeSetIndex, (set) => ({
      ...set,
      [key]: Math.max(0, set[key] + delta),
    }));
  }

  function setPoint(player: "A" | "B", score: number) {
    const key = player === "A" ? "playerAScore" : "playerBScore";
    updateSet(activeSetIndex, (set) => ({
      ...set,
      [key]: sanitizeScore(score),
    }));
  }

  function stepDisplaySide(side: "left" | "right", delta: number) {
    const player = swapped
      ? side === "left"
        ? "B"
        : "A"
      : side === "left"
        ? "A"
        : "B";

    stepPoint(player, delta);
  }

  function setDisplaySide(side: "left" | "right", score: number) {
    const player = swapped
      ? side === "left"
        ? "B"
        : "A"
      : side === "left"
        ? "A"
        : "B";

    setPoint(player, score);
  }

  function goPreviousSet() {
    setActiveSetIndex((current) => Math.max(0, current - 1));
  }

  function goNextSet() {
    const nextIndex = activeSetIndex + 1;

    if (sets[nextIndex]) {
      setActiveSetIndex(nextIndex);
      return;
    }

    if (sets.length >= snapshot.room.scoringRule.bestOfSets) {
      return;
    }

    setSets((current) => [
      ...current,
      createSetDraft({ playerAScore: 0, playerBScore: 0 }),
    ]);
    setActiveSetIndex(nextIndex);
  }

  async function toggleFullscreen() {
    if (!fullscreenAvailable) {
      return;
    }

    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
        return;
      }

      await document.documentElement.requestFullscreen();
    } catch {
      setFullscreenAvailable(false);
    }
  }

  async function goBackToRoom() {
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
      }
    } catch {}

    router.push(`/r/${roomCode}`);
  }

  const leftName = swapped ? match.player_b_name : match.player_a_name;
  const rightName = swapped ? match.player_a_name : match.player_b_name;
  const leftScore = swapped ? currentSet.playerBScore : currentSet.playerAScore;
  const rightScore = swapped
    ? currentSet.playerAScore
    : currentSet.playerBScore;
  const canGoNext =
    activeSetIndex < sets.length - 1 ||
    sets.length < snapshot.room.scoringRule.bestOfSets;
  const canAdvanceToNextSet =
    canGoNext && currentSetCompletion.ok && !validation.ok;
  const guidance =
    validation.ok || currentSetCompletion.ok
      ? ""
      : currentSetCompletion.message;
  const setSummary = sets
    .map((set, index) =>
      index === activeSetIndex
        ? `${index + 1}세트 [${set.playerAScore}:${set.playerBScore}]`
        : `${index + 1}세트 ${set.playerAScore}:${set.playerBScore}`,
    )
    .join("  ·  ");

  useEffect(() => {
    const socket = io({ path: "/socket.io" });
    socket.emit("room:join", roomCode);
    socket.on("room:match-draft", (draft: MatchDraft) => {
      if (draft.roomCode !== roomCode || draft.matchId !== match.id) {
        return;
      }

      skipNextDraftSaveRef.current = true;
      setSets(draft.sets.map(createSetDraft));
      setActiveSetIndex(Math.min(draft.activeSetIndex, draft.sets.length - 1));
    });

    return () => {
      socket.disconnect();
    };
  }, [match.id, roomCode]);

  useEffect(() => {
    if (isFinal || !canSubmit) {
      return;
    }

    if (skipNextDraftSaveRef.current) {
      skipNextDraftSaveRef.current = false;
      return;
    }

    const payload = {
      roomCode,
      matchId: match.id,
      activeSetIndex,
      sets: sets.map((set) => ({
        playerAScore: set.playerAScore,
        playerBScore: set.playerBScore,
      })),
    };
    const timeout = window.setTimeout(() => {
      saveMatchDraftAction(payload).catch(() => {});
    }, 120);

    return () => {
      window.clearTimeout(timeout);
    };
  }, [activeSetIndex, canSubmit, isFinal, match.id, roomCode, sets]);

  useEffect(() => {
    setFullscreenAvailable("requestFullscreen" in document.documentElement);

    const syncFullscreen = () => {
      setIsFullscreen(document.fullscreenElement !== null);
    };

    syncFullscreen();
    document.addEventListener("fullscreenchange", syncFullscreen);

    return () => {
      document.removeEventListener("fullscreenchange", syncFullscreen);
    };
  }, []);

  useEffect(() => {
    let cancelled = false;

    async function releaseWakeLock() {
      const wakeLock = wakeLockRef.current;
      wakeLockRef.current = null;

      await wakeLock?.release().catch(() => {});
    }

    async function requestWakeLock() {
      if (
        !isFullscreen ||
        document.visibilityState !== "visible" ||
        wakeLockRef.current
      ) {
        return;
      }

      const wakeLock = (navigator as NavigatorWithWakeLock).wakeLock;

      if (!wakeLock) {
        return;
      }

      try {
        const sentinel = await wakeLock.request("screen");

        if (cancelled || !isFullscreen) {
          await sentinel.release().catch(() => {});
          return;
        }

        wakeLockRef.current = sentinel;
        sentinel.addEventListener("release", () => {
          if (wakeLockRef.current === sentinel) {
            wakeLockRef.current = null;
          }
        });
      } catch {
        wakeLockRef.current = null;
      }
    }

    function syncVisibility() {
      if (document.visibilityState === "visible") {
        void requestWakeLock();
        return;
      }

      void releaseWakeLock();
    }

    if (isFullscreen) {
      void requestWakeLock();
      document.addEventListener("visibilitychange", syncVisibility);
    } else {
      void releaseWakeLock();
    }

    return () => {
      cancelled = true;
      document.removeEventListener("visibilitychange", syncVisibility);
      void releaseWakeLock();
    };
  }, [isFullscreen]);

  return (
    <main className="fixed inset-0 overflow-hidden bg-background p-2 text-foreground sm:p-3">
      <form
        action={action}
        className="grid h-full min-h-0 gap-2 [grid-template-rows:auto_minmax(0,1fr)_auto]"
      >
        <input type="hidden" name="roomCode" value={roomCode} />
        <input type="hidden" name="matchId" value={match.id} />
        <input type="hidden" name="matchIndex" value={matchIndex} />
        <input type="hidden" name="sets" value={setsToText(sets)} />

        <header className="grid min-h-0 grid-cols-[minmax(0,1fr)_auto] items-center gap-2 rounded-lg border border-border bg-card px-3 py-2 text-foreground shadow-sm [@media(max-height:520px)]:py-1.5">
          <div className="min-w-0">
            <p className="m-0 font-mono text-[10px] font-black uppercase text-primary">
              {isFinal ? "정정" : "경기 입력"} · {snapshot.room.matchFormat} ·{" "}
              {activeSetIndex + 1}/{sets.length}
            </p>
            <h1 className="m-0 truncate text-base font-black leading-tight text-foreground sm:text-xl [@media(max-height:520px)]:text-sm">
              {match.player_a_name} vs {match.player_b_name}
            </h1>
          </div>
          <div className="flex items-center gap-1.5">
            <Button
              disabled={!fullscreenAvailable}
              onClick={toggleFullscreen}
              size="sm"
              type="button"
              variant="outline"
            >
              {isFullscreen ? "전체해제" : "전체화면"}
            </Button>
            <Button
              onClick={goBackToRoom}
              size="sm"
              type="button"
              variant="outline"
            >
              돌아가기
            </Button>
          </div>
        </header>

        <section className="grid min-h-0 items-stretch gap-2 [grid-template-columns:minmax(0,1fr)_auto_minmax(0,1fr)]">
          <ScoreSide
            label={leftName}
            score={leftScore}
            onDown={() => stepDisplaySide("left", -1)}
            onScoreChange={(score) => setDisplaySide("left", score)}
            onUp={() => stepDisplaySide("left", 1)}
          />
          <div className="grid min-w-3 place-items-center">
            <span className="font-mono text-[clamp(24px,6vmin,56px)] font-black text-muted-foreground/45">
              :
            </span>
          </div>
          <ScoreSide
            label={rightName}
            score={rightScore}
            onDown={() => stepDisplaySide("right", -1)}
            onScoreChange={(score) => setDisplaySide("right", score)}
            onUp={() => stepDisplaySide("right", 1)}
          />
        </section>

        <footer className="grid min-h-0 gap-2">
          <div className="hidden grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] gap-2 max-[620px]:grid [@media(max-height:520px)]:grid">
            <div className="grid grid-cols-2 gap-2">
              <ScoreStepButton
                label={leftName}
                sign="-"
                onClick={() => stepDisplaySide("left", -1)}
              />
              <ScoreStepButton
                label={leftName}
                sign="+"
                onClick={() => stepDisplaySide("left", 1)}
              />
            </div>
            <span className="w-3" aria-hidden="true" />
            <div className="grid grid-cols-2 gap-2">
              <ScoreStepButton
                label={rightName}
                sign="-"
                onClick={() => stepDisplaySide("right", -1)}
              />
              <ScoreStepButton
                label={rightName}
                sign="+"
                onClick={() => stepDisplaySide("right", 1)}
              />
            </div>
          </div>
          <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 rounded-lg border border-border bg-card px-3 py-2 shadow-sm [@media(max-height:520px)]:py-1.5">
            <p className="m-0 min-w-0 overflow-hidden text-ellipsis whitespace-nowrap font-mono text-[11px] font-black text-muted-foreground">
              {setSummary}
            </p>
            <span className="font-mono text-[11px] font-black text-primary">
              {snapshot.room.scoringRule.targetPoints}점
            </span>
          </div>

          <p
            className={`m-0 min-h-4 overflow-hidden text-ellipsis whitespace-nowrap text-xs font-bold text-muted-foreground [@media(max-height:520px)]:hidden ${
              guidance ? "" : "invisible"
            }`}
          >
            {guidance || "안내"}
          </p>

          <div className="grid grid-cols-4 gap-2 max-[520px]:grid-cols-2">
            <Button
              className="h-10 [@media(max-height:520px)]:h-9"
              disabled={activeSetIndex === 0}
              onClick={goPreviousSet}
              type="button"
              variant="outline"
            >
              이전 세트
            </Button>
            {validation.ok ? (
              <Button
                className="h-10 [@media(max-height:520px)]:h-9"
                disabled={!canSubmit}
                type="submit"
              >
                {isFinal ? "정정 저장" : "결과 제출"}
              </Button>
            ) : (
              <Button
                className="h-10 [@media(max-height:520px)]:h-9"
                disabled={!canAdvanceToNextSet}
                onClick={goNextSet}
                type="button"
                variant="outline"
              >
                다음 세트
              </Button>
            )}
            <Button
              className="h-10 [@media(max-height:520px)]:h-9"
              onClick={() => setSwapped((current) => !current)}
              type="button"
              variant="outline"
            >
              좌우 교체
            </Button>
            <Button
              className="h-10 [@media(max-height:520px)]:h-9"
              onClick={goBackToRoom}
              type="button"
              variant="outline"
            >
              돌아가기
            </Button>
          </div>
        </footer>
      </form>
    </main>
  );
}

function ScoreSide({
  label,
  score,
  onDown,
  onScoreChange,
  onUp,
}: {
  label: string;
  score: number;
  onDown: () => void;
  onScoreChange: (score: number) => void;
  onUp: () => void;
}) {
  const [keypadOpen, setKeypadOpen] = useState(false);
  const [draftScore, setDraftScore] = useState(String(score));

  function openKeypad() {
    setDraftScore(String(score));
    setKeypadOpen(true);
  }

  function pushDigit(digit: string) {
    setDraftScore((current) => {
      const next = current === "0" ? digit : `${current}${digit}`;

      return next.slice(0, 3);
    });
  }

  function backspace() {
    setDraftScore((current) => current.slice(0, -1) || "0");
  }

  function clearDraft() {
    setDraftScore("0");
  }

  function applyDraft() {
    onScoreChange(Number.parseInt(draftScore || "0", 10));
    setKeypadOpen(false);
  }

  return (
    <div className="grid min-h-0 min-w-0 gap-2 rounded-lg border border-border bg-card p-2 text-foreground shadow-sm [grid-template-rows:auto_auto_minmax(0,1fr)_auto] max-[620px]:[grid-template-rows:auto_minmax(0,1fr)] sm:p-3 [@media(max-height:520px)]:gap-1 [@media(max-height:520px)]:p-1.5 [@media(max-height:520px)]:[grid-template-rows:auto_minmax(0,1fr)]">
      <strong className="min-w-0 truncate text-center text-sm font-black sm:text-base [@media(max-height:520px)]:text-xs">
        {label}
      </strong>
      <button
        className="min-h-8 rounded-lg border border-primary bg-primary font-mono text-2xl font-black text-primary-foreground transition hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/20 max-[620px]:hidden [@media(max-height:520px)]:hidden [@media(max-height:520px)]:min-h-7"
        onClick={onUp}
        type="button"
      >
        +
      </button>
      <button
        aria-label={`${label} 점수`}
        className="min-h-0 w-full cursor-pointer rounded-lg border border-border bg-background/80 text-center font-mono text-[clamp(54px,22vmin,150px)] font-black leading-none text-foreground shadow-inner outline-none transition hover:border-primary/45 hover:bg-accent/55 focus-visible:border-primary focus-visible:bg-background focus-visible:ring-3 focus-visible:ring-ring/25"
        onClick={openKeypad}
        type="button"
      >
        {score}
      </button>
      <button
        className="min-h-8 rounded-lg border border-border bg-background font-mono text-2xl font-black text-foreground transition hover:border-destructive/40 hover:bg-destructive/10 focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/20 max-[620px]:hidden [@media(max-height:520px)]:hidden [@media(max-height:520px)]:min-h-7"
        onClick={onDown}
        type="button"
      >
        -
      </button>
      {keypadOpen ? (
        <div className="fixed inset-0 z-50 grid place-items-center p-4">
          <button
            aria-label="키패드 닫기"
            className="absolute inset-0 bg-foreground/35"
            onClick={() => setKeypadOpen(false)}
            type="button"
          />
          <div className="relative z-10 grid w-full max-w-[18rem] gap-3 rounded-xl border border-border bg-card p-3 text-foreground shadow-xl">
            <div className="rounded-lg border border-border bg-background px-3 py-2 text-center font-mono text-5xl font-black leading-none">
              {draftScore}
            </div>
            <div className="grid grid-cols-3 gap-2">
              {["1", "2", "3", "4", "5", "6", "7", "8", "9"].map((digit) => (
                <KeypadButton key={digit} onClick={() => pushDigit(digit)}>
                  {digit}
                </KeypadButton>
              ))}
              <KeypadButton onClick={backspace}>←</KeypadButton>
              <KeypadButton onClick={() => pushDigit("0")}>0</KeypadButton>
              <KeypadButton onClick={clearDraft}>C</KeypadButton>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <Button
                className="h-11"
                onClick={() => setKeypadOpen(false)}
                type="button"
                variant="outline"
              >
                취소
              </Button>
              <Button className="h-11" onClick={applyDraft} type="button">
                적용
              </Button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}

function KeypadButton({
  children,
  onClick,
}: {
  children: string;
  onClick: () => void;
}) {
  return (
    <button
      className="grid h-14 place-items-center rounded-lg border border-border bg-background font-mono text-2xl font-black text-foreground shadow-sm transition hover:bg-accent focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/25"
      onClick={onClick}
      type="button"
    >
      {children}
    </button>
  );
}

function sanitizeScore(score: number) {
  if (!Number.isFinite(score)) {
    return 0;
  }

  return Math.max(0, Math.trunc(score));
}

function ScoreStepButton({
  label,
  sign,
  onClick,
}: {
  label: string;
  sign: "+" | "-";
  onClick: () => void;
}) {
  return (
    <button
      aria-label={`${label} ${sign}`}
      className="grid h-12 min-w-0 place-items-center rounded-lg border border-border bg-card px-1 text-foreground shadow-sm transition hover:bg-accent focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/20"
      onClick={onClick}
      type="button"
    >
      <span className="font-mono text-3xl font-black leading-none">{sign}</span>
    </button>
  );
}

function createSetDraft(set: SetScore): SetDraft {
  setDraftCounter += 1;
  return { ...set, key: `set-${setDraftCounter}` };
}

function setsToText(sets: SetScore[]) {
  return sets
    .map((set) => `${set.playerAScore}-${set.playerBScore}`)
    .join("\n");
}

function validateSetCompletion(
  set: SetScore,
  rule: RoomSnapshot["room"]["scoringRule"],
) {
  if (set.playerAScore === set.playerBScore) {
    return { ok: false, message: "세트가 끝나지 않았습니다." };
  }

  const winner = Math.max(set.playerAScore, set.playerBScore);
  const loser = Math.min(set.playerAScore, set.playerBScore);

  if (winner < rule.targetPoints || winner - loser < rule.winBy) {
    return { ok: false, message: "세트가 끝나지 않았습니다." };
  }

  if (!isValidSetScore(set, rule)) {
    return { ok: false, message: "잘못된 점수입니다." };
  }

  return { ok: true, message: "" };
}

function isValidSetScore(
  set: SetScore,
  rule: RoomSnapshot["room"]["scoringRule"],
) {
  if (set.playerAScore === set.playerBScore) {
    return false;
  }

  const winner = Math.max(set.playerAScore, set.playerBScore);
  const loser = Math.min(set.playerAScore, set.playerBScore);
  const normalWin =
    winner === rule.targetPoints && winner - loser >= rule.winBy;
  const deuceWin =
    winner === loser + rule.winBy &&
    loser >= rule.targetPoints - rule.winBy + 1;

  return normalWin || deuceWin;
}

function validateLocalSets(
  sets: SetScore[],
  rule: RoomSnapshot["room"]["scoringRule"],
) {
  const winsRequired = Math.floor(rule.bestOfSets / 2) + 1;
  const counts = sets.reduce(
    (acc, set) => {
      if (set.playerAScore > set.playerBScore) {
        acc.a += 1;
      } else if (set.playerBScore > set.playerAScore) {
        acc.b += 1;
      }
      return acc;
    },
    { a: 0, b: 0 },
  );
  const winnerSets = Math.max(counts.a, counts.b);
  const loserSets = Math.min(counts.a, counts.b);

  if (sets.some((set) => set.playerAScore === set.playerBScore)) {
    return { ok: false, message: "세트가 끝나지 않았습니다." };
  }

  if (
    sets.some((set) => {
      const winner = Math.max(set.playerAScore, set.playerBScore);
      const loser = Math.min(set.playerAScore, set.playerBScore);
      return winner < rule.targetPoints || winner - loser < rule.winBy;
    })
  ) {
    return { ok: false, message: "세트가 끝나지 않았습니다." };
  }

  if (sets.some((set) => !isValidSetScore(set, rule))) {
    return { ok: false, message: "잘못된 점수입니다." };
  }

  if (sets.length > rule.bestOfSets) {
    return { ok: false, message: "잘못된 점수입니다." };
  }

  if (winnerSets !== winsRequired || loserSets >= winsRequired) {
    return { ok: false, message: "세트가 끝나지 않았습니다." };
  }

  return { ok: true, message: "" };
}
