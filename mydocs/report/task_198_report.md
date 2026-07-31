# Task #198 최종 결과보고서

GitHub Issue: [#198](https://github.com/kdm1jkm/ttscore/issues/198)
수행계획서: [`task_198.md`](../plans/task_198.md)
구현계획서: [`task_198_impl.md`](../plans/task_198_impl.md)

## A. 현재 구조

### 주요 데이터 종류

- Room: 경기방 설정, 참가자, 경기, 일정과 Match 결과를 versioned JSONB document로 저장한다.
- Event: 여러 Competition 링크와 행사 설정을 JSONB document와 `revision`으로 저장한다.
- Competition: 대회 DSL/IR/runtime과 Competition-owned Room 관계를 JSONB document와 `revision`으로 저장한다.

### 데이터 조회 흐름

- App Router Server Component가 access code를 해석하고 service-role Supabase Store를 통해 Postgres snapshot을 읽는다.
- Event page model은 Event와 연결 Competition 요약을 조합하며, Competition page model은 Competition과 owned Room을 조합한다.
- browser는 전달받은 snapshot을 렌더링하며 renderer 안에서 DB row를 직접 parsing하지 않는다.

### 데이터 변경 흐름

- Client command → Server Action → application service/Store → service-role CAS RPC → Postgres commit 순서다.
- actor와 권한은 request body의 user ID가 아니라 서버에서 검증한 edit access code로 결정한다.
- commit 성공 뒤 Server Action 경계의 direct HTTP Broadcast publisher가 invalidation event를 best-effort로 발행한다.

### Parsing 위치

- Room 저장 document와 Event·Competition Realtime payload는 Zod 기반 domain schema에서 검증한다.
- API/Server Action 입력과 DSL은 각 application/domain 경계에서 검증한다.
- 범용 `DomainRecord` 또는 parser registry는 추가하지 않았다.

### Rendering 위치

- Room/Event/Competition별 React component와 formatter를 유지한다.
- DB row는 Store/codec/application projection을 통과한 snapshot으로 renderer에 전달된다.
- 데이터 종류가 제한적이고 기존 분기 중복이 없어 renderer registry를 추가하지 않았다.

### Realtime 흐름

- browser는 resource UUID의 private Supabase Broadcast topic에 직접 연결한다.
- Room은 typed provisional/authoritative/rejected data event를 사용한다.
- Event·Competition은 `{resource, revision, mutation}` invalidation event를 받고 `router.refresh()`로 Postgres snapshot을 다시 읽는다.
- Event·Competition channel은 generation 기반 bounded retry를 수행하고 모든 `SUBSCRIBED`에서 DB-backed refresh를 요청한다.
- silent loss와 retry exhaustion의 최종 복구는 기존 jittered polling/visibility refresh다.

### 인증과 권한 흐름

- application table은 `anon`/`authenticated` 직접 읽기·쓰기를 허용하지 않는다.
- compound RPC는 service-role-only이며 access code, owner event, immutable membership과 CAS revision을 검증한다.
- Realtime client는 anonymous authenticated JWT로 receive-only private channel에 연결한다.
- 현재 topic RLS는 resource prefix와 known UUID를 bearer capability로 사용한다.

### 캐시와 상태 관리 방식

- Server Component snapshot이 서버 상태의 기준이고 Zustand는 Room의 browser projection/optimistic state에만 사용된다.
- Event·Competition은 별도 normalized store를 만들지 않고 `router.refresh()` invalidation을 사용한다.
- Next.js process에는 사용자 snapshot, subscriber 목록, event queue 또는 distributed lock을 저장하지 않는다.

## B. 발견한 문제

### 1. Event·Competition channel 실패 후 재구독 부재

```text
심각도: High
관련 파일: src/app/_resources/event-competition-realtime.tsx
문제: CHANNEL_ERROR, TIMED_OUT, CLOSED를 진단하지만 channel을 다시 만들지 않았다.
영향: 연결 단절 뒤 push 갱신이 영구 중단되고 다음 polling까지 stale 상태가 유지됐다.
수정 방법: generation ownership, exponential bounded retry, stale callback 차단과 정확한 channel cleanup을 추가했다.
```

### 2. 초기 조회·구독 및 reconnect gap

```text
심각도: High
관련 파일: src/app/_resources/event-competition-realtime.tsx, src/app/_resources/event-competition-realtime-client.ts
문제: Server Component 조회 이후 subscription 성공 전 또는 disconnect 중 발생한 변경을 즉시 복구하지 않았다.
영향: 사용자가 최대 polling interval까지 이전 snapshot을 볼 수 있었다.
수정 방법: 첫 연결과 재연결의 모든 SUBSCRIBED에서 router.refresh()를 요청하고 polling을 fallback으로 유지했다.
```

### 3. SQL과 application의 상충된 publication 계약

```text
심각도: High
관련 파일: supabase/schema.sql, src/server/data/realtime/event-competition-publisher.ts
문제: SQL은 code topic의 event:changed/competition:changed payload를 transaction 안에서 insert했지만 browser는 UUID topic의 event-competition:changed만 소비했다.
영향: 미소비 SQL 경로가 DB mutation을 Realtime partition에 결합하고, 두 publication owner의 실패 의미론이 달랐다.
수정 방법: post-commit direct HTTP Broadcast를 단일 owner로 확정하고 SQL insert/summary trigger를 forward migration으로 제거했다.
```

### 4. Private topic의 resource authorization 부재

```text
심각도: Medium
관련 파일: supabase/schema.sql, supabase/migrations/20260724120000_allow_event_competition_realtime_topics.sql, scripts/verify-local-supabase.mjs
문제: RLS는 authenticated session과 topic prefix만 확인하며 auth.uid() resource entitlement가 없다.
영향: UUID topic을 아는 별도 anonymous session도 Broadcast payload를 수신할 수 있다. DB 읽기·쓰기 권한은 얻지 못한다.
수정 방법: 두 session local probe로 현재 bearer-capability 계약을 명시했다. 완전 격리는 entitlement 발급 설계가 필요해 policy-only 변경은 하지 않았다.
```

### 5. Migration contract test가 최신 함수 정의를 선택하지 않음

```text
심각도: Medium
관련 파일: tests/integration/supabase/supabase-migrations.test.ts
문제: 새 forward migration 뒤 inventory와 동일 함수의 최신 정의 선택 규칙이 과거 파일을 가리켰다.
영향: 실제 schema와 migration history parity 검증이 실패했다.
수정 방법: 새 migration을 inventory 마지막에 등록하고 persistence-only 최신 함수를 parity 기준으로 사용했다.
```

### 6. Auth longevity와 Event query fanout의 불확실성

```text
심각도: Low
관련 파일: src/app/_client/supabase-browser.ts, src/server/event/snapshot-projector.ts
문제: anonymous token 장기 만료 장애와 큰 Event의 query fanout 병목은 정적 가능성만 있고 재현 근거가 없었다.
영향: 근거 없이 auth persistence나 batch API를 추가하면 보안·복잡도와 회귀 범위가 커진다.
수정 방법: 이번 task에서는 변경하지 않고 bounded retry/polling을 유지하며 운영 계측 후 별도 Issue 조건을 기록했다.
```

## C. 설계 결정

### 무효화 이벤트 또는 데이터 이벤트

- Room: 기존 data event 유지
- Event·Competition: invalidation event 유지
- 모든 aggregate에 한 방식을 강제하지 않았다.

### `postgres_changes` 또는 Broadcast

- Supabase private Broadcast를 유지했다.
- Event·Competition은 Server Action의 post-commit direct HTTP Broadcast가 단일 owner다.
- `postgres_changes` 또는 SQL `realtime.messages` transaction publication으로 변경하지 않았다.

### 복구 방식

- revision 비교 + query/route invalidation 기반이다.
- 모든 `SUBSCRIBED`에서 즉시 refresh하고 polling/visibility refresh를 fallback으로 유지한다.
- cursor, replay, event log는 추가하지 않았다.

### 직접 DB 쓰기 또는 Next.js 명령 처리

- Next.js Server Action과 service-role CAS RPC 경계를 유지한다.
- browser direct write는 허용하지 않는다.

### Parser 위치

- storage ingress와 Realtime transport ingress의 기존 Zod parser를 유지한다.
- renderer와 transport에서 raw payload를 다시 해석하지 않는다.

### Renderer registry 필요 여부

- 불필요하다. 세 aggregate의 UI 차이가 크고 분산된 type switch 중복이 확인되지 않았다.

### Schema version 필요 여부

- Room document의 기존 version codec만 유지한다.
- 저장·재생되는 장기 Event payload가 없으므로 Realtime envelope version을 추가하지 않았다.

### Outbox 필요 여부

- 불필요하다. Realtime은 UI invalidation이며 유실 시 DB refresh로 복구한다.
- 외부 시스템의 반드시 처리해야 할 side effect가 없다.

## D. 적용한 변경

### 변경 파일

- Event·Competition 전용 Realtime client adapter 신규 추가
- 기존 React refresh wrapper에 `SUBSCRIBED` recovery와 stable resource membership 적용
- retry policy와 deterministic lifecycle tests 추가
- local Supabase foreign-topic two-session probe 추가
- publication/schema/migration contract tests 갱신
- 공식 아키텍처와 Stage 보고서 갱신

### DB migration

- `supabase/migrations/20260730190000_decouple_event_competition_broadcast.sql`
- Event/Competition replace와 runtime Room RPC를 persistence-only로 재정의했다.
- legacy summary trigger/function을 제거했다.

### RLS 정책

- 변경하지 않았다.
- 현재 receive-only bearer-topic 모델을 test와 문서에 명시했다.

### Realtime trigger

- Competition summary SQL trigger를 제거했다.
- application direct HTTP Broadcast만 유지했다.

### 공통 이벤트 타입

- 기존 `EventCompetitionRealtimeEvent` strict invalidation envelope을 유지했다.
- 범용 event framework는 추가하지 않았다.

### Parser

- 기존 Zod parser를 유지하고 stale generation에서 parser 호출 전에 payload를 무시한다.

### Renderer

- 변경하지 않았다.

### API 또는 Server Action

- 기존 Server Action post-commit publisher 호출을 단일 owner로 유지했다.

### Client 구독

- generation 기반 retry, stale callback 차단, auth/channel retry, exhaustion cleanup을 추가했다.

### 캐시 갱신

- `SUBSCRIBED`와 newer revision event에서 `router.refresh()`를 사용한다.

### 중복 제거

- 같은 failed generation의 후속 CLOSED/status는 무시한다.
- subscription effect는 revision이나 배열 identity가 아니라 sorted resource membership에 의존한다.

### 재연결 복구

- 1초 시작 exponential retry, ±20% jitter, 30초 cap, 120초 retry window를 적용했다.
- 성공 후 retry budget을 초기화한다.

### 테스트

- retry policy, lifecycle, publication owner, migration parity, RLS bearer contract, local two-session probe를 추가·갱신했다.

## E. 검증 결과

### 타입 검사

- Next.js production build의 TypeScript 검사 통과
- LSP fresh diagnostics는 3초 응답 제한에서 timeout됐으나 build와 전체 test로 대체 검증

### 린트

- `pnpm lint` 통과: 322개 파일

### 자동화 테스트

- `pnpm verify` 통과
- 전체 coverage suite 통과
- core coverage suite 통과
- Event Realtime targeted test 17개 통과
- publication/domain/schema targeted test 31개 통과
- conditional hardening targeted test 39개 통과

### 프로덕션 빌드

- Next.js 16.2.10 build 통과
- TypeScript 및 12개 static page 생성 통과

### Local Supabase

- migration 적용 및 전체 `pnpm supabase:verify` 통과
- foreign known-topic 수신과 receive-only write denial을 실제 관찰
- 검증 후 stack 종료

### 수동 검증

- 포트 `10198` production server Ready 확인
- `/health`, `/`, `/e/invalid`, `/c/invalid` HTTP 200 확인
- deterministic disconnect/reconnect, stale callback, pending auth dispose 실행
- 두 distinct anonymous client의 같은 known topic 수신 실행
- production server 종료 확인

### 확인하지 못한 항목

- browser 개발자 도구로 실제 네트워크 인터페이스를 끊는 E2E 자동화
- 장시간 anonymous JWT 실제 만료
- 운영 규모 Event의 query latency

### 남은 위험

- known UUID topic bearer capability
- HTTP Broadcast best-effort 전달 지연
- 장시간 auth와 대규모 Event의 미계측 영역

## F. Load Balancer 도입 시 작업

현재 Next.js 구조는 무상태이며 애플리케이션 코드 변경은 필요하지 않다.

- Next.js 인스턴스 복제: 동일 env와 build artifact 사용
- Load Balancer health check: `/health`
- forwarding header: `X-Forwarded-For`, `X-Forwarded-Proto`, `Host` 전달 검증
- timeout: Server Action/HTTP 요청 timeout만 설정하며 browser WebSocket은 Supabase Realtime로 직접 연결
- 배포 전략: rolling/blue-green 중 DB migration 선적용 후 application 배포
- 공유 cache 또는 worker: 현재 필요 없음. cron/queue/outbox 요구가 생길 때 별도 책임으로 분리
- sticky session: 필요 없음
- local filesystem persistence: 사용하지 않음
- 다중 인스턴스 cache 충돌: authoritative state와 revision이 Postgres에 있어 없음

## 최종 결과

Task #198은 기존 domain-specific 구조를 유지하면서 Event·Competition Realtime의 재연결 복구와 publication 책임을 최소 변경으로 정리했다. Postgres SOT, service-role/CAS 쓰기, polling fallback, 무상태 Next.js 원칙을 보존했고, 추측에 기반한 범용 framework와 조건부 보강은 제외했다.
