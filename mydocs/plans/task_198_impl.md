# 구현계획서 — Task #198

수행계획서: [`task_198.md`](task_198.md)
GitHub Issue: [#198](https://github.com/kdm1jkm/ttscore/issues/198)

## 단계 개요

| Stage | 제목 | 주요 산출 | 검증 |
|---|---|---|---|
| 1 | Realtime 계약과 조건부 위험 검증 | 행동 테스트, local Supabase probe, 결정 근거 | targeted test, `pnpm supabase:verify` |
| 2 | Event·Competition 재구독과 DB 복구 | generation 수명주기, bounded retry, `SUBSCRIBED` refresh | lifecycle test, lint, 수동 recovery QA |
| 3 | Publication 계약 단일화 | 단일 event envelope과 publication owner | publication/integration test, local Supabase |
| 4 | 증거 기반 조건부 보강 | 재현된 RLS·auth·coalescing·query 문제만 수정 | 변경 항목별 targeted/local 검증 |
| 5 | 통합 검증과 문서 정합성 | `docs/architecture.md`, 전체 회귀, Stage 보고서 | `pnpm verify`, production QA |

## 문서 위치 확인

| 파일 | 수행계획서상 선택 위치 | Stage 산출물 경로 | 일치 여부 | 비고 |
|---|---|---|---|---|
| 공식 아키텍처 문서 | `docs/architecture.md` | `docs/architecture.md` | OK | Stage 5에서 실제로 확정된 계약만 수정한다. |
| 구현계획서 | `mydocs/plans/` | `mydocs/plans/task_198_impl.md` | OK | 5개 Stage 산출물과 검증을 고정한다. |
| 단계 완료 보고 | `mydocs/working/` | `mydocs/working/task_198_stage{N}.md` | OK | 각 Stage 코드·테스트와 한 커밋에 묶는다. |
| 최종 결과 보고 | `mydocs/report/` | `mydocs/report/task_198_report.md` | OK | Stage 5와 전체 수용 기준을 A-F 형식으로 정리한다. |

## 공통 변경 원칙

- Postgres를 SOT로 유지하고 Realtime은 invalidation 전송으로만 사용한다.
- Server Action → Application Service → service-role Store → CAS RPC 쓰기 경로를 보존한다.
- Room의 DB commit/Broadcast 독립성과 polling fallback을 변경하지 않는다.
- Event·Competition은 Room의 generation/retry 개념만 국소 재사용하며 공통 Realtime 프레임워크를 만들지 않는다.
- 외부 payload는 기존 Zod schema에서 한 번 파싱한다. renderer registry, event bus, CQRS, replay, outbox, durable idempotency는 추가하지 않는다.
- 모든 동작 변경은 실패하는 행동 테스트를 먼저 확인한 뒤 최소 구현한다. fixed sleep이나 wall-clock polling으로 테스트하지 않는다.
- Next.js API 사용은 설치된 16.2.10 문서를 우선 확인한다. 의존성 설치 후 `node_modules/next/dist/docs/`의 관련 App Router 문서를 읽고 Stage 보고서에 근거를 남긴다.
- 사용자 소유 `.omo/`는 수정하거나 커밋하지 않는다.

## Stage 1 — Realtime 계약과 조건부 위험 검증

### 산출물

신규:

- `tests/domain/event/realtime-lifecycle.test.ts`
- 필요 시 local Supabase probe를 위한 `scripts/verify-local-supabase.mjs` 내부 검증 함수
- `mydocs/working/task_198_stage1.md`

수정:

- `tests/domain/event/realtime.test.ts`
- `tests/integration/supabase/realtime-publish.test.ts`
- `tests/integration/supabase/supabase-schema.test.ts`
- `tests/server/event/snapshot-projector.test.ts`
- `scripts/verify-local-supabase.mjs`

### 변경 내용

- SQL의 `event:changed`/`competition:changed` payload와 HTTP publisher의 `event-competition:changed` payload를 실제 subscriber 계약과 비교하는 행동 테스트를 추가한다.
- 한 mutation에서 SQL insert와 direct HTTP Broadcast가 각각 발생하는지, 어느 경로를 브라우저가 소비하는지 고정한다.
- Event·Competition client에 채널 실패 후 재구독과 `SUBSCRIBED` refresh가 없음을 deterministic fake channel/timer 테스트로 재현한다.
- local Supabase에서 두 익명 세션을 만들고 한 세션이 알고 있는 다른 resource topic을 구독할 수 있는지 probe한다. 정상 topic 수신과 foreign topic 수신을 별도로 기록한다.
- 익명 token 만료는 현재 SDK의 세션 갱신 동작을 실제 또는 제어 가능한 auth fake로 검증한다. 재현하지 못하면 설정 변경 대상에서 제외한다.
- Event snapshot의 competition별 `find`, `findAccessCodes`, `findByCompetitionId` 호출 수를 대표 fixture에서 계측한다. 성능 기준 없이 batching을 결정하지 않는다.
- refresh pending timer는 burst/느린 snapshot 갱신에서 최신 revision 누락을 재현하는 테스트가 있을 때만 Stage 4 대상으로 남긴다.

### 결정 기준

- Publication owner는 DB commit 성공과 Broadcast 실패의 독립성을 보존하고, subscriber가 실제 소비하는 envelope을 한 번만 발행하는 경로로 정한다. SQL owner를 선입견으로 선택하지 않는다.
- RLS는 foreign topic 수신이 재현되고 문서·화면이 access code 보유자만을 의도할 때만 변경한다.
- auth, coalescing, query batching은 각각 실제 실패·누락·병목이 재현된 경우에만 Stage 4에서 구현한다.

### 검증

```bash
node --env-file-if-exists=.env --test tests/domain/event/realtime.test.ts tests/domain/event/realtime-lifecycle.test.ts tests/server/event/snapshot-projector.test.ts tests/integration/supabase/realtime-publish.test.ts tests/integration/supabase/supabase-schema.test.ts
pnpm supabase:up
pnpm supabase:verify
pnpm supabase:down
pnpm lint
git diff --check
```

### 커밋

```text
Task #198 Stage 1: Realtime 계약과 조건부 위험 검증
```

## Stage 2 — Event·Competition 재구독과 DB 복구

### 산출물

수정:

- `src/app/_resources/event-competition-realtime.tsx`
- `src/domain/event/competition-realtime.ts`
- `tests/domain/event/realtime-lifecycle.test.ts`
- `tests/domain/event/realtime.test.ts`
- `tests/ui/event-competition.test.ts`
- `mydocs/working/task_198_stage2.md`

### 변경 내용

- Event·Competition Realtime port에 연결 상태 callback과 주입 가능한 lifecycle clock/random/timer 경계를 추가한다.
- 구독별 generation을 두고 auth, channel, status callback이 현재 generation인지 확인한다.
- `CHANNEL_ERROR`, `TIMED_OUT`, `CLOSED`, auth 실패에서 owned channel을 한 번 제거하고 bounded exponential retry를 수행한다.
- `SUBSCRIBED` 시 retry budget을 초기화하고 상위 refresh boundary에 snapshot refresh 신호를 보낸다.
- refresh boundary는 신호를 받으면 `router.refresh()`를 호출하며, silent loss를 위한 기존 jittered polling과 visibility refresh를 유지한다.
- unmount, Strict Mode 재실행, target 변경, retry 대기 중 dispose에서 timer와 channel을 정확히 정리한다.
- diagnostics에는 코드, status, connection state만 전달하고 token, access code, payload body를 포함하지 않는다.

### 검증

```bash
node --env-file-if-exists=.env --test tests/domain/event/realtime.test.ts tests/domain/event/realtime-lifecycle.test.ts tests/ui/event-competition.test.ts
pnpm lint
pnpm test
pnpm build
git diff --check
```

수동 검증:

- 포트 `10198`의 실제 브라우저에서 정상 Event·Competition 화면 진입과 snapshot refresh를 확인한다.
- 연결 실패→재구독→최신 DB 상태 수렴, 빠른 route 전환, 두 탭을 확인한다.

### 커밋

```text
Task #198 Stage 2: Event Competition 재구독과 DB 복구 구현
```

## Stage 3 — Publication 계약 단일화

### 산출물

조건부 수정:

- `src/domain/event/competition-realtime.ts`
- `src/app/_actions/event/actions.ts`
- `src/app/_actions/competition/actions.ts`
- `src/server/data/realtime/event-competition-publisher.ts`
- `supabase/schema.sql`
- `supabase/migrations/{timestamp}_*.sql`
- `scripts/verify-local-supabase.mjs`
- publication 관련 domain/integration test
- `mydocs/working/task_198_stage3.md`

### 변경 내용

- Stage 1 결정에 따라 한 mutation의 publication owner를 하나로 고정한다.
- event name과 payload를 `{ resource, revision, mutation }` invalidation 계약으로 정렬하고 strict Zod parser를 유지한다.
- 비소유 publication 경로를 제거한다. SQL 변경이 필요하지 않으면 migration을 만들지 않는다.
- DB commit 성공은 Broadcast 실패와 독립적으로 반환하고, 실패는 민감하지 않은 resource kind/status만 기록한다.
- Event-owned Competition 변경이 parent Event refresh를 유발할 때 독립 revision을 잘못 비교하지 않도록 실제 owner resource와 revision을 일치시킨다.

### 검증

```bash
node --env-file-if-exists=.env --test tests/domain/event/realtime.test.ts tests/domain/event/realtime-lifecycle.test.ts tests/integration/supabase/realtime-publish.test.ts tests/integration/supabase/supabase-schema.test.ts
pnpm supabase:up
pnpm supabase:verify
pnpm supabase:down
pnpm lint
pnpm test
git diff --check
```

### 커밋

```text
Task #198 Stage 3: Publication 계약과 발행 책임 단일화
```

## Stage 4 — 증거 기반 조건부 보강

### 산출물

Stage 1에서 재현된 경우에만 수정/신규:

- `src/app/_client/supabase-browser.ts`
- `src/app/_resources/event-competition-realtime.tsx`
- `src/server/event/snapshot-projector.ts`
- 관련 Store port/adapter
- `supabase/schema.sql`
- `supabase/migrations/{timestamp}_*.sql`
- 관련 auth/RLS/coalescing/query test
- `mydocs/working/task_198_stage4.md`

### 변경 내용

- foreign-topic 기밀성 위반이 확인된 경우 정상 edit/view link를 보존하는 최소 resource-aware Realtime authorization을 도입한다.
- 익명 token 만료 후 reconnect 실패가 확인된 경우에만 session refresh 또는 재인증 경계를 수정한다.
- burst/느린 refresh에서 최신 revision 누락이 확인된 경우에만 highest notified revision을 보존하고 새 server props가 도달할 때 pending을 해제한다. bounded escape는 실패 복구용으로만 둔다.
- 대표 Event에서 material한 N+1이 확인된 경우에만 기존 Store 경계의 batch read를 추가한다.
- 재현되지 않은 항목은 코드 변경 없이 Stage 보고서에 제외 근거와 잔여 위험을 기록한다.

### 검증

```bash
node --env-file-if-exists=.env --test tests/domain/event/*.test.ts tests/server/event/*.test.ts tests/integration/supabase/*.test.ts tests/ui/event-competition.test.ts
pnpm supabase:up
pnpm supabase:verify
pnpm supabase:down
pnpm lint
pnpm test
pnpm build
git diff --check
```

### 커밋

```text
Task #198 Stage 4: 검증된 Realtime 위험 최소 보강
```

## Stage 5 — 통합 검증과 문서 정합성

### 산출물

수정:

- `docs/architecture.md`
- 최종 regression/architecture test
- `mydocs/working/task_198_stage5.md`

### 변경 내용

- 실제 구현된 Event·Competition invalidation, publication owner, bounded resubscription, `SUBSCRIBED` refresh, polling fallback, authorization 결정을 공식 아키텍처 문서에 반영한다.
- 적용하지 않은 renderer registry, schema version, outbox, sticky session과 그 근거를 기록한다.
- 서버 모듈 singleton이 stateless SDK/service임을 확인하고 사용자 상태, subscriber 목록, event queue가 프로세스 메모리에 없음을 점검한다.
- 자동 검증과 실제 production server/browser 시나리오를 실행하고 모든 프로세스를 종료한다.

### 검증

```bash
pnpm lint
pnpm test
pnpm test:coverage
pnpm test:coverage:core
pnpm build
pnpm supabase:up
pnpm supabase:verify
pnpm supabase:down
pnpm start -p 10198
git diff --check
git status --short
```

수동 검증:

- 정상 Event·Competition 조회와 변경
- disconnect/reconnect 후 최신 revision 수렴
- 빠른 route 이동과 stale callback 부재
- 두 탭 동기화
- Broadcast 실패 후 DB commit 및 polling 복구
- Stage 4 적용 시 foreign-topic 거부와 token 만료 복구
- `--help`에 해당하는 CLI 표면이 없는 웹 앱이므로 HTTP 응답과 브라우저 화면으로 검증

### 커밋

```text
Task #198 Stage 5: 통합 검증과 아키텍처 문서 정합성 확정
```

## 검증

- 각 Stage는 해당 검증이 모두 통과한 뒤 `mydocs/working/task_198_stage{N}.md`와 source/test를 한 커밋에 묶는다.
- local Supabase 및 Next.js 개발/production 서버를 단계 종료 후 남기지 않는다.
- 최종 보고서는 사용자 요청 형식에 맞춰 A 현재 구조, B 발견한 문제, C 설계 결정, D 적용한 변경, E 검증 결과, F Load Balancer 도입 시 작업을 포함한다.
- PR 게시 전 `pnpm verify`, local Supabase 검증, production 수동 QA, clean working tree를 다시 확인한다.

## 커밋

- 구현계획서: `Task #198: 구현계획서 작성`
- Stage 1: `Task #198 Stage 1: Realtime 계약과 조건부 위험 검증`
- Stage 2: `Task #198 Stage 2: Event Competition 재구독과 DB 복구 구현`
- Stage 3: `Task #198 Stage 3: Publication 계약과 발행 책임 단일화`
- Stage 4: `Task #198 Stage 4: 검증된 Realtime 위험 최소 보강`
- Stage 5: `Task #198 Stage 5: 통합 검증과 아키텍처 문서 정합성 확정`
- 최종 보고서: `Task #198: 최종 보고서 작성`

## 단계 의존성

- Stage 2는 Stage 1에서 lifecycle 실패와 복구 계약을 확정한 뒤 진행한다.
- Stage 3은 Stage 1의 publication owner 결정 후 진행하며 Stage 2의 refresh contract를 보존한다.
- Stage 4는 Stage 1에서 재현된 조건부 항목만 다룬다. 재현 항목이 없으면 보고서만 작성한다.
- Stage 5는 Stage 2~4의 코드와 검증이 확정된 뒤 진행한다.

## 위험과 대응

- **재구독 중 channel 중복**: generation과 owned channel 제거를 deterministic lifecycle test로 고정한다.
- **구독 성공 refresh 폭주**: 기존 pending refresh와 polling reset을 보존하고, 실제 누락이 재현될 때만 revision coalescing을 추가한다.
- **Publication 제거 후 무알림**: subscriber가 소비하는 envelope과 단일 발행 횟수를 먼저 테스트하고 비소유 경로를 제거한다.
- **RLS 강화로 정상 사용자 차단**: 두 독립 세션의 positive/negative probe와 access 경계 확인 후에만 변경한다.
- **token/auth 설정 확대**: 실제 만료 실패가 없으면 변경하지 않는다.
- **조기 batching**: query count와 대표 workload가 material한 경우에만 적용한다.
- **민감 정보 노출**: diagnostics에 token, access code, secret key, payload body를 포함하지 않는다.

## 승인 기록

- 작업지시자는 2026-07-30 대화에서 “PR까지 수행”을 명시해 구현계획서 작성, Stage 1~5, 최종 보고서와 PR 게시까지 연속 진행을 승인했다.
