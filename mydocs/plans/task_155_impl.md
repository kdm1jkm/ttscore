# 구현계획서 — Event·Competition LLM paste E2E와 Realtime 회귀 검증 보강

수행계획서: [`task_155.md`](task_155.md)
GitHub Issue: [#155](https://github.com/kdm1jkm/ttscore/issues/155)

## 단계 개요

| Stage | 제목 | 주요 산출 | 검증 |
|---|---|---|---|
| 1 | 기준 fixture와 현재 경계 확정 | `tests/fixtures/competition-llm-paste-flow.ts`, 관련 targeted test 보강, `mydocs/working/task_155_stage1.md` | DSL/UI/application/realtime 기존 경계 테스트 |
| 2 | LLM paste → 저장 → 실행 검증 보강 | `tests/competition-dsl-ui.test.ts`, `tests/competition-application-service.test.ts`, 필요 시 action/source targeted fix, `mydocs/working/task_155_stage2.md` | paste fixture 기반 parser/validation/save/apply/start 테스트와 browser smoke |
| 3 | Event/Competition Realtime·revision recovery 확인 | `tests/event-competition-realtime.test.ts`, `tests/event-competition-form.test.ts`, 필요 시 Event/Competition realtime/source targeted fix, `mydocs/working/task_155_stage3.md` | delivery OK/MISS와 revision recovery OK/MISS 분리 테스트·두 브라우저 smoke |
| 4 | 통합 검증과 최종 경계 정리 | 변경된 targeted tests, smoke 로그, `mydocs/working/task_155_stage4.md` | 관련 전체 targeted test, browser smoke 결과, `git diff --check`, `git status --short` |

## 문서 위치 확인

수행계획서의 문서 위치 판단과 일치한다. 이번 구현계획서는 공식 제품 문서 신설을 계획하지 않는다. `docs/competition-dsl.md`는 실제 동작과 공식 계약의 불일치가 확인되는 경우에만 최소 수정 후보로 재판단하며, 그 경우 Stage 보고서에 근거를 남긴다.

| 파일 | 수행계획서상 선택 위치 | Stage 산출물 경로 | 일치 여부 | 비고 |
|---|---|---|---|---|
| `mydocs/plans/task_155_impl.md` | `mydocs/plans/` | `mydocs/plans/task_155_impl.md` | OK | 구현계획서 |
| `mydocs/working/task_155_stage{N}.md` | `mydocs/working/` | `mydocs/working/task_155_stage{N}.md` | OK | 단계별 완료보고서 |
| `mydocs/report/task_155_report.md` | `mydocs/report/` | `mydocs/report/task_155_report.md` | OK | 모든 Stage 승인 후 최종보고서 |
| `docs/competition-dsl.md` | 기본 변경 없음 | 변경 없음 | OK | 문서-동작 불일치 발견 시 별도 판단 |

## Stage 1 — 기준 fixture와 현재 경계 확정

### 산출물

신규:

- `tests/fixtures/competition-llm-paste-flow.ts` 또는 동일 목적의 기존 테스트 내부 fixture
- `mydocs/working/task_155_stage1.md`

수정:

- `tests/competition-dsl-ui.test.ts`
- `tests/competition-application-service.test.ts`
- `tests/event-competition-realtime.test.ts`

### 변경 내용

- `docs/competition-dsl.md` v1 계약을 따르는 “외부 LLM 반환 JSON” fixture를 확정한다.
- fixture가 앱 내부에서 다시 parse/schema/semantic 검증을 통과해야 한다는 계약을 테스트 이름과 assertion에 드러낸다.
- 기존 Event/Competition Realtime 테스트가 source-text 검증에 머무르는 부분과 실제 delivery/revision 관찰이 가능한 부분을 분리한다.
- Stage 2·3에서 사용할 실패 경계 분류표(parser, validation, save, realtime delivery, revision recovery)를 Stage 보고서에 고정한다.

### 검증

```bash
node --env-file-if-exists=.env --test tests/competition-dsl-ui.test.ts tests/competition-application-service.test.ts tests/event-competition-realtime.test.ts
git diff --check
```

### 커밋

```text
Task #155 Stage 1: LLM paste fixture와 검증 경계 확정
```

## Stage 2 — LLM paste → 저장 → 실행 검증 보강

### 산출물

신규:

- `mydocs/working/task_155_stage2.md`

수정 후보:

- `tests/competition-dsl-ui.test.ts`
- `tests/competition-application-service.test.ts`
- `tests/event-competition-form.test.ts`
- `src/app/competition-console.tsx`
- `src/app/actions/competitions.ts`
- `src/server/competitions.ts`

### 변경 내용

- fixture JSON이 paste input으로 들어와 client 편의 검사와 server validation을 모두 통과하는지 검증한다.
- `초안 저장`, `실행 구조 적용`, `대회 시작` 또는 결과 확인 경로를 targeted application test로 고정한다.
- browser smoke가 가능한 경우 `pnpm dev -p 10155` 또는 `pnpm start -p 10155`로 동일 흐름을 UI에서 확인한다.
- 실패가 있으면 parser, schema/semantic validation, server action save/apply/start 중 어느 경계인지 Stage 보고서에 분리한다.
- 현재 이슈 범위 안의 작은 targeted 결함만 수정한다. DSL schema 대규모 변경이나 provider 통합은 하지 않는다.

### 검증

```bash
node --env-file-if-exists=.env --test tests/competition-dsl-ui.test.ts tests/competition-application-service.test.ts tests/event-competition-form.test.ts
# browser smoke 필요 시: pnpm dev -p 10155 또는 pnpm start -p 10155 후 paste→save→apply/start 경로 관찰
git diff --check
```

### 커밋

```text
Task #155 Stage 2: LLM paste 저장 실행 검증 보강
```

## Stage 3 — Event/Competition Realtime·revision recovery 확인

### 산출물

신규:

- `mydocs/working/task_155_stage3.md`

수정 후보:

- `tests/event-competition-realtime.test.ts`
- `tests/event-competition-form.test.ts`
- `src/app/event-console.tsx`
- `src/app/competition-console.tsx`
- `src/app/actions/events.ts`
- `src/app/actions/competitions.ts`
- `src/server/events.ts`
- `src/server/competitions.ts`

### 변경 내용

- Event-owned Competition 생성·수정과 Competition draft/apply/start에서 expectedRevision 경계가 관찰 가능하도록 테스트를 보강한다.
- Event/Competition 화면의 no-refresh delivery가 구현돼 있으면 두 브라우저 smoke로 OK를 확인한다.
- delivery 또는 recovery가 미구현이면 MISS로 기록하고, 단순 테스트 부재인지 client subscription 부재인지 server publish 부재인지 stale revision 처리 부재인지 분리한다.
- 작은 targeted fix로 OK 전환 가능한 결함은 테스트와 함께 수정한다. 별도 설계가 필요한 client realtime 구조 변경은 MISS와 후속 후보로 남긴다.

### 검증

```bash
node --env-file-if-exists=.env --test tests/event-competition-realtime.test.ts tests/event-competition-form.test.ts
# browser smoke 필요 시: pnpm dev -p 10155 또는 pnpm start -p 10155 후 두 브라우저 no-refresh delivery/revision recovery 관찰
git diff --check
```

### 커밋

```text
Task #155 Stage 3: Event Competition realtime recovery 경계 확인
```

## Stage 4 — 통합 검증과 최종 경계 정리

### 산출물

신규:

- `mydocs/working/task_155_stage4.md`

수정:

- Stage 1~3에서 변경된 targeted test/source 파일

### 변경 내용

- Stage 1~3의 test와 smoke 결과를 Issue #155 수용 기준에 맞춰 재실행·정리한다.
- LLM paste → 검증 → 저장 → 실행 또는 결과 확인 흐름의 최종 재현 방법을 확정한다.
- Event/Competition Realtime delivery와 revision recovery를 OK/MISS로 분리한 최종 표를 작성한다.
- `corepack pnpm run test` 또는 `corepack pnpm run verify`가 Task #157의 pnpm workspace 이슈로 실행 전 실패하면, 실패를 별도 한계로 기록하고 direct `node --test` targeted 검증으로 이번 task 변경 계약을 방어한다.

### 검증

```bash
node --env-file-if-exists=.env --test tests/competition-dsl-ui.test.ts tests/competition-application-service.test.ts tests/event-competition-realtime.test.ts tests/event-competition-form.test.ts
# 가능 시: corepack pnpm run test
# browser smoke 필요 시: pnpm dev -p 10155 또는 pnpm start -p 10155 후 최종 경로 관찰
git diff --check
git status --short
```

### 커밋

```text
Task #155 Stage 4: 통합 검증과 경계 정리
```

## 검증

- 각 Stage 검증 명령은 단계 보고서 작성 전에 실행한다.
- 실패한 검증은 단계 완료로 처리하지 않는다. 단, 승인된 수행계획의 OK/MISS 분리 대상은 MISS 원인 경계와 재현 조건을 Stage 보고서에 남긴다.
- Next.js 검증 서버는 Issue 번호 기준 포트 `10155`만 사용한다. 포트 점유 시 임의 대체하지 않는다.
- 로컬 개발 서버를 시작한 경우 Stage 보고서에 종료 결과를 남기고 실행 상태로 남기지 않는다.
- 문서 위치가 수행계획서 판단과 달라지면 구현 전에 수행계획서 또는 구현계획서를 갱신하고 작업지시자 승인을 받는다.

## 커밋

- 단계 커밋은 단계 산출물과 `mydocs/working/task_155_stage{N}.md`를 함께 묶는다.
- 커밋 메시지는 `Task #155 Stage {N}: {핵심 내용 요약}` 형식을 따른다.
- 모든 Stage 완료 후 최종 결과보고서는 `task-final-report` 절차에 따라 별도 승인 경계에서 작성·커밋한다.

## 단계 의존성

- Stage 2는 Stage 1의 fixture와 실패 경계 분류가 확정된 뒤 진행한다.
- Stage 3은 Stage 1의 revision/realtime 관찰 기준을 사용하며, Stage 2의 paste/save/apply 경로와 독립된 Realtime 경계를 다룬다.
- Stage 4는 Stage 1~3 검증과 단계 보고 승인 후 진행한다.
- 최종 결과보고서와 PR 게시는 Stage 4 승인 후 진행한다.

## 위험과 대응

- **브라우저 smoke 환경 제약**: `.env.local`, Supabase, 브라우저 세션 문제로 UI smoke가 막히면 direct server/domain smoke를 실행하고 막힌 조건을 검증 한계로 기록한다.
- **Realtime 미구현 경계**: 미구현을 테스트 통과로 포장하지 않는다. delivery, subscription, publish, stale revision recovery 중 어느 부분이 없는지 분리한다.
- **pnpm workspace 이슈와 검증 충돌**: `corepack pnpm run test/verify`가 실행 전 실패하면 Issue #157 범위로 분리하고, 이번 task 변경 계약은 direct `node --test`와 browser smoke로 방어한다.
- **공식 문서 불일치**: `docs/competition-dsl.md`와 구현이 어긋나면 Stage 보고서에 근거를 남기고 최소 문서 수정 또는 별도 task 후보로 재판단한다.

## 승인 요청 사항

- Stage 1~4 분할, 산출물, 검증 명령, 커밋 메시지를 승인해 주세요.
- 승인되면 Stage 1 구현과 검증을 시작하고, 완료 시 `task-stage-report` 절차로 Stage 1 보고서와 커밋을 작성한 뒤 다음 단계 승인 요청을 드립니다.
