# 수행계획서 — Event·Competition stale revision conflict 메시지와 refresh/retry recovery UI 구현

GitHub Issue: [#164](https://github.com/kdm1jkm/ttscore/issues/164)

## 목적

Event/Competition 편집 Server Action에서 stale revision conflict를 일반 입력 오류, 링크 오류, runtime 오류와 분리해 사용자에게 명확히 알린다. 사용자가 현재 페이지의 오래된 snapshot을 새로 읽은 뒤 같은 편집을 다시 시도할 수 있는 refresh/retry 경계를 제공한다.

이번 task의 적용 범위는 revision을 쓰기 전제조건으로 받는 Event name/order, Competition DSL draft/apply, entries, start 경로로 둔다. revision이 없는 생성 경로는 stale conflict 대상이 아니므로 제외한다.

## 배경

Task #155 계열에서 Event/Competition revision recovery가 잠복 위험으로 분리됐고, Issue #164는 Task #155 Stage 3의 MISS 항목을 후속 수정 범위로 삼는다. 현재 checkout에서는 이슈 본문이 언급한 `mydocs/working/task_155_stage3.md` 파일을 확인하지 못했으므로, 시작 시점 근거는 GitHub Issue [#155](https://github.com/kdm1jkm/ttscore/issues/155), Issue [#164](https://github.com/kdm1jkm/ttscore/issues/164), 현재 `src/app/actions/events.ts`, `src/app/actions/competitions.ts`, `src/app/event-console.tsx`, `src/app/competition-console.tsx`의 동작으로 고정한다.

현재 `updateEventNameAction`, `reorderEventCompetitionAction`, `saveCompetitionEntriesAction`, `startCompetitionAction`은 catch에서 revision conflict를 generic failure 메시지로 합친다. Competition DSL save/apply는 `toIssueState`로 DSL validation error만 분리하고, revision conflict는 generic Competition failure로 합친다. UI는 hidden `expectedRevision`을 제출하지만 stale conflict가 발생했을 때 최신 snapshot refresh와 재시도 안내를 별도 상태로 표시하지 않는다.

## 범위

### 포함

- Event stale revision conflict 분리
  - `updateEventNameAction`
  - `reorderEventCompetitionAction`
- Competition stale revision conflict 분리
  - `saveCompetitionDslAction`
  - `applyCompetitionDslAction`
  - `saveCompetitionEntriesAction`
  - `startCompetitionAction`
- Server Action form state에 stale conflict임을 표현하는 최소 상태 추가
- Event/Competition 편집 화면에서 stale conflict 전용 메시지와 refresh/retry UI 경계 제공
- stale revision targeted tests 추가 또는 보강
- browser/form smoke 또는 동등 smoke로 refresh/retry 경계 확인

### 제외

- Event/Competition Realtime subscription 구현
- Room mutation conflict UX 변경
- Event/Competition 생성 action의 revision conflict 처리 추가
- 대규모 form UI 개편 또는 디자인 시스템 변경
- DSL schema, tournament runtime, Room 생성 알고리즘 변경
- production DB destructive 변경

## 설계 방향

- stale revision은 domain/store의 revision conflict error class로 판정한다. 문자열 matching이나 generic catch message 분기로 판정하지 않는다.
- form state에는 메시지와 함께 `conflict` 또는 동등한 명시 flag를 추가해 UI가 validation/runtime failure와 stale recovery를 구분하게 한다. 기존 성공 state의 `revision`, `status`, `started`, `issues` 의미는 유지한다.
- 사용자 메시지는 일반 입력 오류와 다르게 “다른 변경이 먼저 저장되어 현재 화면이 오래되었습니다. 최신 상태로 새로고침한 뒤 다시 시도해 주세요.”처럼 refresh/retry 행동을 직접 안내한다.
- refresh UI는 기존 form 구조 안에 작은 경계로 추가한다. client component에서 `router.refresh()` 또는 현재 페이지 reload를 명시 버튼으로 제공하고, 사용자의 임시 입력을 무리하게 자동 재제출하지 않는다. 자동 retry는 stale 상태에서 같은 mutation을 다시 제출해 또 충돌할 수 있으므로 수동 재시도 안내로 둔다.
- Event order action은 현재 화면에 reorder UI가 없더라도 Server Action 경계와 targeted test에는 포함한다. 이번 task에서 대규모 reorder UI를 새로 만들지는 않는다.
- Competition start 성공 뒤 existing reload 경로는 유지하되, stale conflict는 started success와 별도 state로 처리한다.
- Next.js 관련 API 또는 라우터 동작을 수정해야 하면 소스 변경 전 `node_modules/next/dist/docs/`의 해당 문서를 확인하고 deprecation 안내를 따른다.
- 이 task의 에이전트용 Next.js 검증 포트는 `10000 + 164 = 10164`로 고정한다. `pnpm dev -p 10164`와 `pnpm start -p 10164`를 사용할 때 같은 계산 포트를 기록한다.

## 문서 위치 판단

이번 task는 사용자 기능 코드와 작업 산출물을 변경한다. 제품/사용자/기여자/외부 통합/API/아키텍처/로드맵 공식 문서를 새로 만들거나 이동하지 않는다. stale revision recovery의 근거와 검증 결과는 Hyper-Waterfall 산출물인 `mydocs/plans/`, `mydocs/working/`, `mydocs/report/`에 둔다.

| 파일 | 분류 | 대상 독자 | 선택 위치 | 대안 위치 | 선택 이유 |
|---|---|---|---|---|---|
| `mydocs/plans/task_164.md` | 작업 산출물 | 내부 작업자 | `mydocs/plans/` | 해당 없음 | Hyper-Waterfall 수행계획서 위치 규칙과 일치한다. |
| `mydocs/plans/task_164_impl.md` | 작업 산출물 | 내부 작업자 | `mydocs/plans/` | 해당 없음 | 승인 후 단계별 구현·검증 계획을 고정하는 위치다. |
| `mydocs/working/task_164_stage{N}.md` | 작업 산출물 | 내부 작업자 | `mydocs/working/` | 해당 없음 | 단계별 변경·검증 결과 기록 위치다. |
| `mydocs/report/task_164_report.md` | 작업 산출물 | 내부 작업자 | `mydocs/report/` | 해당 없음 | 최종 수용 기준, smoke, 잔여 위험을 남기는 위치다. |
| 공식 제품 문서 | 공식 문서 | 사용자·기여자 | 해당 없음 | `docs/` 또는 `README.md` | 이번 변경은 화면 안의 오류 복구 UX이며 별도 사용자 문서 생성이 필요하지 않다. |

## 예상 변경 파일

신규:

- `mydocs/plans/task_164.md`
- `mydocs/plans/task_164_impl.md`
- `mydocs/working/task_164_stage{N}.md`
- `mydocs/report/task_164_report.md`

수정 가능:

- `src/app/actions/event-form.ts`
- `src/app/actions/competition-form.ts`
- `src/app/actions/events.ts`
- `src/app/actions/competitions.ts`
- `src/app/event-console.tsx`
- `src/app/competition-console.tsx`
- `tests/event-competition-form.test.ts`
- `tests/event-application-service.test.ts`
- `tests/event-competition-ui.test.ts`
- `tests/event-competition-realtime.test.ts`
- 필요 시 revision conflict behavior를 직접 방어하는 신규 또는 기존 targeted test 파일

## 잠정 단계

- **Stage 1 — stale revision 상태 계약 고정**
  - Event/Competition store/service의 revision conflict error 흐름을 확인하고 Server Action form state 계약을 정한다.
  - `Event name/order`, `Competition DSL draft/apply`, `entries`, `start`별 stale conflict 반환 메시지와 flag를 구현한다.
  - 검증 관점: stale conflict가 generic failure 또는 DSL validation issue와 다른 state로 반환된다.
- **Stage 2 — refresh/retry UI 경계 구현**
  - EventConsole과 CompetitionConsole에 stale conflict 전용 안내와 refresh 버튼 또는 동등 경계를 추가한다.
  - 사용자는 최신 snapshot을 읽은 뒤 수정값을 확인하고 다시 제출할 수 있어야 한다.
  - 검증 관점: stale conflict UI가 일반 validation/runtime 오류와 시각·텍스트·state 경계에서 분리된다.
- **Stage 3 — targeted regression tests**
  - Event name/order와 Competition DSL/entries/start stale revision conflict가 전용 state를 반환하는 tests를 추가·보강한다.
  - UI refresh/retry 경계가 conflict flag에만 나타나는 tests를 추가·보강한다.
  - 검증 관점: stale revision targeted tests가 실패 가능 버그를 방어한다.
- **Stage 4 — smoke와 보고 정리**
  - 포트 `10164`로 browser/form smoke 또는 동등 smoke를 수행해 conflict message와 refresh 경계를 확인한다.
  - 단계 보고서와 최종 보고서에 적용 범위, 제외 범위, 검증 결과를 정리한다.
  - 검증 관점: Issue #164 수용 기준 전체 충족, PR 준비 전 작업 트리 정리.

## 검증 계획

### 단계별 검증

- Stage 1
  - stale revision targeted action tests
  - `git diff --check`
- Stage 2
  - UI targeted tests
  - 필요 시 `pnpm dev -p 10164`에서 Event/Competition form smoke
  - `git diff --check`
- Stage 3
  - `pnpm test -- tests/event-competition-form.test.ts`
  - 변경 범위에 맞춘 Event/Competition service 또는 UI targeted test
  - `git diff --check`
- Stage 4
  - browser/form smoke 또는 동등 smoke
  - `git diff --check`
  - `git status --short`

### 통합 검증

- stale revision conflict가 일반 입력 오류와 다른 메시지로 표시된다.
- 사용자가 최신 상태를 읽고 재시도할 수 있는 refresh/retry 경계가 있다.
- 적용 범위가 Event name/order, Competition DSL draft/apply, entries, start로 명시된다.
- Event/Competition Realtime subscription, Room mutation conflict UX, 대규모 form UI 개편은 수행하지 않는다.
- PR 준비 전 `git status --short`가 비어 있고 `git diff --check`가 통과한다.

## 리스크

- **error class import 경계**: Server Action이 server-only store error class를 직접 import하면 client bundle 경계와 충돌할 수 있다. 필요한 경우 server action 파일 내부 import가 Next.js server boundary에 머무는지 확인하고, 공용 classifier는 server-only 경계에 둔다.
- **source-text test의 약한 방어력**: 기존 `tests/event-competition-form.test.ts`는 일부 source text matching을 사용한다. 이번 task의 stale conflict는 가능하면 action/service behavior test로 방어하고, text matching은 UI 경계 확인에만 최소 사용한다.
- **사용자 입력 보존 한계**: stale refresh 뒤 브라우저가 모든 임시 입력을 자동 보존한다고 보장하지 않는다. 자동 retry 대신 refresh 후 확인·재제출 안내를 선택해 잘못된 중복 mutation 위험을 줄인다.
- **Event order UI 부재**: reorder action은 존재하지만 현재 EventConsole에 순서 변경 UI가 없다. action-level conflict 처리는 포함하고, 새 reorder UI는 범위 밖으로 둔다.
- **Next.js 버전 차이**: router refresh 또는 form action 처리 변경이 필요하면 저장소의 `node_modules/next/dist/docs/` 문서를 먼저 확인한다.

## 승인 요청 사항

- stale revision 적용 범위를 Event name/order, Competition DSL draft/apply, entries, start로 두는 방향
- create action, Realtime subscription, Room mutation conflict UX, 대규모 form UI 개편을 제외하는 방향
- form state에 stale conflict flag를 추가하고 UI가 refresh/retry 경계를 표시하는 방향
- 자동 retry 대신 사용자가 최신 snapshot을 refresh한 뒤 확인하고 다시 제출하는 방향
- 공식 제품 문서 변경 없이 Hyper-Waterfall 산출물에만 계획·검증 결과를 기록하는 문서 위치 판단
- 에이전트용 Next.js 검증 포트를 `10164`로 사용하는 계획

수행계획 승인 후 `task_164_impl.md`에서 단계별 파일, 검증 명령, 커밋 메시지를 구체화한다.
