# 최종 보고서 — Task #164

GitHub Issue: [#164](https://github.com/kdm1jkm/ttscore/issues/164)

## 작업 요약

- 대상 이슈: #164
- 단계 수: 3
- 작업 목적: Event/Competition stale revision conflict를 일반 오류와 분리하고 refresh/retry recovery UI 경계를 제공한다.

## 변경 파일 목록과 영향 범위

| 경로 | 변경 요약 | 영향 범위 |
|---|---|---|
| `src/app/actions/revision-conflict-state.ts` | Event/Competition revision conflict error를 공통 stale conflict state로 변환하는 helper 추가 | Server Action error classification |
| `src/app/actions/event-form.ts` | `ResourceFormState`에 `conflict?: "stale-revision"` 추가 | Event form action return contract |
| `src/app/actions/competition-form.ts` | `CompetitionFormState`에 stale conflict flag 추가, `toIssueState`가 stale/DSL/generic failure를 분리 | Competition form action return contract |
| `src/app/actions/events.ts` | Event name/order action catch에서 stale revision conflict를 generic failure와 분리 | Event name/order mutation UX |
| `src/app/actions/competitions.ts` | Competition DSL draft/apply/entries/start action catch에서 stale revision conflict를 분리 | Competition mutation UX |
| `src/app/stale-revision-recovery.tsx` | stale conflict 전용 안내와 “최신 상태 새로고침” 버튼 추가 | Event/Competition 편집 화면 공통 UI |
| `src/app/event-console.tsx` | Event name stale conflict 상태에서 recovery UI 표시 | Event 편집 화면 |
| `src/app/competition-console.tsx` | Competition DSL, entries, start stale conflict 상태에서 recovery UI 표시 | Competition 편집 화면 |
| `tests/event-competition-form.test.ts` | stale revision classification targeted regression 추가 | Action state contract 회귀 방지 |
| `tests/event-competition-ui.test.ts` | stale conflict recovery boundary targeted regression 추가 | UI 조건부 표시 회귀 방지 |
| `mydocs/plans/task_164.md` | 수행계획서 작성 | Hyper-Waterfall 산출물 |
| `mydocs/plans/task_164_impl.md` | 구현계획서 작성 및 targeted command 정정 | Hyper-Waterfall 산출물 |
| `mydocs/working/task_164_stage1.md` | Stage 1 결과 기록 | Hyper-Waterfall 산출물 |
| `mydocs/working/task_164_stage2.md` | Stage 2 결과 기록 | Hyper-Waterfall 산출물 |
| `mydocs/working/task_164_stage3.md` | Stage 3 통합 검증 결과 기록 | Hyper-Waterfall 산출물 |
| `mydocs/report/task_164_report.md` | 최종 보고서 작성 | Hyper-Waterfall 산출물 |

## 문서 위치 검증

공식 제품/사용자/기여자/API/아키텍처/로드맵 문서는 생성·이동·수정하지 않았다. 수행계획서의 판단대로 task 고유 산출물만 `mydocs/`에 작성했다.

| 파일 | 계획된 위치 | 실제 위치 | 결과 | 근거 |
|---|---|---|---|---|
| `mydocs/plans/task_164.md` | `mydocs/plans/` | `mydocs/plans/task_164.md` | OK | 수행계획서 위치 규칙과 일치 |
| `mydocs/plans/task_164_impl.md` | `mydocs/plans/` | `mydocs/plans/task_164_impl.md` | OK | 구현계획서 위치 규칙과 일치 |
| `mydocs/working/task_164_stage{N}.md` | `mydocs/working/` | `mydocs/working/task_164_stage1.md`~`stage3.md` | OK | 단계 보고서 위치 규칙과 일치 |
| `mydocs/report/task_164_report.md` | `mydocs/report/` | `mydocs/report/task_164_report.md` | OK | 최종 보고서 위치 규칙과 일치 |
| 공식 제품 문서 | 해당 없음 | 해당 없음 | OK | 이번 변경은 화면 내 recovery UX이며 별도 공식 문서 변경이 필요하지 않음 |

## 변경 전·후 정량 비교

| 지표 | 변경 전 | 변경 후 |
|---|---|---|
| stale revision action state | generic failure와 합쳐짐 | `conflict: "stale-revision"` 전용 state 반환 |
| Event 적용 범위 | 명시 분리 없음 | name/order action stale conflict 분리 |
| Competition 적용 범위 | DSL 일부 generic, entries/start generic | DSL draft/apply, entries, start stale conflict 분리 |
| targeted form tests | 2 tests | 3 tests |
| targeted UI tests | 2 tests | 3 tests |
| 최종 targeted test 결과 | 해당 없음 | 6 tests, 2 suites, 6 pass, 0 fail |
| lint 결과 | 해당 없음 | `pnpm lint` 통과, 296 files checked |

## 검증 결과

| 수용 기준 | 결과 |
|---|---|
| stale revision conflict가 일반 입력 오류와 다른 메시지로 표시된다. | OK — action state가 stale conflict 전용 message와 `conflict: "stale-revision"`를 반환하고 UI가 해당 flag에서만 recovery boundary를 표시한다. |
| 사용자가 최신 상태를 읽고 재시도할 수 있는 경로가 있다. | OK — Event/Competition stale state에서 “최신 상태 새로고침” 버튼을 표시한다. 버튼은 기존 app 패턴과 같은 full reload로 최신 snapshot을 다시 읽게 한다. |
| Event name/order, Competition DSL/entries/start 중 적용 범위가 명시된다. | OK — 적용 범위는 Event name/order, Competition DSL draft/apply, Competition entries, Competition start다. 생성 action, Realtime subscription, Room mutation UX는 제외했다. |
| stale revision targeted tests | OK — `event-competition-form.test.ts`가 Event/Competition revision conflict classification을 검증한다. |
| browser/form smoke 또는 동등 smoke | OK — Chromium에서 `http://localhost:10164/` app load와 form submit 안전 실패를 확인했다. stale recovery 표시 조건은 targeted UI test로 동등 검증했다. |
| `git diff --check` | OK — 출력 없음. |
| `git status --short` | OK — 최종 커밋 전 변경은 Stage 3 cleanup과 보고서 산출물만 존재했다. |

### 단계별 검증 결과

- Stage 1: [mydocs/working/task_164_stage1.md](mydocs/working/task_164_stage1.md) — `event-competition-form.test.ts` 3 pass, `git diff --check` 통과.
- Stage 2: [mydocs/working/task_164_stage2.md](mydocs/working/task_164_stage2.md) — `event-competition-ui.test.ts` 3 pass, `git diff --check` 통과.
- Stage 3: [mydocs/working/task_164_stage3.md](mydocs/working/task_164_stage3.md) — targeted tests 6 pass, `pnpm lint` 통과, browser app smoke 완료, `git diff --check` 통과.

## 잔여 위험과 후속 작업

### 잔여 위험

- `.env` 부재로 실제 Event/Competition DB mutation을 두 브라우저 세션에서 충돌시키는 browser stale-revision 재현은 수행하지 못했다. action-level targeted test와 UI state test로 분리 계약과 recovery 경계를 검증했다.
- `pnpm install --frozen-lockfile`는 기존 lockfile override mismatch로 실패했다. local 검증은 `pnpm install --no-frozen-lockfile`로 `node_modules`를 설치한 뒤 lockfile 변경을 되돌리고 수행했다.

### 후속 작업 후보

- 실제 Supabase local/hosted 환경이 제공될 때 Event/Competition stale revision을 두 세션 browser scenario로 재현하는 smoke를 별도 task에서 추가할 수 있다.

## 작업지시자 승인 요청

- 최종 보고서와 수용 기준 검증 결과를 승인하면 PR 게시 절차로 진행한다.
