import { compileCompetitionDsl } from "@ttscore/domain/competition/dsl/compiler";
import { parseCompetitionDslDraft } from "@ttscore/domain/competition/dsl/parser";
import { createCompetitionDslPrompt } from "@ttscore/domain/competition/dsl/prompt";
import {
  type CompetitionDslTemplateKind,
  competitionDslTemplateKinds,
  createCompetitionDslTemplateJson,
} from "@ttscore/domain/competition/dsl/templates";
import type { CompetitionPageModel } from "@ttscore/protocol/http/competitions";
import { useActionState, useEffect, useMemo, useState } from "react";
import { Link } from "react-router";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import {
  EventCompetitionRealtimeRefresh,
  type EventCompetitionRealtimeTarget,
} from "@/features/resources/event-competition-realtime";
import { StaleRevisionRecovery } from "@/features/resources/stale-revision-recovery";
import type { CompetitionFormState } from "@/lib/form-actions";
import { useFormActions } from "@/lib/form-actions";

const initialState: CompetitionFormState = { message: "" };

const competitionNodeDepthClasses = [
  "competition-node-depth-0",
  "competition-node-depth-1",
  "competition-node-depth-2",
  "competition-node-depth-3",
  "competition-node-depth-4",
  "competition-node-depth-5",
  "competition-node-depth-6",
] as const;

function competitionNodeDepthClass(depth: number) {
  const depthIndex = Math.min(Math.max(depth - 1, 0), 6);
  return competitionNodeDepthClasses[depthIndex];
}

export function CompetitionConsole({ model }: { model: CompetitionPageModel }) {
  const {
    applyCompetitionDslAction,
    saveCompetitionDslAction,
    saveCompetitionEntriesAction,
    startCompetitionAction,
  } = useFormActions();
  const [dsl, setDsl] = useState(model.dslText);
  const [entries, setEntries] = useState(model.entriesText);
  const [template, setTemplate] =
    useState<CompetitionDslTemplateKind>("round_robin_only");
  const [request, setRequest] = useState("");
  const [revision, setRevision] = useState(model.revision);
  const [applied, setApplied] = useState(false);
  const [copied, setCopied] = useState(false);
  const [clientCheck, setClientCheck] = useState<CompetitionFormState>({
    message: "",
  });
  const [draftState, draftAction, draftPending] = useActionState(
    saveCompetitionDslAction,
    initialState,
  );
  const [applyState, applyAction, applyPending] = useActionState(
    applyCompetitionDslAction,
    initialState,
  );
  const [entryState, entryAction, entryPending] = useActionState(
    saveCompetitionEntriesAction,
    initialState,
  );
  const [startState, startAction, startPending] = useActionState(
    startCompetitionAction,
    initialState,
  );

  useEffect(() => {
    const nextRevision = Math.max(
      applyState.revision ?? 0,
      draftState.revision ?? 0,
      entryState.revision ?? 0,
    );
    if (nextRevision) setRevision((current) => Math.max(current, nextRevision));
    if (applyState.status === "compiled") setApplied(true);
  }, [applyState, draftState, entryState]);

  useEffect(() => {
    if (model.revision <= revision) return;
    setDsl(model.dslText);
    setEntries(model.entriesText);
    setRevision(model.revision);
    setApplied(model.status === "compiled");
    setClientCheck({ message: "" });
  }, [
    model.dslText,
    model.entriesText,
    model.revision,
    model.status,
    revision,
  ]);

  const locked = model.access !== "edit" || applied || model.nodes.length > 0;
  const prompt = useMemo(
    () => createCompetitionDslPrompt({ template, userRequest: request }),
    [request, template],
  );

  function chooseTemplate(next: CompetitionDslTemplateKind) {
    setTemplate(next);
    setDsl(createCompetitionDslTemplateJson(next));
    setClientCheck({ message: "템플릿을 불러왔습니다." });
  }

  function checkDsl() {
    const unsafe = /javascript:|<script|__proto__|select\s+.+\s+from/i.test(
      dsl,
    );
    if (unsafe) {
      setClientCheck({
        message: "구조 값에 코드·SQL처럼 해석될 수 있는 문자열이 있습니다.",
      });
      return;
    }
    const result = parseCompetitionDslDraft(dsl);
    if (!result.success) {
      setClientCheck({
        message: "JSON schema 검사에서 오류를 찾았습니다.",
        issues: result.issues,
      });
      return;
    }
    const executable = compileCompetitionDsl(dsl);
    setClientCheck(
      executable.success
        ? {
            message:
              "구조·의미 검사를 통과했습니다. 서버 적용 때 다시 검사합니다.",
          }
        : {
            message: "의미 검사에서 오류를 찾았습니다.",
            issues: executable.issues,
          },
    );
  }

  async function copyPrompt() {
    try {
      await navigator.clipboard.writeText(prompt);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  }

  const status =
    applied || model.status === "compiled"
      ? "적용됨"
      : statusLabel(model.status);
  const realtimeTargets = useMemo<EventCompetitionRealtimeTarget[]>(
    () => [{ kind: "competition", code: model.realtimeKey, revision }],
    [model.realtimeKey, revision],
  );
  const dslConflict =
    draftState.conflict === "stale-revision" ||
    applyState.conflict === "stale-revision";
  const entryConflict = entryState.conflict === "stale-revision";
  const startConflict = startState.conflict === "stale-revision";

  return (
    <EventCompetitionRealtimeRefresh
      code={model.code}
      observedResources={realtimeTargets}
      resource={{ kind: "competition", code: model.realtimeKey }}
    >
      <main className="mx-auto grid w-[min(1180px,calc(100%_-_32px))] gap-8 py-10 max-[620px]:w-[min(calc(100%_-_32px),1180px)] max-[620px]:py-6">
        <header className="grid gap-4">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="grid gap-2">
              <p className="m-0 text-xs font-medium text-muted-foreground">
                대회 / {model.access === "edit" ? "편집" : "공개"}
              </p>
              <h1 className="m-0 text-3xl font-bold leading-tight">
                {model.name}
              </h1>
              <p className="m-0 text-sm font-semibold text-muted-foreground">
                {status} · 참가자{" "}
                {entries ? entries.split(/\r?\n/).filter(Boolean).length : 0}명
              </p>
            </div>
          </div>
          {model.code !== model.viewCode ? (
            <p className="m-0 text-sm font-semibold text-muted-foreground">
              <Link
                className="font-semibold text-foreground underline underline-offset-4"
                to={`/c/${model.viewCode}`}
              >
                공개 현황 링크 보기
              </Link>
            </p>
          ) : null}
          {model.parentEvent ? (
            <p className="m-0 text-sm font-semibold text-muted-foreground">
              행사 소속 ·{" "}
              <Link
                className="font-semibold text-foreground underline underline-offset-4"
                to={`/e/${model.parentEvent.viewCode}`}
              >
                {model.parentEvent.name} 현황 보기
              </Link>
            </p>
          ) : (
            <p className="m-0 text-sm font-semibold text-muted-foreground">
              독립 대회 · 행사와 내부 데이터를 공유하지 않습니다.
            </p>
          )}
        </header>

        <section className="grid gap-4 min-[980px]:grid-cols-[minmax(0,1.12fr)_minmax(18rem,0.88fr)]">
          <div className="grid gap-4">
            <section className="grid gap-4">
              <div className="flex flex-wrap items-end justify-between gap-3">
                <div>
                  <h2 className="m-0 text-xl font-semibold">DSL 초안</h2>
                </div>
                <span className="font-mono text-xs font-medium text-muted-foreground">
                  64 KiB max
                </span>
              </div>
              <div className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end">
                <Label className="gap-2 text-xs font-medium">
                  반복 구조 템플릿
                  <select
                    aria-label="반복 구조 템플릿"
                    className="h-10 border-0 border-b border-input bg-background px-0 pointer-coarse:h-12 text-sm font-semibold outline-none focus-visible:border-ring"
                    disabled={locked}
                    onChange={(event) =>
                      chooseTemplate(
                        event.target.value as CompetitionDslTemplateKind,
                      )
                    }
                    value={template}
                  >
                    {competitionDslTemplateKinds.map((kind) => (
                      <option key={kind} value={kind}>
                        {templateLabel(kind)}
                      </option>
                    ))}
                  </select>
                </Label>
                <Button
                  disabled={locked}
                  onClick={checkDsl}
                  type="button"
                  variant="outline"
                >
                  구조 검사
                </Button>
              </div>
              <textarea
                aria-label="대회 DSL JSON"
                className="min-h-[30rem] w-full resize-y border-0 border-l-2 border-input bg-transparent pl-3 outline-none focus-visible:border-ring py-1 font-mono text-[13px] leading-6 text-foreground disabled:cursor-not-allowed disabled:opacity-60"
                disabled={locked}
                onChange={(event) => setDsl(event.target.value)}
                spellCheck={false}
                value={dsl}
              />
              <p
                aria-live="polite"
                className="m-0 text-sm font-semibold text-foreground"
              >
                {clientCheck.message ||
                  draftState.message ||
                  applyState.message}
              </p>
              <IssueList
                issues={
                  clientCheck.issues ?? draftState.issues ?? applyState.issues
                }
              />
              {dslConflict ? <StaleRevisionRecovery /> : null}
              {model.access === "edit" && !locked ? (
                <div className="flex flex-wrap justify-end gap-2">
                  <form action={draftAction}>
                    <input name="code" type="hidden" value={model.code} />
                    <input
                      name="expectedRevision"
                      type="hidden"
                      value={revision}
                    />
                    <input name="dsl" type="hidden" value={dsl} />
                    <Button
                      disabled={draftPending}
                      type="submit"
                      variant="outline"
                    >
                      {draftPending ? "저장 중" : "초안 저장"}
                    </Button>
                  </form>
                  <form action={applyAction}>
                    <input name="code" type="hidden" value={model.code} />
                    <input
                      name="expectedRevision"
                      type="hidden"
                      value={revision}
                    />
                    <input name="dsl" type="hidden" value={dsl} />
                    <Button disabled={applyPending} type="submit">
                      {applyPending ? "검증 중" : "실행 구조 적용"}
                    </Button>
                  </form>
                </div>
              ) : null}
            </section>

            {model.access === "edit" && !locked ? (
              <section className="grid gap-3">
                <h2 className="m-0 text-xl font-semibold">참가자 등록</h2>
                <Label className="gap-2 text-xs font-medium">
                  한 줄에 한 명 · 2-40자
                  <textarea
                    aria-label="대회 참가자 이름 목록"
                    className="min-h-36 w-full border-0 border-l-2 border-input bg-transparent pl-3 outline-none focus-visible:border-ring py-1 text-sm font-semibold"
                    onChange={(event) => setEntries(event.target.value)}
                    value={entries}
                  />
                </Label>
                <div className="flex items-center justify-between gap-3">
                  <div className="grid gap-2">
                    <p
                      aria-live="polite"
                      className="m-0 text-sm font-semibold text-foreground"
                    >
                      {entryState.message}
                    </p>
                    {entryConflict ? (
                      <StaleRevisionRecovery className="mt-2" />
                    ) : null}
                  </div>
                  <form action={entryAction}>
                    <input name="code" type="hidden" value={model.code} />
                    <input
                      name="expectedRevision"
                      type="hidden"
                      value={revision}
                    />
                    <input name="entries" type="hidden" value={entries} />
                    <Button disabled={entryPending} type="submit">
                      {entryPending ? "등록 중" : "참가자 저장"}
                    </Button>
                  </form>
                </div>
              </section>
            ) : null}
          </div>

          <aside className="grid content-start gap-4">
            <section className="grid gap-3">
              <h2 className="m-0 text-xl font-semibold">
                내 LLM으로 구조 만들기
              </h2>
              <p className="m-0 text-sm font-semibold leading-6 text-muted-foreground">
                외부 LLM에 붙여 넣을 프롬프트만 생성합니다. TTScore는 LLM
                endpoint나 API key를 사용하지 않습니다.
              </p>
              <Label className="gap-2 text-xs font-medium">
                원하는 구조 설명
                <textarea
                  aria-label="원하는 구조 설명"
                  className="min-h-28 w-full border-0 border-l-2 border-input bg-transparent pl-3 outline-none focus-visible:border-ring py-1 text-sm font-semibold"
                  maxLength={4000}
                  onChange={(event) => setRequest(event.target.value)}
                  placeholder="예: 16조, 조별 3명 round-robin, 각 조 1·2등 진출"
                  value={request}
                />
              </Label>
              <Button onClick={copyPrompt} type="button" variant="outline">
                {copied ? "프롬프트를 복사했습니다" : "프롬프트 복사"}
              </Button>
              <details>
                <summary className="cursor-pointer text-xs font-medium text-foreground">
                  프롬프트 미리 보기
                </summary>
                <textarea
                  aria-label="LLM 프롬프트 미리 보기"
                  className="mt-2 min-h-52 w-full border-0 border-l-2 border-border bg-transparent py-1 pl-3 font-mono text-[11px] leading-5"
                  readOnly
                  value={prompt}
                />
              </details>
            </section>

            {model.access === "edit" &&
            (model.status === "compiled" || applied) &&
            model.nodes.length === 0 ? (
              <section className="grid gap-3">
                <h2 className="m-0 text-xl font-semibold">경기방 생성</h2>
                <p className="m-0 text-sm font-semibold leading-6 text-muted-foreground">
                  적용된 DSL과 참가자 목록으로 준비된 node의 경기방을 만듭니다.
                  생성 뒤에는 구조와 소유 관계가 잠깁니다.
                </p>
                <form action={startAction}>
                  <input name="code" type="hidden" value={model.code} />
                  <input
                    name="expectedRevision"
                    type="hidden"
                    value={revision}
                  />
                  <Button disabled={startPending} type="submit">
                    {startPending ? "경기방 생성 중" : "경기방 생성"}
                  </Button>
                </form>
                <p
                  aria-live="polite"
                  className="m-0 text-sm font-semibold text-foreground"
                >
                  {startState.message}
                </p>
                {startConflict ? <StaleRevisionRecovery /> : null}
              </section>
            ) : null}
          </aside>
        </section>

        <CompetitionTree model={model} />
      </main>
    </EventCompetitionRealtimeRefresh>
  );
}

function CompetitionTree({ model }: { model: CompetitionPageModel }) {
  return (
    <section className="grid gap-4">
      <h2 className="m-0 text-xl font-semibold">대회 안의 경기방</h2>
      {model.nodes.length > 0 ? (
        <ol className="m-0 grid list-none border-t border-border p-0">
          {model.nodes
            .slice()
            .sort(
              (a, b) => a.depth - b.depth || a.nodeKey.localeCompare(b.nodeKey),
            )
            .map((node) => (
              <li
                className={`competition-node ${competitionNodeDepthClass(node.depth)}`}
                key={node.nodeKey}
              >
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border py-3">
                  <div className="flex min-w-0 items-center gap-3">
                    <div className="min-w-0">
                      <strong className="block truncate font-mono text-sm font-semibold">
                        {node.nodeKey}
                      </strong>
                      <span className="text-xs font-medium text-muted-foreground">
                        {node.kind === "round_robin"
                          ? "round-robin"
                          : "knockout"}{" "}
                        · {node.slots} slots · {nodeStatusLabel(node.status)}
                      </span>
                    </div>
                  </div>
                  {model.access === "edit" &&
                    node.status === "room_created" &&
                    node.roomPhase === "completed" && (
                      <AdvanceNode model={model} nodeKey={node.nodeKey} />
                    )}
                  {node.roomCode ? (
                    <Button asChild size="sm" variant="outline">
                      <Link
                        to={`/r/${model.access === "edit" ? (node.roomEditCode ?? node.roomCode) : node.roomCode}`}
                      >
                        경기방 보기
                      </Link>
                    </Button>
                  ) : null}
                </div>
              </li>
            ))}
        </ol>
      ) : (
        <p className="m-0 text-sm font-semibold text-muted-foreground">
          DSL을 적용하고 경기방을 생성하면 실행 tree가 이곳에 나타납니다.
        </p>
      )}
    </section>
  );
}

function IssueList({ issues }: { issues?: CompetitionFormState["issues"] }) {
  if (!issues?.length) return null;
  return (
    <ul className="m-0 grid gap-1 pl-4 text-xs font-medium text-destructive">
      {issues.map((issue, index) => (
        <li key={`${issue.code}-${index}`}>
          {issue.path.join(".") || "root"}: {issue.message}
        </li>
      ))}
    </ul>
  );
}

function statusLabel(status: CompetitionPageModel["status"]) {
  return {
    draft: "초안",
    compiled: "적용됨",
    running: "진행 중",
    completed: "완료",
  }[status];
}

function nodeStatusLabel(
  status: CompetitionPageModel["nodes"][number]["status"],
) {
  return {
    pending: "대기",
    room_created: "경기방 생성",
    completed: "결과 취합",
  }[status];
}

function templateLabel(kind: CompetitionDslTemplateKind) {
  return {
    round_robin_only: "단일 라운드 로빈",
    single_elimination_only: "단일 토너먼트",
    groups_to_knockout: "조별리그 → 토너먼트",
    multi_stage_groups_to_finals: "다단계 조별 → 결승",
  }[kind];
}

function AdvanceNode({
  model,
  nodeKey,
}: {
  model: CompetitionPageModel;
  nodeKey: string;
}) {
  const { advanceCompetitionAction } = useFormActions();
  const [state, action, pending] = useActionState(
    advanceCompetitionAction,
    initialState,
  );
  return (
    <form action={action}>
      <input type="hidden" name="code" value={model.code} />
      <input type="hidden" name="nodeKey" value={nodeKey} />
      <input type="hidden" name="expectedRevision" value={model.revision} />
      <Button disabled={pending}>결과 취합</Button>
      <output>{state.message}</output>
      {state.conflict && <StaleRevisionRecovery />}
    </form>
  );
}
