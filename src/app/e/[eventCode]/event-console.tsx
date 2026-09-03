"use client";

import Link from "next/link";
import { useActionState, useEffect, useState } from "react";
import {
  createEventCompetitionAction,
  updateEventNameAction,
} from "@/app/_actions/event/actions";
import type { ResourceFormState } from "@/app/_actions/event/form";
import {
  EventCompetitionRealtimeRefresh,
  type EventCompetitionRealtimeTarget,
} from "@/app/_resources/event-competition-realtime";
import { StaleRevisionRecovery } from "@/app/_resources/stale-revision-recovery";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { EventSnapshot } from "@/domain/event/types";

const initialState: ResourceFormState = { message: "" };

export function EventConsole({
  code,
  access,
  snapshot,
  realtimeKey,
  viewCode,
}: {
  code: string;
  access: "edit" | "view";
  snapshot: EventSnapshot;
  realtimeKey: string;
  viewCode: string;
}) {
  const [nameState, nameAction, namePending] = useActionState(
    updateEventNameAction,
    initialState,
  );
  const [competitionState, competitionAction, competitionPending] =
    useActionState(createEventCompetitionAction, initialState);
  const [revision, setRevision] = useState(snapshot.revision);

  useEffect(() => {
    setRevision(snapshot.revision);
  }, [snapshot.revision]);

  useEffect(() => {
    if (nameState.revision) setRevision(nameState.revision);
  }, [nameState.revision]);

  const realtimeTargets: EventCompetitionRealtimeTarget[] = [
    { kind: "event", code: realtimeKey, revision },
    ...snapshot.competitions.map((competition) => ({
      kind: "competition" as const,
      code: competition.competitionId,
      revision: competition.competitionRevision,
    })),
  ];

  return (
    <EventCompetitionRealtimeRefresh
      aggregateKey={snapshot.competitions
        .map(
          (competition) =>
            `${competition.roomCounts.setup}:${competition.roomCounts.active}:${competition.roomCounts.completed}`,
        )
        .join("|")}
      observedResources={realtimeTargets}
      subscriptionResources={[{ kind: "event", code: realtimeKey }]}
    >
      <main className="mx-auto grid w-[min(1120px,calc(100%_-_32px))] gap-7 py-10 max-[620px]:w-[min(calc(100%_-_20px),1120px)] max-[620px]:py-5">
        <header className="event-hero grid gap-4 rounded-2xl border border-border bg-card px-6 py-7 shadow-[0_18px_44px_rgb(17_24_39_/_7%)] max-[620px]:px-4 max-[620px]:py-5">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="grid gap-2">
              <p className="m-0 font-mono text-[11px] font-extrabold uppercase tracking-[0.16em] text-primary">
                행사 / {access === "edit" ? "편집" : "공개"}
              </p>
              <h1 className="m-0 text-[clamp(30px,5vw,54px)] font-black leading-none tracking-[-0.05em]">
                {snapshot.event.name}
              </h1>
              <p className="m-0 text-sm font-bold text-muted-foreground">
                대회 {snapshot.competitions.length}개 · revision {revision}
              </p>
            </div>
            <div className="event-stamp">
              <span className="sr-only">행사 상태</span>
              LIVE
              <span>meta-tree</span>
            </div>
          </div>
          {code !== viewCode ? (
            <p className="m-0 border-t border-border pt-3 text-sm font-bold text-muted-foreground">
              <Link
                className="font-black text-primary underline underline-offset-4"
                href={`/e/${viewCode}`}
              >
                공개 현황 링크 보기
              </Link>
            </p>
          ) : null}
          {access === "edit" ? (
            <form
              action={nameAction}
              className="grid gap-2 border-t border-border pt-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end"
            >
              <input name="code" type="hidden" value={code} />
              <input name="expectedRevision" type="hidden" value={revision} />
              <Label className="gap-1 text-xs font-extrabold">
                행사 이름
                <Input
                  defaultValue={snapshot.event.name}
                  name="name"
                  maxLength={80}
                />
              </Label>
              <Button disabled={namePending} type="submit" variant="outline">
                {namePending ? "저장 중" : "이름 저장"}
              </Button>
              <p
                aria-live="polite"
                className="m-0 text-xs font-bold text-primary sm:col-span-2"
              >
                {nameState.message}
              </p>
              {nameState.conflict === "stale-revision" ? (
                <StaleRevisionRecovery
                  className="sm:col-span-2"
                  onRefresh={() => window.location.reload()}
                />
              ) : null}
            </form>
          ) : null}
        </header>

        <section className="grid gap-4">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="m-0 font-mono text-[11px] font-extrabold uppercase tracking-[0.16em] text-primary">
                competition rail
              </p>
              <h2 className="m-0 mt-1 text-2xl font-black tracking-[-0.03em]">
                행사 안의 대회
              </h2>
            </div>
            <span className="font-mono text-xs font-bold text-muted-foreground">
              소유 관계는 생성 시 고정
            </span>
          </div>

          {snapshot.competitions.length > 0 ? (
            <ol className="event-rail grid gap-3">
              {snapshot.competitions
                .slice()
                .sort((a, b) => a.order - b.order)
                .map((competition, index) => (
                  <li
                    className="event-rail-item"
                    key={competition.competitionId}
                  >
                    <span className="event-rail-index">
                      {String(index + 1).padStart(2, "0")}
                    </span>
                    <article className="grid gap-3 rounded-xl border border-border bg-card p-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
                      <div className="grid gap-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="m-0 text-lg font-black">
                            {competition.competitionNameSnapshot}
                          </h3>
                          <span className="rounded-full bg-primary/10 px-2 py-0.5 font-mono text-[11px] font-extrabold text-primary">
                            {phaseLabel(competition.phase)}
                          </span>
                        </div>
                        <p className="m-0 text-sm font-bold text-muted-foreground">
                          {structureLabel(competition.structureKind)} · 경기방{" "}
                          {competition.roomCounts.total}개 ·{" "}
                          {attentionLabel(competition.attention)}
                        </p>
                      </div>
                      <Button asChild size="sm" variant="outline">
                        <Link href={`/c/${competition.competitionViewCode}`}>
                          대회 현황 보기
                        </Link>
                      </Button>
                    </article>
                  </li>
                ))}
            </ol>
          ) : (
            <p className="m-0 rounded-xl border border-dashed border-border px-4 py-8 text-center text-sm font-bold text-muted-foreground">
              아직 행사에 연결된 대회가 없습니다.
            </p>
          )}
        </section>

        {access === "edit" ? (
          <section className="grid gap-3 rounded-xl border border-primary/25 bg-primary/5 p-4">
            <div>
              <h2 className="m-0 text-base font-black">행사에 대회 추가</h2>
              <p className="m-0 mt-1 text-sm font-semibold text-muted-foreground">
                이 행사에서 생성한 대회만 행사에 연결됩니다. 생성 후 연결을 뗄
                수 없습니다.
              </p>
            </div>
            <form
              action={competitionAction}
              className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end"
            >
              <input name="code" type="hidden" value={code} />
              <Label className="gap-1 text-xs font-extrabold">
                대회 이름
                <Input
                  name="name"
                  maxLength={80}
                  placeholder="예선 / 상위부 / 단체전"
                  required
                />
              </Label>
              <Button disabled={competitionPending} type="submit">
                {competitionPending ? "생성 중" : "대회 만들기"}
              </Button>
              <p
                aria-live="polite"
                className="m-0 text-xs font-bold text-destructive sm:col-span-2"
              >
                {competitionState.message}
              </p>
            </form>
          </section>
        ) : null}
      </main>
    </EventCompetitionRealtimeRefresh>
  );
}

function phaseLabel(phase: EventSnapshot["competitions"][number]["phase"]) {
  return {
    draft: "초안",
    compiled: "적용됨",
    running: "진행 중",
    completed: "완료",
  }[phase];
}

function structureLabel(
  kind: EventSnapshot["competitions"][number]["structureKind"],
) {
  return {
    round_robin: "라운드 로빈",
    single_elimination: "토너먼트",
    mixed: "혼합 구조",
  }[kind];
}

function attentionLabel(
  attention: EventSnapshot["competitions"][number]["attention"],
) {
  return {
    none: "대기 없음",
    needs_setup: "설정 필요",
    waiting_for_results: "결과 대기",
  }[attention];
}
