# 구현계획서 — Task #164

수행계획서: [`task_164.md`](task_164.md)
GitHub Issue: [#164](https://github.com/kdm1jkm/ttscore/issues/164)

## 단계 개요

| Stage | 제목 | 주요 산출 | 검증 |
|---|---|---|---|
| 1 | stale revision action 계약 구현 | `src/app/actions/event-form.ts`, `src/app/actions/competition-form.ts`, `src/app/actions/events.ts`, `src/app/actions/competitions.ts`, action/service targeted tests | stale revision targeted tests, `git diff --check` |
| 2 | refresh/retry UI 경계 구현 | `src/app/event-console.tsx`, `src/app/competition-console.tsx`, UI targeted tests | UI targeted tests, 필요 시 `pnpm dev -p 10164` browser/form smoke, `git diff --check` |
| 3 | 통합 검증과 최종 보고 | `mydocs/working/task_164_stage3.md`, `mydocs/report/task_164_report.md`, 필요한 테스트 보강 | targeted tests, `pnpm lint`, browser/form smoke 또는 동등 smoke, `git diff --check`, `git status --short` |

## 문서 위치 확인

수행계획서의 문서 위치 판단과 동일하게 공식 제품 문서 변경은 수행하지 않는다. task 고유 계획, 단계 결과, 최종 결과만 `mydocs/` 산출물로 기록한다.

| 파일 | 수행계획서상 선택 위치 | Stage 산출물 경로 | 일치 여부 | 비고 |
|---|---|---|---|---|
| `mydocs/plans/task_164_impl.md` | `mydocs/plans/` | `mydocs/plans/task_164_impl.md` | OK | 승인된 수행계획의 단계별 구현·검증 계획이다. |
| `mydocs/working/task_164_stage{N}.md` | `mydocs/working/` | `mydocs/working/task_164_stage{N}.md` | OK | 단계별 구현·검증 결과 기록 위치다. |
| `mydocs/report/task_164_report.md` | `mydocs/report/` | `mydocs/report/task_164_report.md` | OK | 최종 수용 기준 검증과 PR 근거를 남긴다. |
| 공식 제품 문서 | 해당 없음 | 해당 없음 | OK | 이번 변경은 화면 자체의 오류 복구 UX이며 별도 사용자 문서 변경이 필요하지 않다. |

## Stage 1 — stale revision action 계약 구현

### 산출물

신규:

- `mydocs/working/task_164_stage1.md`

수정 가능:

- `src/app/actions/event-form.ts`
- `src/app/actions/competition-form.ts`
- `src/app/actions/events.ts`
- `src/app/actions/competitions.ts`
- `tests/event-competition-form.test.ts` 또는 stale action behavior를 검증하는 기존 테스트 파일

### 변경 내용

- Event/Competition form state에 stale revision conflict를 표현하는 명시 상태를 추가한다.
- `EventRevisionConflictError`, `CompetitionRevisionConflictError`를 generic catch와 분리한다.
- 적용 대상은 Event name/order, Competition DSL draft/apply, entries, start로 고정한다.
- DSL validation issue와 stale revision conflict는 서로 다른 state로 반환되게 한다.
- rate limit, invalid link/input, runtime failure message는 기존 의미를 보존한다.

### 검증

```bash
node --env-file-if-exists=.env --test tests/event-competition-form.test.ts
git diff --check
```

### 커밋

```text
Task #164 Stage 1: stale revision action 계약 구현
```

## Stage 2 — refresh/retry UI 경계 구현

### 산출물

신규:

- `mydocs/working/task_164_stage2.md`

수정 가능:

- `src/app/event-console.tsx`
- `src/app/competition-console.tsx`
- `tests/event-competition-ui.test.ts` 또는 UI 경계를 검증하는 기존 테스트 파일

### 변경 내용

- EventConsole과 CompetitionConsole에 stale conflict 전용 안내 영역을 추가한다.
- conflict state일 때 사용자가 최신 snapshot을 읽을 수 있는 refresh 버튼을 제공한다.
- 자동 재제출은 하지 않고, refresh 뒤 사용자가 현재 입력을 확인해 다시 제출하게 안내한다.
- 일반 validation/runtime 오류에는 refresh/retry 경계가 나타나지 않게 한다.
- Next.js router refresh 또는 form/UI API를 수정하기 전에 `node_modules/next/dist/docs/` 관련 문서를 확인하고 단계 보고서에 기록한다.

### 검증

```bash
node --env-file-if-exists=.env --test tests/event-competition-ui.test.ts
git diff --check
```

필요 시 포트 `10164`로 smoke를 수행한다.

```bash
pnpm dev -p 10164
```

### 커밋

```text
Task #164 Stage 2: refresh retry UI 경계 구현
```

## Stage 3 — 통합 검증과 최종 보고

### 산출물

신규:

- `mydocs/working/task_164_stage3.md`
- `mydocs/report/task_164_report.md`

수정 가능:

- Stage 1~2에서 변경된 action, UI, test 파일의 후속 정리

### 변경 내용

- Issue #164 수용 기준별 OK/MISS를 확인한다.
- Event name/order, Competition DSL draft/apply, entries, start 적용 범위를 최종 보고서에 명시한다.
- browser/form smoke 또는 동등 smoke로 stale conflict message와 refresh 경계를 확인한다.
- 공식 문서 변경이 없는 문서 위치 판단을 최종 보고서에서 재검증한다.

### 검증

```bash
node --env-file-if-exists=.env --test tests/event-competition-form.test.ts tests/event-competition-ui.test.ts
pnpm lint
# browser/form smoke 또는 동등 smoke 결과 기록
git diff --check
git status --short
```

### 커밋

```text
Task #164 Stage 3 + 최종 보고서: stale revision recovery 검증 정리
```

## 검증

- 각 Stage 검증 명령은 단계 보고서 작성 전에 실행한다.
- 실패한 검증은 단계 완료로 처리하지 않는다.
- 계획 변경이 필요하면 구현계획서를 먼저 갱신하고 작업지시자 승인을 받는다.
- 문서 위치가 수행계획서 판단과 달라지면 구현 전에 수행계획서 또는 구현계획서를 갱신하고 작업지시자 승인을 받는다.

## 커밋

- 단계 커밋은 단계 산출물과 `mydocs/working/task_164_stage{N}.md`를 함께 묶는다.
- 최종 단계는 `mydocs/report/task_164_report.md`를 함께 묶어 커밋한다.
- 커밋 메시지는 계획서에 적은 표준 형식을 따른다.

## 단계 의존성

- Stage 2는 Stage 1의 action state 계약 확정 후 진행한다.
- Stage 3은 Stage 1~2의 코드와 테스트가 통과한 뒤 진행한다.

## 위험과 대응

- **Next.js 문서 부재**: `node_modules`가 설치되지 않아 문서를 바로 확인할 수 없으면 dependency install 후 `node_modules/next/dist/docs/`를 확인한다. 문서가 패키지에 없으면 확인 불가 사실을 단계 보고서에 남기고 기존 저장소 패턴을 우선한다.
- **client/server import 경계**: error class 판정은 server action 파일 내부에 머물게 하며 client component가 server-only module을 import하지 않게 한다.
- **입력 보존 착각**: refresh 버튼은 최신 snapshot reload 경계만 제공하고 자동 retry나 입력 자동 보존을 보장하지 않는 문구로 안내한다.
- **테스트 품질**: stale conflict는 source text matching보다 behavior 중심 테스트로 방어한다. 기존 테스트 구조상 source text 확인이 필요한 경우 범위를 최소화한다.

## 승인 요청 사항

작업지시자가 “최종보고서까지 작성”을 명시했으므로 이 구현계획의 Stage 1~3을 순차 진행하고, 최종 보고서 작성 후 PR 게시 전 상태에서 결과를 보고한다.
