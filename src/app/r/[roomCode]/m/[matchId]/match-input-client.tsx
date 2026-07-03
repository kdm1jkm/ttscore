"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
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

const pointValues = Array.from({ length: 12 }, (_, index) => index);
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
  const [activeSetIndex, setActiveSetIndex] = useState(0);
  const currentSet = sets[activeSetIndex] ?? sets[0];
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

  function updateSet(index: number, next: SetScore) {
    setSets((current) =>
      current.map((set, setIndex) =>
        setIndex === index ? { ...next, key: set.key } : set,
      ),
    );
  }

  function setPoint(player: "A" | "B", value: number) {
    updateSet(activeSetIndex, {
      ...currentSet,
      [player === "A" ? "playerAScore" : "playerBScore"]: value,
    });
  }

  function stepPoint(player: "A" | "B", delta: number) {
    const key = player === "A" ? "playerAScore" : "playerBScore";
    updateSet(activeSetIndex, {
      ...currentSet,
      [key]: Math.max(0, currentSet[key] + delta),
    });
  }

  function addSet() {
    if (sets.length >= snapshot.room.scoringRule.bestOfSets) {
      return;
    }

    setSets((current) => [
      ...current,
      createSetDraft({ playerAScore: 0, playerBScore: 0 }),
    ]);
    setActiveSetIndex(sets.length);
  }

  function removeSet() {
    if (sets.length <= 1) {
      return;
    }

    setSets((current) =>
      current.filter((_, index) => index !== activeSetIndex),
    );
    setActiveSetIndex((current) => Math.max(0, current - 1));
  }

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

      <Panel>
        <PanelBody className="grid gap-4">
          <SectionHeading
            title="세트"
            meta={`${activeSetIndex + 1}/${sets.length}`}
          />
          <div className="flex flex-wrap gap-2">
            {sets.map((set, index) => (
              <button
                className={`rounded-lg border px-3 py-2 font-mono text-sm font-black ${
                  activeSetIndex === index
                    ? "border-table bg-table text-primary-foreground"
                    : "border-border bg-card"
                }`}
                key={set.key}
                onClick={() => setActiveSetIndex(index)}
                type="button"
              >
                {index + 1}세트 {set.playerAScore}:{set.playerBScore}
              </button>
            ))}
          </div>

          <ScorePanel
            label={match.player_a_name}
            score={currentSet.playerAScore}
            onPick={(value) => setPoint("A", value)}
            onStep={(delta) => stepPoint("A", delta)}
          />
          <ScorePanel
            label={match.player_b_name}
            score={currentSet.playerBScore}
            onPick={(value) => setPoint("B", value)}
            onStep={(delta) => stepPoint("B", delta)}
          />

          <div className="flex flex-wrap gap-2">
            <Button
              disabled={sets.length >= snapshot.room.scoringRule.bestOfSets}
              onClick={addSet}
              type="button"
              variant="outline"
            >
              세트 추가
            </Button>
            <Button
              disabled={sets.length <= 1}
              onClick={removeSet}
              type="button"
              variant="outline"
            >
              세트 삭제
            </Button>
          </div>

          <form action={action} className="grid gap-3">
            <input type="hidden" name="roomCode" value={snapshot.room.code} />
            <input type="hidden" name="matchId" value={match.id} />
            <input type="hidden" name="sets" value={setsToText(sets)} />
            {validation.ok ? null : (
              <p className="m-0 font-bold text-muted-foreground">
                {validation.message}
              </p>
            )}
            <div className="flex flex-wrap gap-2">
              <Button disabled={!canSubmit || !validation.ok} type="submit">
                {isFinal ? "정정 저장" : "결과 제출"}
              </Button>
              <Button asChild variant="outline">
                <Link href={`/r/${snapshot.room.code}`}>방으로 돌아가기</Link>
              </Button>
            </div>
          </form>
        </PanelBody>
      </Panel>
    </Shell>
  );
}

function ScorePanel({
  label,
  score,
  onPick,
  onStep,
}: {
  label: string;
  score: number;
  onPick: (value: number) => void;
  onStep: (delta: number) => void;
}) {
  return (
    <div className="grid gap-2 rounded-lg border border-border bg-card p-3">
      <div className="flex items-center justify-between gap-3">
        <strong className="min-w-0 truncate">{label}</strong>
        <div className="flex items-center gap-2">
          <Button onClick={() => onStep(-1)} type="button" variant="outline">
            -
          </Button>
          <span className="w-14 text-center font-mono text-4xl font-black text-table">
            {score}
          </span>
          <Button onClick={() => onStep(1)} type="button" variant="outline">
            +
          </Button>
        </div>
      </div>
      <div className="grid grid-cols-6 gap-1.5 max-[420px]:grid-cols-4">
        {pointValues.map((value) => (
          <button
            className={`rounded-lg border px-2 py-2 font-mono text-sm font-black ${
              score === value
                ? "border-table bg-table text-primary-foreground"
                : "border-border bg-background"
            }`}
            key={value}
            onClick={() => onPick(value)}
            type="button"
          >
            {value}
          </button>
        ))}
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
