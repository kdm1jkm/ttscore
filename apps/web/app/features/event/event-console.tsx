import type { EventSnapshot } from "@ttscore/domain/event/types";
import { useActionState, useEffect, useState } from "react";
import { Link } from "react-router";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  EventCompetitionRealtimeRefresh,
  type EventCompetitionRealtimeTarget,
} from "@/features/resources/event-competition-realtime";
import { StaleRevisionRecovery } from "@/features/resources/stale-revision-recovery";
import type { ResourceFormState } from "@/lib/form-actions";
import { useFormActions } from "@/lib/form-actions";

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
  const { createEventCompetitionAction, updateEventNameAction } =
    useFormActions();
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
      code={code}
      observedResources={realtimeTargets}
      resource={{ kind: "event", code: realtimeKey }}
    >
      <main className="mx-auto grid w-[min(1120px,calc(100%_-_32px))] gap-8 py-10 max-[620px]:w-[min(calc(100%_-_32px),1120px)] max-[620px]:py-6">
        <header className="grid gap-4">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="grid gap-2">
              <p className="m-0 text-xs font-medium text-muted-foreground">
                행사 / {access === "edit" ? "편집" : "공개"}
              </p>
              <h1 className="m-0 text-3xl font-bold leading-tight">
                {snapshot.event.name}
              </h1>
              <p className="m-0 text-sm font-semibold text-muted-foreground">
                대회 {snapshot.competitions.length}개
              </p>
            </div>
          </div>
          {code !== viewCode ? (
            <p className="m-0 text-sm font-semibold text-muted-foreground">
              <Link
                className="font-semibold text-foreground underline underline-offset-4"
                to={`/e/${viewCode}`}
              >
                공개 현황 링크 보기
              </Link>
            </p>
          ) : null}
          {access === "edit" ? (
            <form
              action={nameAction}
              className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end"
            >
              <input name="code" type="hidden" value={code} />
              <input name="expectedRevision" type="hidden" value={revision} />
              <Label className="gap-1 text-xs font-medium">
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
                className="m-0 text-xs font-medium text-foreground sm:col-span-2"
              >
                {nameState.message}
              </p>
              {nameState.conflict === "stale-revision" ? (
                <StaleRevisionRecovery className="sm:col-span-2" />
              ) : null}
            </form>
          ) : null}
        </header>

        <section className="grid gap-4">
          <h2 className="m-0 text-xl font-semibold">행사 안의 대회</h2>

          {snapshot.competitions.length > 0 ? (
            <ol className="m-0 grid list-none border-t border-border p-0">
              {snapshot.competitions
                .slice()
                .sort((a, b) => a.order - b.order)
                .map((competition) => (
                  <li
                    className="grid gap-3 border-b border-border py-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center"
                    key={competition.competitionId}
                  >
                    <div className="grid gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="m-0 text-lg font-semibold">
                          {competition.competitionNameSnapshot}
                        </h3>
                        <span className="text-xs font-medium text-muted-foreground">
                          {phaseLabel(competition.phase)}
                        </span>
                      </div>
                      <p className="m-0 text-sm font-semibold text-muted-foreground">
                        {structureLabel(competition.structureKind)} · 대진{" "}
                        {competition.roomCounts.total}개 ·{" "}
                        {attentionLabel(competition.attention)}
                      </p>
                    </div>
                    <Button asChild size="sm" variant="outline">
                      <Link to={`/c/${competition.competitionViewCode}`}>
                        대회 현황 보기
                      </Link>
                    </Button>
                  </li>
                ))}
            </ol>
          ) : (
            <p className="m-0 text-sm font-semibold text-muted-foreground">
              아직 행사에 연결된 대회가 없습니다.
            </p>
          )}
        </section>

        {access === "edit" ? (
          <section className="grid gap-3">
            <div>
              <h2 className="m-0 text-xl font-semibold">행사에 대회 추가</h2>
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
              <Label className="gap-1 text-xs font-medium">
                대회 이름
                <Input
                  name="name"
                  maxLength={80}
                  placeholder="예선 / 상위부 / 단체전"
                  required
                />
              </Label>
              <Button disabled={competitionPending} type="submit">
                {competitionPending ? "만드는 중" : "대회 만들기"}
              </Button>
              <p
                aria-live="polite"
                className="m-0 text-xs font-medium text-destructive sm:col-span-2"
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
