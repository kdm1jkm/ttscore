# 수행계획서 — Event·Competition LLM paste E2E와 Realtime 회귀 검증 보강

GitHub Issue: [#155](https://github.com/kdm1jkm/ttscore/issues/155)

## 목적

Task #28에서 남은 검증 한계인 외부 LLM JSON 붙여넣기 흐름과 Event·Competition 전용 Realtime/revision recovery 경계를 재현 가능한 검증으로 고정한다. 사용자가 Competition DSL v1 JSON을 textarea에 붙여 넣고 검증·저장·실행한 뒤 결과 반영까지 확인하는 경로를 browser smoke 또는 동등한 서버/도메인 smoke로 남긴다.

이번 task의 결과는 단순히 “통과/실패”를 남기는 것이 아니라 실패가 발생할 경우 parser, validation, save, realtime delivery, revision recovery 중 어느 경계에서 끊겼는지 후속 수정 가능한 단위로 분리하는 것이다.

## 배경

Task #148 전수 조사에서 Task #28 계열의 두 항목이 잠복 위험으로 분류됐다.

- `mydocs/report/task_28_report.md`는 외부 LLM JSON 붙여넣기→저장·실행 E2E와 Event/Competition 전용 client Realtime 구독·revision recovery를 후속 범위로 남겼다.
- `mydocs/report/task_148_report.md`는 해당 gap을 Issue #155 후속 범위로 등록했다.
- 현재 공식 입력 계약은 `docs/competition-dsl.md`의 Competition DSL v1이며, 외부 LLM은 앱 밖에서 JSON만 생성하고 앱은 LLM API를 호출하지 않는다.
- 기존 테스트에는 `tests/competition-dsl-ui.test.ts`, `tests/competition-application-service.test.ts`, `tests/event-competition-realtime.test.ts`가 있으나, 실제 paste→save→apply/start와 no-refresh 관찰 경로는 더 직접적인 검증이 필요하다.

## 범위

### 포함

- Competition DSL v1 또는 현재 공식 입력 형식의 외부 LLM JSON paste fixture 작성과 검증.
- paste → client 편의 검사 → `초안 저장` → `실행 구조 적용` → `대회 시작` 또는 결과 확인 경로의 browser smoke/동등 smoke 작성.
- Event-owned Competition과 standalone Competition 저장·실행 경계 확인.
- Event/Competition 화면의 Realtime delivery와 stale revision/revision recovery 관찰 경계 확인.
- 실패 시 parser, validation, save, realtime delivery, revision recovery 중 원인 경계 분리.
- 필요한 targeted test, browser smoke, 서버/도메인 회귀 테스트 보강.

### 제외

- LLM provider 통합, API key 입력·저장, 외부 API 호출.
- Competition DSL v1 스키마의 대규모 변경 또는 v2 설계.
- unrelated tournament/room UI 개편.
- production DB destructive 변경.
- 운영자용 재시드·재배치 정책 설계.
- 공식 제품 문서 신설. 기존 공식 계약 문서는 smoke 결과가 문서와 명백히 불일치할 때만 최소 수정 후보로 판단한다.

## 설계 방향

- 기존 계약 우선: `docs/competition-dsl.md`와 `src/domain/competition-dsl-*`의 v1 계약을 테스트 fixture의 진실 원천으로 삼는다.
- LLM은 신뢰하지 않음: fixture는 “외부 LLM이 반환한 JSON”을 모사하되 앱 내부에서는 JSON parse, strict schema, semantic compiler, server action 검증을 다시 통과해야 한다.
- Realtime 검증은 no-refresh 관찰을 우선한다. UI smoke가 환경 제약으로 불가능하면 서버/도메인 동등 smoke와 실패 경계 보고를 함께 남긴다.
- Event/Competition 전용 구독 또는 recovery가 아직 구현돼 있지 않다면 통과로 가장하지 않고 MISS로 분리한다. 단, 현재 이슈 범위 안에서 작은 targeted fix로 회복 가능한 결함은 테스트와 함께 수정한다.
- Next.js 검증 서버 포트는 Issue 번호 기준 `10000 + 155 = 10155`만 사용한다. `pnpm dev -p 10155`와 `pnpm start -p 10155` 모두 같은 계산 포트를 사용하며, 포트 점유 시 임의 대체하지 않는다.

## 문서 위치 판단

이번 task는 검증 보강과 작업 산출물 작성이 주 목적이다. 제품/사용자/기여자/외부 통합/API/아키텍처/로드맵 문서를 새로 만들지 않는다. 공식 DSL 문서와 실제 동작이 불일치하는 경우에만 기존 공식 문서 `docs/competition-dsl.md`의 최소 수정 여부를 단계 보고에서 별도 근거와 함께 판단한다.

| 파일 | 분류 | 대상 독자 | 선택 위치 | 대안 위치 | 선택 이유 |
|---|---|---|---|---|---|
| `mydocs/plans/task_155.md` | 작업 산출물 | 내부 작업자 | `mydocs/plans/` | 해당 없음 | 수행계획서는 내부 task 계획 문서다. |
| `mydocs/plans/task_155_impl.md` | 작업 산출물 | 내부 작업자 | `mydocs/plans/` | 해당 없음 | 구현계획서는 수행계획 승인 후 단계 산출물을 고정한다. |
| `mydocs/working/task_155_stage{N}.md` | 작업 산출물 | 내부 작업자 | `mydocs/working/` | 해당 없음 | 단계별 완료보고서는 working 폴더 규칙을 따른다. |
| `mydocs/report/task_155_report.md` | 작업 산출물 | 내부 작업자 | `mydocs/report/` | 해당 없음 | 최종 결과보고서는 report 폴더 규칙을 따른다. |
| `docs/competition-dsl.md` | 공식 문서 후보 | 사용자/기여자 | 변경 없음 | `mydocs/tech/` | 이번 task는 계약 변경이 아니라 검증 보강이다. 문서-동작 불일치가 확인될 때만 최소 수정 후보로 재판단한다. |

## 예상 변경 파일

신규:

- `mydocs/plans/task_155.md`
- `mydocs/plans/task_155_impl.md`
- `mydocs/working/task_155_stage{N}.md`
- `mydocs/report/task_155_report.md`
- 필요 시 `tests/fixtures/competition-llm-paste-flow.ts` 또는 기존 테스트 내부 fixture

수정 후보:

- `tests/competition-dsl-ui.test.ts`
- `tests/competition-application-service.test.ts`
- `tests/event-competition-realtime.test.ts`
- `tests/event-competition-form.test.ts`
- `src/app/competition-console.tsx`
- `src/app/event-console.tsx`
- `src/app/actions/competitions.ts`
- `src/app/actions/events.ts`
- `src/server/competitions.ts`
- `src/server/events.ts`
- `docs/competition-dsl.md` — 문서-동작 불일치가 확인될 때만 최소 수정

이번 task 산출물:

- `mydocs/plans/task_155.md`
- `mydocs/plans/task_155_impl.md`
- `mydocs/working/task_155_stage{N}.md`
- `mydocs/report/task_155_report.md`

## 잠정 단계

- **Stage 1 — 기준 fixture와 현재 경계 확인**
  - Competition DSL v1 paste fixture, 관련 테스트/소스 경계, 기존 Task #28/#148 잔여 위험을 고정한다.
  - 검증 관점: parser/validation/save/realtime/revision 경계를 분리할 수 있는 재현 입력과 관찰 지점을 확정한다.
- **Stage 2 — LLM paste → 저장 → 실행 검증 보강**
  - 외부 LLM JSON paste fixture가 client/server validation, draft save, executable apply, start path를 통과하는 targeted test 또는 browser smoke를 추가한다.
  - 검증 관점: 실패 시 JSON parse, schema/semantic validation, server action save/apply/start 중 어느 경계인지 분리한다.
- **Stage 3 — Event/Competition Realtime·revision recovery 확인**
  - Event-owned Competition과 Competition 화면의 no-refresh delivery, stale revision, recovery 동작을 browser smoke 또는 동등 smoke로 확인한다.
  - 검증 관점: Realtime delivery OK/MISS와 revision recovery OK/MISS를 별도 판정하고, MISS는 원인 경계를 좁힌다.
- **Stage 4 — 통합 검증과 보고**
  - targeted tests, browser smoke 결과, `git diff --check`, `git status --short`를 정리하고 최종 보고서를 작성한다.
  - 검증 관점: Issue #155 수용 기준과 검증 기준을 표로 연결하고 남은 리스크를 명시한다.

## 검증 계획

### 단계별 검증

- Stage 1
  - `node --env-file-if-exists=.env --test tests/competition-dsl-ui.test.ts tests/competition-application-service.test.ts tests/event-competition-realtime.test.ts`
  - fixture 기준과 현재 통과/실패 경계 수동 기록
- Stage 2
  - `node --env-file-if-exists=.env --test tests/competition-dsl-ui.test.ts tests/competition-application-service.test.ts`
  - 필요 시 `pnpm dev -p 10155` 또는 `pnpm start -p 10155` + browser smoke
- Stage 3
  - `node --env-file-if-exists=.env --test tests/event-competition-realtime.test.ts tests/event-competition-form.test.ts`
  - 필요 시 `pnpm dev -p 10155` 또는 `pnpm start -p 10155` + 두 브라우저 no-refresh smoke
- Stage 4
  - 변경 계약을 포함하는 targeted `node --env-file-if-exists=.env --test ...`
  - `git diff --check`
  - `git status --short`

### 통합 검증

- 외부 LLM JSON paste → 검증 → 저장 → 실행 또는 결과 확인 흐름이 재현 가능한 검증으로 남는다.
- Event/Competition Realtime delivery와 revision recovery가 OK/MISS로 분리된다.
- 실패 항목은 parser, validation, save, realtime delivery, revision recovery 중 하나로 좁혀진다.
- `git diff --check`가 경고 없이 통과한다.
- `git status --short`가 PR 준비 전 빈 출력이다.

## 리스크

- **브라우저 smoke 환경 제약**: `.env.local`, 로컬 Supabase, 브라우저 권한, Realtime 세션 상태에 따라 실제 UI smoke가 막힐 수 있다. 이 경우 가능한 서버/도메인 동등 smoke를 실행하고, 막힌 조건을 검증 한계로 남긴다.
- **Realtime 미구현 경계**: Event/Competition 전용 client Realtime이 없으면 MISS가 정상 결과일 수 있다. 통과로 가장하지 않고 source 경계와 후속 수정 단위를 기록한다.
- **공식 문서와 구현 불일치**: DSL 문서가 현재 구현과 어긋나면 검증 보강만으로 해결할 수 없다. 불일치가 발견되면 최소 문서 수정 후보 또는 별도 task 후보로 분리한다.
- **포트 충돌**: 검증 서버는 `10155`만 사용한다. 점유 중이면 임의 포트로 대체하지 않고 점유 원인을 확인하거나 검증 중단 사유로 기록한다.

## 승인 요청 사항

- 위 범위와 제외 항목 기준으로 Task #155를 진행한다.
- 제품 공식 문서는 기본적으로 변경하지 않고, 문서-동작 불일치가 확인될 때만 최소 수정 후보로 재판단한다.
- Realtime/revision recovery가 MISS일 경우에도 실패 경계를 좁힌 재현 검증과 보고를 이번 task 산출물로 인정한다.

승인되면 `task_155_impl.md`에서 단계별 산출물, 검증 명령, 커밋 메시지를 구체화한다.
