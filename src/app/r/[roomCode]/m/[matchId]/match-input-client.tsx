"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { io } from "socket.io-client";
import { correctResultAction, submitResultAction } from "@/app/actions/rooms";
import {
  Eyebrow,
  Panel,
  PanelBody,
  RoomTitle,
  SectionHeading,
  Shell,
  StatusBadge,
} from "@/components/ttscore/app-chrome";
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
}: {
  snapshot: RoomSnapshot;
  match: Match;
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
    <Shell className="grid gap-4 py-6 pb-14">
      <Panel>
        <PanelBody className="grid gap-3">
          <Eyebrow>경기 결과</Eyebrow>
          <RoomTitle>
            {match.player_a_name} vs {match.player_b_name}
          </RoomTitle>
          <div className="flex flex-wrap gap-2">
            <StatusBadge>{snapshot.room.matchFormat}</StatusBadge>
            <StatusBadge>
              {snapshot.room.scoringRule.targetPoints}점 · best of{" "}
              {snapshot.room.scoringRule.bestOfSets}
            </StatusBadge>
            <StatusBadge>{isFinal ? "정정" : "입력"}</StatusBadge>
          </div>
        </PanelBody>
      </Panel>

      <Panel className="overflow-hidden">
        <PanelBody>
          <form action={action} className="grid gap-4">
            <input type="hidden" name="roomCode" value={roomCode} />
            <input type="hidden" name="matchId" value={match.id} />
            <input type="hidden" name="sets" value={setsToText(sets)} />
            <SectionHeading
              title="세트"
              meta={`${activeSetIndex + 1}/${sets.length}`}
            />

            <div className="grid items-stretch gap-3 [grid-template-columns:minmax(0,1fr)_auto_minmax(0,1fr)] max-[560px]:gap-2">
              <ScoreSide
                label={leftName}
                score={leftScore}
                onDown={() => stepDisplaySide("left", -1)}
                onUp={() => stepDisplaySide("left", 1)}
              />
              <div className="grid place-items-center px-1">
                <span className="font-mono text-5xl font-black text-muted-foreground max-[560px]:text-3xl">
                  :
                </span>
              </div>
              <ScoreSide
                label={rightName}
                score={rightScore}
                onDown={() => stepDisplaySide("right", -1)}
                onUp={() => stepDisplaySide("right", 1)}
              />
            </div>

            <div className="rounded-lg border border-border bg-background px-3 py-2 font-mono text-xs font-black text-muted-foreground">
              {sets
                .map((set, index) =>
                  index === activeSetIndex
                    ? `${index + 1}세트 [${set.playerAScore}:${set.playerBScore}]`
                    : `${index + 1}세트 ${set.playerAScore}:${set.playerBScore}`,
                )
                .join("  ·  ")}
            </div>

            {guidance ? (
              <p className="m-0 font-bold text-muted-foreground">{guidance}</p>
            ) : null}
            <div className="flex flex-wrap gap-2">
              <Button
                disabled={activeSetIndex === 0}
                onClick={goPreviousSet}
                type="button"
                variant="outline"
              >
                이전 세트
              </Button>
              {validation.ok ? (
                <Button disabled={!canSubmit} type="submit">
                  {isFinal ? "정정 저장" : "결과 제출"}
                </Button>
              ) : (
                <Button
                  disabled={!canAdvanceToNextSet}
                  onClick={goNextSet}
                  type="button"
                  variant="outline"
                >
                  다음 세트
                </Button>
              )}
              <Button
                onClick={() => setSwapped((current) => !current)}
                type="button"
                variant="outline"
              >
                좌우 바꾸기
              </Button>
              <Button asChild variant="outline">
                <Link href={`/r/${roomCode}`}>방으로 돌아가기</Link>
              </Button>
            </div>
          </form>
        </PanelBody>
      </Panel>
    </Shell>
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
    <div className="grid min-w-0 gap-3 rounded-lg border border-border bg-card p-3">
      <strong className="min-w-0 truncate text-center text-base">
        {label}
      </strong>
      <div className="grid gap-2">
        <button
          className="h-12 rounded-lg border border-border bg-background font-mono text-2xl font-black transition hover:border-table/60 hover:bg-table/5 focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
          onClick={onUp}
          type="button"
        >
          +
        </button>
        <span className="text-center font-mono text-[clamp(56px,14vw,132px)] font-black leading-none text-table">
          {score}
        </span>
        <button
          className="h-12 rounded-lg border border-border bg-background font-mono text-2xl font-black transition hover:border-table/60 hover:bg-table/5 focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
          onClick={onDown}
          type="button"
        >
          -
        </button>
      </div>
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
