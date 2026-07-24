# Task #162 수행계획서

GitHub Issue: [#162](https://github.com/kdm1jkm/ttscore/issues/162)

## 목적

Event own mutation이 성공한 뒤 클라이언트가 사용할 `revision`을 action state로 반환해야 하는지 판단하고, 필요하면 `EventConsole`의 hidden `expectedRevision` 값을 CompetitionConsole과 같은 방식으로 갱신한다.

구현하는 경우 Event 이름 저장과 Event 내 대회 순서 변경 같은 연속 Event mutation에서 stale `expectedRevision` 충돌이 발생하지 않도록 한다. 구현하지 않는 경우 Competition과 분리하는 이유와 recovery 경계를 명시한다.

## 배경

Task #155 이후 Competition own mutation은 `saveCompetitionDslAction`, `applyCompetitionDslAction`, `saveCompetitionEntriesAction`이 성공 record의 `revision`을 `CompetitionFormState`에 반환하고, `CompetitionConsole`이 `useEffect`로 local `revision` state를 갱신한다.

현재 Event 쪽은 `src/app/actions/events.ts`의 `updateEventNameAction`과 `reorderEventCompetitionAction`이 성공 message만 반환한다. `src/app/event-console.tsx`는 `snapshot.revision`을 hidden `expectedRevision` 값으로 직접 사용하고 local revision update 정책이 없다. 이 상태에서는 동일 화면에서 Event own mutation을 연속 제출할 때 서버가 이미 증가시킨 revision과 hidden input이 어긋날 수 있다.

Issue #162는 `mydocs/report/task_155_report.md`를 참고로 지정했지만, 시작 시점의 저장소에는 해당 파일이 존재하지 않았다. 수행 중에는 Issue #155와 현재 코드의 Competition local revision pattern을 근거로 비교한다.

## 범위

### 포함

- Event name/order mutation 성공 시 `revision` 반환 필요성 설계 판단
- `EventConsole` hidden `expectedRevision` local update 정책 구현 또는 명시적 미구현 결정
- CompetitionConsole의 existing local revision pattern과 Event 정책 일관성 확인
- Event/Competition revision policy targeted tests 보강

### 제외

- Realtime subscription 구현
- stale conflict recovery UI 전체 구현
- Event/Competition 데이터 모델 변경
- 제품/사용자/기여자/외부 통합/API/아키텍처/로드맵 공식 문서 변경

## 설계 방향

- 기본 방향은 CompetitionConsole의 boring pattern을 EventConsole에도 적용한다. 즉 action 성공 결과에 `revision`을 포함하고, console 컴포넌트는 `useState(snapshot.revision)`로 hidden input 값을 관리하며 성공 state의 `revision`으로 갱신한다.
- Event action의 반환 타입은 `ResourceFormState`를 확장해 `revision?: number`를 허용하는 방식으로 검토한다. CompetitionFormState의 `revision?: number`와 동일한 의미를 유지한다.
- `updateEventNameAction`은 `updateEventName` 반환 record의 `revision`을 그대로 action state에 담는다.
- `reorderEventCompetitionAction`은 현재 UI에 직접 연결된 form이 확인되지 않았지만 Event own mutation이므로 같은 반환 정책 대상으로 검토한다.
- 실패·rate-limit·validation 경로는 revision을 갱신하지 않는다. 서버가 실제로 mutation을 커밋한 성공 path만 local revision을 갱신한다.
- Next.js/React server action 관련 코드 수정 전에는 설치된 `node_modules/next/dist/docs/`의 관련 문서를 확인한다.

## 문서 위치 판단

| 파일 | 분류 | 대상 독자 | 선택 위치 | 대안 위치 | 선택 이유 |
|---|---|---|---|---|---|
| `mydocs/plans/task_162.md` | 작업 산출물 | 내부 작업자/에이전트 | `mydocs/plans/` | 해당 없음 | 수행계획서는 Hyper-Waterfall 작업 산출물이므로 plans 폴더가 표준 위치다. |
| `mydocs/plans/task_162_impl.md` | 작업 산출물 | 내부 작업자/에이전트 | `mydocs/plans/` | 해당 없음 | 승인 후 작성할 구현계획서는 plans 폴더가 표준 위치다. |
| `mydocs/working/task_162_stage{N}.md` | 작업 산출물 | 내부 작업자/에이전트 | `mydocs/working/` | 해당 없음 | 단계 완료보고서는 working 폴더가 표준 위치다. |
| `mydocs/report/task_162_report.md` | 작업 산출물 | 내부 작업자/에이전트 | `mydocs/report/` | 해당 없음 | 최종 결과보고서는 report 폴더가 표준 위치다. |
| 제품/사용자/기여자/외부 통합/API/아키텍처/로드맵 문서 | 해당 없음 | 해당 없음 | 해당 없음 | 해당 없음 | 이번 task는 UI/action revision 정책과 targeted tests가 범위이며 공식 문서 변경은 제외한다. |

## 예상 변경 파일

신규:

- `mydocs/plans/task_162.md`
- 승인 후 `mydocs/plans/task_162_impl.md`
- 단계 진행 후 `mydocs/working/task_162_stage{N}.md`
- 최종 단계 후 `mydocs/report/task_162_report.md`

수정 후보:

- `src/app/actions/event-form.ts`
- `src/app/actions/events.ts`
- `src/app/event-console.tsx`
- `tests/event-competition-form.test.ts`
- `tests/event-competition-ui.test.ts`
- 필요 시 Event/Competition action 또는 UI targeted test 파일

## 잠정 단계

- **Stage 1 — 정책 확정과 구현계획 작성**
  - Event/Competition revision 반환·local update 패턴을 비교하고 구현 또는 미구현 결정을 `task_162_impl.md`에 고정한다.
  - 검증 관점: 관련 코드와 테스트 현황을 읽고, 변경 대상·단계·커밋 메시지가 수용 기준과 일치하는지 확인한다.
- **Stage 2 — Event revision 반환과 local 갱신 구현**
  - 필요한 경우 Event action state에 `revision`을 추가하고 `EventConsole` hidden `expectedRevision`을 local state로 전환한다.
  - 검증 관점: Event own mutation 성공 path만 revision을 갱신하고 실패 path는 기존 사용자 메시지와 충돌 정책을 유지하는지 확인한다.
- **Stage 3 — Targeted regression 보강**
  - Event/Competition revision policy targeted tests를 추가·수정한다.
  - 검증 관점: Event action/form targeted tests와 Competition local revision pattern 회귀 테스트가 실패해야 할 버그를 방어하는지 확인한다.
- **Stage 4 — Smoke와 최종 정리**
  - 필요한 경우 browser/form smoke로 연속 Event 저장 경로를 확인하고 최종 보고서를 작성한다.
  - 검증 관점: `git diff --check`, `git status --short`, targeted tests, 필요한 smoke 결과가 기록된다.

## 검증 계획

### 단계별 검증

- Stage 1
  - `git status --short`
  - 관련 파일 수동 검토: `src/app/actions/events.ts`, `src/app/event-console.tsx`, `src/app/competition-console.tsx`, 관련 tests
- Stage 2
  - Event action/form targeted test 또는 이에 준하는 focused command
  - 필요 시 `pnpm lint`의 변경 파일 관련 진단 확인
- Stage 3
  - `node --env-file-if-exists=.env --test tests/event-competition-form.test.ts tests/event-competition-ui.test.ts`
  - 추가 test 파일을 만들면 해당 파일 포함
- Stage 4
  - 필요 시 `pnpm dev -p 10162` 또는 `pnpm start -p 10162`로 browser/form smoke
  - `git diff --check`
  - `git status --short`

### 통합 검증

- Event mutation 성공 시 revision 정책이 Competition과 비교 가능한 형태로 구현 또는 미구현 결정되어 보고된다.
- 구현 시 Event own mutation 연속 저장에서 stale `expectedRevision`이 발생하지 않는다.
- Event action/form targeted tests가 통과한다.
- `git status --short`가 PR 준비 전 빈 출력이다.
- `git diff --check`가 경고 없이 통과한다.

## 리스크

- **React server action state 계약 변경**: Event `ResourceFormState` 확장이 여러 action에 영향을 줄 수 있다. 기존 CompetitionFormState와 같은 optional field로 제한하고 실패 path에는 revision을 넣지 않는다.
- **숨은 reorder UI 부재**: `reorderEventCompetitionAction`은 action은 존재하지만 현재 `EventConsole`에서 form 연결이 보이지 않는다. 구현계획 단계에서 실제 callsite를 LSP/검색으로 확인하고, action policy는 동일하게 맞추되 UI smoke 범위는 연결된 form에 한정한다.
- **Task #155 보고서 부재**: Issue가 지정한 보고서 파일이 현재 저장소에 없다. Issue #155 본문과 현재 Competition 코드 패턴을 근거로 삼고, 부재 사실을 단계/최종 보고서에 남긴다.
- **Next.js 버전 차이**: 저장소는 Next.js 16.2.10이다. server action 관련 수정 전 설치 문서를 확인해 현재 버전 계약을 따른다.

## 승인 요청 사항

- Event own mutation 성공 path에 `revision`을 반환하고 `EventConsole`이 local `revision` state로 hidden `expectedRevision`을 갱신하는 기본 설계 방향 승인
- Realtime subscription, stale conflict recovery UI 전체 구현, 데이터 모델 변경을 제외하는 범위 승인
- Task 검증 포트 `10162` 사용 승인

승인되면 `task_162_impl.md`에서 단계별 산출물, 검증 명령, 커밋 메시지를 구체화한다.
