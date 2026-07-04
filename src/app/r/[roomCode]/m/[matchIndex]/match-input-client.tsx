"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { io } from "socket.io-client";
import { correctResultAction, submitResultAction } from "@/app/actions/rooms";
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
  const [sets, setSets] = useState<SetDraft[]>(
    (match.sets.length > 0
      ? match.sets
      : [{ playerAScore: 0, playerBScore: 0 }]
    ).map(createSetDraft),
  );
  const socketRef = useRef<ReturnType<typeof io> | null>(null);
  const skipNextDraftEmitRef = useRef(false);
  const [activeSetIndex, setActiveSetIndex] = useState(0);
  const [swapped, setSwapped] = useState(false);
  const currentSet = sets[activeSetIndex] ?? sets[0];
  const roomCode = snapshot.room.code;
  const isFinal = match.status === "completed" || match.status === "corrected";
  const isPlayer =
    snapshot.viewer.memberId === match.player_a_member_id ||
    snapshot.viewer.memberId === match.player_b_member_id;
  const canSubmit =
    !snapshot.room.isCompleted &&
    (snapshot.viewer.isOwner || (!isFinal && isPlayer));
  const action = isFinal ? correctResultAction : submitResultAction;
  const validation = useMemo(
    () => validateLocalSets(sets, snapshot.room.scoringRule),
    [sets, snapshot.room.scoringRule],
  );
  const currentSetCompletion = validateSetCompletion(
    currentSet,
    snapshot.room.scoringRule,
  );

  function updateSet(index: number, next: SetScore) {
    setSets((current) =>
      current.map((set, setIndex) =>
        setIndex === index ? { ...next, key: set.key } : set,
      ),
    );
  }

  function stepPoint(player: "A" | "B", delta: number) {
    const key = player === "A" ? "playerAScore" : "playerBScore";
    updateSet(activeSetIndex, {
      ...currentSet,
      [key]: Math.max(0, currentSet[key] + delta),
    });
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
  const guidance = validation.ok
    ? ""
    : currentSetCompletion.ok
      ? validation.message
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
    socketRef.current = socket;
    socket.emit("room:join", roomCode);
    socket.on("room:match-draft", (draft: MatchDraft) => {
      if (draft.roomCode !== roomCode || draft.matchId !== match.id) {
        return;
      }

      skipNextDraftEmitRef.current = true;
      setSets(draft.sets.map(createSetDraft));
      setActiveSetIndex(Math.min(draft.activeSetIndex, draft.sets.length - 1));
    });

    return () => {
      socket.emit("room:match-draft-clear", {
        roomCode,
        matchId: match.id,
      });
      socket.disconnect();
      socketRef.current = null;
    };
  }, [match.id, roomCode]);

  useEffect(() => {
    if (skipNextDraftEmitRef.current) {
      skipNextDraftEmitRef.current = false;
      return;
    }

    socketRef.current?.emit("room:match-draft", {
      roomCode,
      matchId: match.id,
      activeSetIndex,
      sets: sets.map((set) => ({
        playerAScore: set.playerAScore,
        playerBScore: set.playerBScore,
      })),
    });
  }, [activeSetIndex, match.id, roomCode, sets]);

  return (
    <main className="fixed inset-0 overflow-hidden bg-night p-2 text-primary-foreground sm:p-3">
      <form
        action={action}
        className="grid h-full min-h-0 gap-2 [grid-template-rows:auto_minmax(0,1fr)_auto]"
      >
        <input type="hidden" name="roomCode" value={roomCode} />
        <input type="hidden" name="matchId" value={match.id} />
        <input type="hidden" name="matchIndex" value={matchIndex} />
        <input type="hidden" name="sets" value={setsToText(sets)} />

        <header className="grid min-h-0 grid-cols-[minmax(0,1fr)_auto] items-center gap-2 rounded-lg border border-primary-foreground/15 bg-chalk px-3 py-2 text-night shadow-[0_10px_26px_rgba(0,0,0,0.22)] [@media(max-height:520px)]:py-1.5">
          <div className="min-w-0">
            <p className="m-0 font-mono text-[10px] font-black uppercase text-rubber">
              {isFinal ? "정정" : "경기 입력"} · {snapshot.room.matchFormat} ·{" "}
              {activeSetIndex + 1}/{sets.length}
            </p>
            <h1 className="m-0 truncate text-base font-black leading-tight text-night sm:text-xl [@media(max-height:520px)]:text-sm">
              {match.player_a_name} vs {match.player_b_name}
            </h1>
          </div>
          <Button asChild size="sm" variant="outline">
            <Link href={`/r/${roomCode}`}>나가기</Link>
          </Button>
        </header>

        <section className="grid min-h-0 items-stretch gap-2 [grid-template-columns:minmax(0,1fr)_auto_minmax(0,1fr)]">
          <ScoreSide
            label={leftName}
            score={leftScore}
            onDown={() => stepDisplaySide("left", -1)}
            onUp={() => stepDisplaySide("left", 1)}
          />
          <div className="grid min-w-3 place-items-center">
            <span className="font-mono text-[clamp(24px,6vmin,56px)] font-black text-primary-foreground/45">
              :
            </span>
          </div>
          <ScoreSide
            label={rightName}
            score={rightScore}
            onDown={() => stepDisplaySide("right", -1)}
            onUp={() => stepDisplaySide("right", 1)}
          />
        </section>

        <footer className="grid min-h-0 gap-2">
          <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 rounded-lg border border-primary-foreground/15 bg-primary-foreground/8 px-3 py-2 [@media(max-height:520px)]:py-1.5">
            <p className="m-0 min-w-0 overflow-hidden text-ellipsis whitespace-nowrap font-mono text-[11px] font-black text-primary-foreground/78">
              {setSummary}
            </p>
            <span className="font-mono text-[11px] font-black text-score">
              {snapshot.room.scoringRule.targetPoints}점
            </span>
          </div>

          {guidance ? (
            <p className="m-0 min-h-4 overflow-hidden text-ellipsis whitespace-nowrap text-xs font-bold text-primary-foreground/65 [@media(max-height:520px)]:hidden">
              {guidance}
            </p>
          ) : null}

          <div className="grid grid-cols-4 gap-2 max-[520px]:grid-cols-2">
            <Button
              className="h-10 bg-chalk text-night hover:bg-score/25 [@media(max-height:520px)]:h-9"
              disabled={activeSetIndex === 0}
              onClick={goPreviousSet}
              type="button"
              variant="outline"
            >
              이전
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
                className="h-10 bg-chalk text-night hover:bg-score/25 [@media(max-height:520px)]:h-9"
                disabled={!canAdvanceToNextSet}
                onClick={goNextSet}
                type="button"
                variant="outline"
              >
                다음
              </Button>
            )}
            <Button
              className="h-10 bg-chalk text-night hover:bg-score/25 [@media(max-height:520px)]:h-9"
              onClick={() => setSwapped((current) => !current)}
              type="button"
              variant="outline"
            >
              좌우
            </Button>
            <Button
              asChild
              className="h-10 bg-chalk text-night hover:bg-score/25 [@media(max-height:520px)]:h-9"
              variant="outline"
            >
              <Link href={`/r/${roomCode}`}>방</Link>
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
  onUp,
}: {
  label: string;
  score: number;
  onDown: () => void;
  onUp: () => void;
}) {
  return (
    <div className="grid min-h-0 min-w-0 gap-2 rounded-lg border border-primary-foreground/15 bg-chalk p-2 text-night shadow-[0_14px_34px_rgba(0,0,0,0.25)] [grid-template-rows:auto_auto_minmax(0,1fr)_auto] sm:p-3 [@media(max-height:520px)]:gap-1 [@media(max-height:520px)]:p-1.5">
      <strong className="min-w-0 truncate text-center text-sm font-black sm:text-base [@media(max-height:520px)]:text-xs">
        {label}
      </strong>
      <button
        className="min-h-8 rounded-lg border border-night/15 bg-night font-mono text-2xl font-black text-primary-foreground transition hover:bg-table focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50 [@media(max-height:520px)]:min-h-7"
        onClick={onUp}
        type="button"
      >
        +
      </button>
      <span className="grid min-h-0 place-items-center text-center font-mono text-[clamp(54px,22vmin,150px)] font-black leading-none text-table-dark">
        {score}
      </span>
      <button
        className="min-h-8 rounded-lg border border-night/15 bg-background font-mono text-2xl font-black text-night transition hover:border-rubber/60 hover:bg-rubber/10 focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50 [@media(max-height:520px)]:min-h-7"
        onClick={onDown}
        type="button"
      >
        -
      </button>
    </div>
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
    return { ok: false, message: "현재 세트가 아직 끝나지 않았습니다." };
  }

  const winner = Math.max(set.playerAScore, set.playerBScore);
  const loser = Math.min(set.playerAScore, set.playerBScore);

  if (winner < rule.targetPoints || winner - loser < rule.winBy) {
    return {
      ok: false,
      message: `${rule.targetPoints}점 이상, ${rule.winBy}점 차 이상이면 다음으로 넘어갑니다.`,
    };
  }

  return { ok: true, message: "" };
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
    return { ok: false, message: "동점 세트는 제출할 수 없습니다." };
  }

  if (
    sets.some((set) => {
      const winner = Math.max(set.playerAScore, set.playerBScore);
      const loser = Math.min(set.playerAScore, set.playerBScore);
      return winner < rule.targetPoints || winner - loser < rule.winBy;
    })
  ) {
    return {
      ok: false,
      message: `${rule.targetPoints}점 이상, ${rule.winBy}점 차 이상이어야 합니다.`,
    };
  }

  if (sets.length > rule.bestOfSets) {
    return { ok: false, message: `최대 ${rule.bestOfSets}세트입니다.` };
  }

  if (winnerSets !== winsRequired || loserSets >= winsRequired) {
    return {
      ok: false,
      message: `${winsRequired}세트를 먼저 이긴 결과만 제출할 수 있습니다.`,
    };
  }

  return { ok: true, message: "" };
}
