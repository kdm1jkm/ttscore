"use client";

import Link from "next/link";
import { useActionState, useEffect, useMemo, useState } from "react";
import {
  applyCompetitionDslAction,
  saveCompetitionDslAction,
  saveCompetitionEntriesAction,
  startCompetitionAction,
} from "@/app/_actions/competition/actions.ts";
import type { CompetitionFormState } from "@/app/_actions/competition/form.ts";
import {
  EventCompetitionRealtimeRefresh,
  type EventCompetitionRealtimeTarget,
} from "@/app/_resources/event-competition-realtime";
import { StaleRevisionRecovery } from "@/app/_resources/stale-revision-recovery";
import { CompetitionConsoleAppearance } from "@/components/ui/app/c/[competitionCode]/competition-console";
import { Button } from "@/components/ui/button";
import { CompetitionTreeNode } from "@/components/ui/competition-tree-node";
import { Label } from "@/components/ui/label";
import { compileCompetitionDsl } from "@/domain/competition/dsl/compiler.ts";
import { parseCompetitionDslDraft } from "@/domain/competition/dsl/parser.ts";
import { createCompetitionDslPrompt } from "@/domain/competition/dsl/prompt.ts";
import {
  type CompetitionDslTemplateKind,
  competitionDslTemplateKinds,
  createCompetitionDslTemplateJson,
} from "@/domain/competition/dsl/templates.ts";

type CompetitionPageModel = {
  access: "edit" | "view";
  code: string;
  viewCode: string;
  realtimeKey: string;
  revision: number;
  name: string;
  status: "draft" | "compiled" | "running" | "completed";
  dslText: string;
  entriesText: string;
  parentEvent: { name: string; viewCode: string } | null;
  nodes: Array<{
    nodeKey: string;
    parentKey: string | null;
    depth: number;
    kind: "round_robin" | "single_elimination";
    slots: number;
    status: "pending" | "room_created" | "completed";
    roomCode: string | null;
    roomPhase: "setup" | "league" | "completed" | null;
  }>;
};

const initialState: CompetitionFormState = { message: "" };

export function CompetitionConsole({ model }: { model: CompetitionPageModel }) {
  const [dsl, setDsl] = useState(model.dslText);
  const [entries, setEntries] = useState(model.entriesText);
  const [template, setTemplate] =
    useState<CompetitionDslTemplateKind>("round_robin_only");
  const [request, setRequest] = useState("");
  const [revision, setRevision] = useState(model.revision);
  const [applied, setApplied] = useState(false);
  const [refreshedAfterStart, setRefreshedAfterStart] = useState(false);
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
    const nextRevision =
      applyState.revision ?? draftState.revision ?? entryState.revision;
    if (nextRevision) setRevision(nextRevision);
    if (applyState.status === "compiled") setApplied(true);
  }, [applyState, draftState, entryState]);

  useEffect(() => {
    if (startState.started && !refreshedAfterStart) {
      setRefreshedAfterStart(true);
      window.location.reload();
    }
  }, [refreshedAfterStart, startState.started]);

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
    <EventCompetitionRealtimeRefresh targets={realtimeTargets}>
      <CompetitionConsoleAppearance as="main" part="main">
        <CompetitionConsoleAppearance as="header" part="header">
          <CompetitionConsoleAppearance as="div" part="div1">
            <CompetitionConsoleAppearance as="div" part="div2">
              <CompetitionConsoleAppearance as="p" part="p1">
                대회 / {model.access === "edit" ? "편집" : "공개"}
              </CompetitionConsoleAppearance>
              <CompetitionConsoleAppearance as="h1" part="h1">
                {model.name}
              </CompetitionConsoleAppearance>
              <CompetitionConsoleAppearance as="p" part="p2">
                {status} · revision {revision} · 참가자{" "}
                {entries ? entries.split(/\r?\n/).filter(Boolean).length : 0}명
              </CompetitionConsoleAppearance>
            </CompetitionConsoleAppearance>
            <CompetitionConsoleAppearance as="div" part="div3">
              <CompetitionConsoleAppearance as="span" part="span1">
                대회 구조 상태
              </CompetitionConsoleAppearance>
              DSL v1
              <span>
                {model.nodes.length
                  ? `${model.nodes.length} rooms`
                  : "not started"}
              </span>
            </CompetitionConsoleAppearance>
          </CompetitionConsoleAppearance>
          {model.code !== model.viewCode ? (
            <CompetitionConsoleAppearance as="p" part="p3">
              <CompetitionConsoleAppearance
                as={Link}
                part="link1"
                href={`/c/${model.viewCode}`}
              >
                공개 현황 링크 보기
              </CompetitionConsoleAppearance>
            </CompetitionConsoleAppearance>
          ) : null}
          {model.parentEvent ? (
            <CompetitionConsoleAppearance as="p" part="p4">
              행사 소속 ·{" "}
              <CompetitionConsoleAppearance
                as={Link}
                part="link2"
                href={`/e/${model.parentEvent.viewCode}`}
              >
                {model.parentEvent.name} 현황 보기
              </CompetitionConsoleAppearance>
            </CompetitionConsoleAppearance>
          ) : (
            <CompetitionConsoleAppearance as="p" part="p5">
              독립 대회 · 행사와 내부 데이터를 공유하지 않습니다.
            </CompetitionConsoleAppearance>
          )}
        </CompetitionConsoleAppearance>

        <CompetitionConsoleAppearance as="section" part="section1">
          <CompetitionConsoleAppearance as="div" part="div4">
            <CompetitionConsoleAppearance as="section" part="section2">
              <CompetitionConsoleAppearance as="div" part="div5">
                <div>
                  <CompetitionConsoleAppearance as="p" part="p6">
                    structure editor
                  </CompetitionConsoleAppearance>
                  <CompetitionConsoleAppearance as="h2" part="h21">
                    DSL 초안
                  </CompetitionConsoleAppearance>
                </div>
                <CompetitionConsoleAppearance as="span" part="span2">
                  64 KiB max
                </CompetitionConsoleAppearance>
              </CompetitionConsoleAppearance>
              <CompetitionConsoleAppearance as="div" part="div6">
                <CompetitionConsoleAppearance as={Label} part="label1">
                  반복 구조 템플릿
                  <CompetitionConsoleAppearance
                    as="select"
                    part="select"
                    aria-label="반복 구조 템플릿"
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
                  </CompetitionConsoleAppearance>
                </CompetitionConsoleAppearance>
                <Button
                  disabled={locked}
                  onClick={checkDsl}
                  type="button"
                  variant="outline"
                >
                  구조 검사
                </Button>
              </CompetitionConsoleAppearance>
              <CompetitionConsoleAppearance
                as="textarea"
                part="textarea1"
                aria-label="대회 DSL JSON"
                disabled={locked}
                onChange={(event) => setDsl(event.target.value)}
                spellCheck={false}
                value={dsl}
              />
              <CompetitionConsoleAppearance as="p" part="p7" aria-live="polite">
                {clientCheck.message ||
                  draftState.message ||
                  applyState.message}
              </CompetitionConsoleAppearance>
              <IssueList
                issues={
                  clientCheck.issues ?? draftState.issues ?? applyState.issues
                }
              />
              {dslConflict ? (
                <StaleRevisionRecovery
                  onRefresh={() => window.location.reload()}
                />
              ) : null}
              {model.access === "edit" && !locked ? (
                <CompetitionConsoleAppearance as="div" part="div7">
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
                </CompetitionConsoleAppearance>
              ) : null}
            </CompetitionConsoleAppearance>

            {model.access === "edit" && !locked ? (
              <CompetitionConsoleAppearance as="section" part="section3">
                <div>
                  <CompetitionConsoleAppearance as="p" part="p8">
                    entries
                  </CompetitionConsoleAppearance>
                  <CompetitionConsoleAppearance as="h2" part="h22">
                    참가자 등록
                  </CompetitionConsoleAppearance>
                </div>
                <CompetitionConsoleAppearance as={Label} part="label2">
                  한 줄에 한 명 · 2-40자
                  <CompetitionConsoleAppearance
                    as="textarea"
                    part="textarea2"
                    aria-label="대회 참가자 이름 목록"
                    onChange={(event) => setEntries(event.target.value)}
                    value={entries}
                  />
                </CompetitionConsoleAppearance>
                <CompetitionConsoleAppearance as="div" part="div8">
                  <CompetitionConsoleAppearance as="div" part="div9">
                    <CompetitionConsoleAppearance
                      as="p"
                      part="p9"
                      aria-live="polite"
                    >
                      {entryState.message}
                    </CompetitionConsoleAppearance>
                    {entryConflict ? (
                      <StaleRevisionRecovery
                        layout="spaced"
                        onRefresh={() => window.location.reload()}
                      />
                    ) : null}
                  </CompetitionConsoleAppearance>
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
                </CompetitionConsoleAppearance>
              </CompetitionConsoleAppearance>
            ) : null}
          </CompetitionConsoleAppearance>

          <CompetitionConsoleAppearance as="aside" part="aside">
            <CompetitionConsoleAppearance as="section" part="section4">
              <div>
                <CompetitionConsoleAppearance as="p" part="p10">
                  prompt bridge
                </CompetitionConsoleAppearance>
                <CompetitionConsoleAppearance as="h2" part="h23">
                  내 LLM으로 구조 만들기
                </CompetitionConsoleAppearance>
              </div>
              <CompetitionConsoleAppearance as="p" part="p11">
                외부 LLM에 붙여 넣을 프롬프트만 생성합니다. TTScore는 LLM
                endpoint나 API key를 사용하지 않습니다.
              </CompetitionConsoleAppearance>
              <CompetitionConsoleAppearance as={Label} part="label3">
                원하는 구조 설명
                <CompetitionConsoleAppearance
                  as="textarea"
                  part="textarea3"
                  aria-label="원하는 구조 설명"
                  maxLength={4000}
                  onChange={(event) => setRequest(event.target.value)}
                  placeholder="예: 16조, 조별 3명 round-robin, 각 조 1·2등 진출"
                  value={request}
                />
              </CompetitionConsoleAppearance>
              <Button onClick={copyPrompt} type="button" variant="outline">
                {copied ? "프롬프트를 복사했습니다" : "프롬프트 복사"}
              </Button>
              <details>
                <CompetitionConsoleAppearance as="summary" part="summary">
                  프롬프트 미리 보기
                </CompetitionConsoleAppearance>
                <CompetitionConsoleAppearance
                  as="textarea"
                  part="textarea4"
                  aria-label="LLM 프롬프트 미리 보기"
                  readOnly
                  value={prompt}
                />
              </details>
            </CompetitionConsoleAppearance>

            {model.access === "edit" &&
            (model.status === "compiled" || applied) &&
            model.nodes.length === 0 ? (
              <CompetitionConsoleAppearance as="section" part="section5">
                <CompetitionConsoleAppearance as="h2" part="h24">
                  경기방 생성
                </CompetitionConsoleAppearance>
                <CompetitionConsoleAppearance as="p" part="p12">
                  적용된 DSL과 참가자 목록으로 준비된 node의 경기방을 만듭니다.
                  생성 뒤에는 구조와 소유 관계가 잠깁니다.
                </CompetitionConsoleAppearance>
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
                <CompetitionConsoleAppearance
                  as="p"
                  part="p13"
                  aria-live="polite"
                >
                  {startState.message}
                </CompetitionConsoleAppearance>
                {startConflict ? (
                  <StaleRevisionRecovery
                    onRefresh={() => window.location.reload()}
                  />
                ) : null}
              </CompetitionConsoleAppearance>
            ) : null}
          </CompetitionConsoleAppearance>
        </CompetitionConsoleAppearance>

        <CompetitionTree model={model} />
      </CompetitionConsoleAppearance>
    </EventCompetitionRealtimeRefresh>
  );
}

function CompetitionTree({ model }: { model: CompetitionPageModel }) {
  return (
    <CompetitionConsoleAppearance as="section" part="section6">
      <CompetitionConsoleAppearance as="div" part="div10">
        <div>
          <CompetitionConsoleAppearance as="p" part="p14">
            runtime tree
          </CompetitionConsoleAppearance>
          <CompetitionConsoleAppearance as="h2" part="h25">
            대회 안의 경기방
          </CompetitionConsoleAppearance>
        </div>
        <CompetitionConsoleAppearance as="span" part="span3">
          parent → child
        </CompetitionConsoleAppearance>
      </CompetitionConsoleAppearance>
      {model.nodes.length > 0 ? (
        <CompetitionConsoleAppearance as="ol" part="ol">
          {model.nodes
            .slice()
            .sort(
              (a, b) => a.depth - b.depth || a.nodeKey.localeCompare(b.nodeKey),
            )
            .map((node) => (
              <CompetitionTreeNode depth={node.depth} key={node.nodeKey}>
                <CompetitionConsoleAppearance as="div" part="div11">
                  <CompetitionConsoleAppearance as="div" part="div12">
                    <CompetitionConsoleAppearance as="span" part="span4" />
                    <CompetitionConsoleAppearance as="div" part="div13">
                      <CompetitionConsoleAppearance as="strong" part="strong">
                        {node.nodeKey}
                      </CompetitionConsoleAppearance>
                      <CompetitionConsoleAppearance as="span" part="span5">
                        {node.kind === "round_robin"
                          ? "round-robin"
                          : "knockout"}{" "}
                        · {node.slots} slots · {nodeStatusLabel(node.status)}
                      </CompetitionConsoleAppearance>
                    </CompetitionConsoleAppearance>
                  </CompetitionConsoleAppearance>
                  {node.roomCode ? (
                    <Button asChild size="sm" variant="outline">
                      <Link href={`/r/${node.roomCode}`}>경기방 보기</Link>
                    </Button>
                  ) : null}
                </CompetitionConsoleAppearance>
              </CompetitionTreeNode>
            ))}
        </CompetitionConsoleAppearance>
      ) : (
        <CompetitionConsoleAppearance as="p" part="p15">
          DSL을 적용하고 경기방을 생성하면 실행 tree가 이곳에 나타납니다.
        </CompetitionConsoleAppearance>
      )}
    </CompetitionConsoleAppearance>
  );
}

function IssueList({ issues }: { issues?: CompetitionFormState["issues"] }) {
  if (!issues?.length) return null;
  return (
    <CompetitionConsoleAppearance as="ul" part="ul">
      {issues.map((issue, index) => (
        <li key={`${issue.code}-${index}`}>
          {issue.path.join(".") || "root"}: {issue.message}
        </li>
      ))}
    </CompetitionConsoleAppearance>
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
