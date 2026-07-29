"use client";

import Link from "next/link";
import { useActionState, useEffect, useMemo, useState } from "react";
import {
  createEventCompetitionAction,
  updateEventNameAction,
} from "@/app/_actions/event/actions.ts";
import type { ResourceFormState } from "@/app/_actions/event/form.ts";
import {
  EventCompetitionRealtimeRefresh,
  type EventCompetitionRealtimeTarget,
} from "@/app/_resources/event-competition-realtime";
import { StaleRevisionRecovery } from "@/app/_resources/stale-revision-recovery";
import { EventConsoleAppearance } from "@/components/ui/app/e/[eventCode]/event-console";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { EventSnapshot } from "@/domain/event/types.ts";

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

  const realtimeTargets = useMemo<EventCompetitionRealtimeTarget[]>(
    () => [
      { kind: "event", code: realtimeKey, revision },
      ...snapshot.competitions.map((competition) => ({
        kind: "competition" as const,
        code: competition.competitionId,
        revision: competition.competitionRevision,
      })),
    ],
    [realtimeKey, revision, snapshot.competitions],
  );

  return (
    <EventCompetitionRealtimeRefresh targets={realtimeTargets}>
      <EventConsoleAppearance as="main" part="main">
        <EventConsoleAppearance as="header" part="header">
          <EventConsoleAppearance as="div" part="div1">
            <EventConsoleAppearance as="div" part="div2">
              <EventConsoleAppearance as="p" part="p1">
                행사 / {access === "edit" ? "편집" : "공개"}
              </EventConsoleAppearance>
              <EventConsoleAppearance as="h1" part="h1">
                {snapshot.event.name}
              </EventConsoleAppearance>
              <EventConsoleAppearance as="p" part="p2">
                대회 {snapshot.competitions.length}개 · revision {revision}
              </EventConsoleAppearance>
            </EventConsoleAppearance>
            <EventConsoleAppearance as="div" part="div3">
              <EventConsoleAppearance as="span" part="span1">
                행사 상태
              </EventConsoleAppearance>
              LIVE
              <span>meta-tree</span>
            </EventConsoleAppearance>
          </EventConsoleAppearance>
          {code !== viewCode ? (
            <EventConsoleAppearance as="p" part="p3">
              <EventConsoleAppearance
                as={Link}
                part="link"
                href={`/e/${viewCode}`}
              >
                공개 현황 링크 보기
              </EventConsoleAppearance>
            </EventConsoleAppearance>
          ) : null}
          {access === "edit" ? (
            <EventConsoleAppearance as="form" part="form1" action={nameAction}>
              <input name="code" type="hidden" value={code} />
              <input name="expectedRevision" type="hidden" value={revision} />
              <EventConsoleAppearance as={Label} part="label1">
                행사 이름
                <Input
                  defaultValue={snapshot.event.name}
                  name="name"
                  maxLength={80}
                />
              </EventConsoleAppearance>
              <Button disabled={namePending} type="submit" variant="outline">
                {namePending ? "저장 중" : "이름 저장"}
              </Button>
              <EventConsoleAppearance as="p" part="p4" aria-live="polite">
                {nameState.message}
              </EventConsoleAppearance>
              {nameState.conflict === "stale-revision" ? (
                <StaleRevisionRecovery
                  layout="wide"
                  onRefresh={() => window.location.reload()}
                />
              ) : null}
            </EventConsoleAppearance>
          ) : null}
        </EventConsoleAppearance>

        <EventConsoleAppearance as="section" part="section1">
          <EventConsoleAppearance as="div" part="div4">
            <div>
              <EventConsoleAppearance as="p" part="p5">
                competition rail
              </EventConsoleAppearance>
              <EventConsoleAppearance as="h2" part="h21">
                행사 안의 대회
              </EventConsoleAppearance>
            </div>
            <EventConsoleAppearance as="span" part="span2">
              소유 관계는 생성 시 고정
            </EventConsoleAppearance>
          </EventConsoleAppearance>

          {snapshot.competitions.length > 0 ? (
            <EventConsoleAppearance as="ol" part="ol">
              {snapshot.competitions
                .slice()
                .sort((a, b) => a.order - b.order)
                .map((competition, index) => (
                  <EventConsoleAppearance
                    as="li"
                    part="li"
                    key={competition.competitionId}
                  >
                    <EventConsoleAppearance as="span" part="span3">
                      {String(index + 1).padStart(2, "0")}
                    </EventConsoleAppearance>
                    <EventConsoleAppearance as="article" part="article">
                      <EventConsoleAppearance as="div" part="div5">
                        <EventConsoleAppearance as="div" part="div6">
                          <EventConsoleAppearance as="h3" part="h3">
                            {competition.competitionNameSnapshot}
                          </EventConsoleAppearance>
                          <EventConsoleAppearance as="span" part="span4">
                            {phaseLabel(competition.phase)}
                          </EventConsoleAppearance>
                        </EventConsoleAppearance>
                        <EventConsoleAppearance as="p" part="p6">
                          {structureLabel(competition.structureKind)} · 경기방{" "}
                          {competition.roomCounts.total}개 ·{" "}
                          {attentionLabel(competition.attention)}
                        </EventConsoleAppearance>
                      </EventConsoleAppearance>
                      <Button asChild size="sm" variant="outline">
                        <Link href={`/c/${competition.competitionViewCode}`}>
                          대회 현황 보기
                        </Link>
                      </Button>
                    </EventConsoleAppearance>
                  </EventConsoleAppearance>
                ))}
            </EventConsoleAppearance>
          ) : (
            <EventConsoleAppearance as="p" part="p7">
              아직 행사에 연결된 대회가 없습니다.
            </EventConsoleAppearance>
          )}
        </EventConsoleAppearance>

        {access === "edit" ? (
          <EventConsoleAppearance as="section" part="section2">
            <div>
              <EventConsoleAppearance as="h2" part="h22">
                행사에 대회 추가
              </EventConsoleAppearance>
              <EventConsoleAppearance as="p" part="p8">
                이 행사에서 생성한 대회만 행사에 연결됩니다. 생성 후 연결을 뗄
                수 없습니다.
              </EventConsoleAppearance>
            </div>
            <EventConsoleAppearance
              as="form"
              part="form2"
              action={competitionAction}
            >
              <input name="code" type="hidden" value={code} />
              <EventConsoleAppearance as={Label} part="label2">
                대회 이름
                <Input
                  name="name"
                  maxLength={80}
                  placeholder="예선 / 상위부 / 단체전"
                  required
                />
              </EventConsoleAppearance>
              <Button disabled={competitionPending} type="submit">
                {competitionPending ? "생성 중" : "대회 만들기"}
              </Button>
              <EventConsoleAppearance as="p" part="p9" aria-live="polite">
                {competitionState.message}
              </EventConsoleAppearance>
            </EventConsoleAppearance>
          </EventConsoleAppearance>
        ) : null}
      </EventConsoleAppearance>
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
