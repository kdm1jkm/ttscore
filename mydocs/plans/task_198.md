# Event·Competition Realtime 재연결 복구와 발행 계약 정합성 보강 수행계획서

GitHub Issue: [#198](https://github.com/kdm1jkm/ttscore/issues/198)

## 목적

Event·Competition 화면의 Supabase private Broadcast 구독이 실패하거나 다시 연결되는 상황에서도 Postgres의 최신 상태로 안정적으로 수렴하도록 bounded resubscription과 구독 성공 시점의 DB 기반 snapshot refresh를 도입한다.

SQL과 애플리케이션 publisher에 나뉜 Realtime 발행 계약은 테스트로 실제 호출 경로와 실패 의미론을 확인한 뒤 event name, payload, owner를 하나로 정리한다. 기존 Server Action → Application Service → service-role Store → CAS RPC 쓰기 경로, Postgres 단일 진실 원천, 무상태 Next.js 구조는 유지한다.

## 배경

Event·Competition은 [기존 Task #163](https://github.com/kdm1jkm/ttscore/issues/163)에서 client Realtime subscription과 snapshot refresh를 도입하고, [Task #169](https://github.com/kdm1jkm/ttscore/issues/169)에서 stale fallback polling을 추가했다. 현재 구현은 subscription 실패 상태를 진단하지만 Room과 같은 bounded resubscription은 수행하지 않으며, 초기 Server Component 조회와 client subscription 사이 또는 연결 단절 중 누락된 변경은 다음 polling까지 기다려야 한다.

또한 SQL mutation 경로와 Server Action publisher가 서로 다른 event name과 payload를 사용하므로, 한 mutation의 실제 발행 owner와 DB commit/Broadcast 실패 의미론을 행동 테스트로 고정한 뒤 중복 또는 비활성 경로를 정리할 필요가 있다. Realtime RLS, 익명 token 만료, Event snapshot query fanout은 가능성만으로 변경하지 않고 실제 재현과 측정 결과를 변경 조건으로 삼는다.

## 범위

### 포함

- Event·Competition Realtime channel의 generation 기반 수명주기와 bounded resubscription
- 매 `SUBSCRIBED` 시 Postgres SOT를 다시 읽는 snapshot refresh
- 초기 조회·구독 경쟁 조건, reconnect, Strict Mode, 빠른 route 전환, 두 탭 동기화 검증
- SQL과 애플리케이션 publisher의 event name, payload, owner, 실패 의미론 검증과 단일 계약 정리
- Broadcast 실패와 성공한 DB commit의 독립성 유지
- polling 기반 최종 복구 유지
- 두 익명 세션을 이용한 foreign-topic 접근 여부 검증
- 익명 token 만료·재인증과 Event snapshot query fanout의 증거 수집
- secret을 포함하지 않는 Realtime diagnostics
- 관련 테스트, migration이 필요한 경우의 schema 변경, 아키텍처 문서, 단계 및 최종 보고서

### 제외

- 범용 repository, event bus, CQRS 또는 범용 entity 계층
- renderer registry 또는 범용 Realtime envelope 프레임워크
- Realtime replay, transactional outbox, 분산 cache
- durable idempotency receipt
- JSONB 부분 patch RPC
- Event·Competition data delta 또는 editor-only provisional channel
- Room provisional/authoritative/rejected 프로토콜의 전면 변경
- 실패가 재현되지 않은 RLS, auth, schema, refresh coalescing 또는 query batching 변경
- sticky session이나 Next.js 프로세스 메모리 기반 사용자 상태

## 설계 방향

- Postgres를 최종 데이터 기준으로 유지하고 Realtime은 변경 알림으로만 사용한다.
- Event·Competition은 invalidation event와 DB snapshot refresh 조합을 유지한다. Room의 data event 프로토콜을 복제하지 않는다.
- Room의 generation/retry 개념을 참고하되 먼저 Event·Competition 경계에 국소 적용하고, 재사용이 실제로 확인되기 전에는 공통 프레임워크로 추출하지 않는다.
- `SUBSCRIBED`마다 DB-backed refresh를 실행해 초기 조회·구독 사이 및 reconnect 중 누락 가능성을 닫는다. 기존 polling은 silent loss와 retry exhaustion을 위한 최종 fallback으로 유지한다.
- SQL과 애플리케이션 publisher 중 어느 쪽이 owner인지 미리 정하지 않는다. 테스트로 실제 호출, transaction 경계, payload 호환성, Broadcast 실패 의미론을 확인한 뒤 하나를 선택한다.
- refresh coalescing은 burst 또는 느린 refresh에서 최신 revision 누락을 재현한 경우에만 highest-notified-revision 기반으로 변경하고 bounded escape를 둔다.
- Realtime RLS는 두 익명 세션의 foreign-topic 수신과 문서상 confidentiality 의도를 함께 확인한 경우에만 resource-aware capability 또는 claim으로 보강한다.
- 익명 auth 설정은 token 만료·reconnect 실패를 재현한 경우에만 변경한다.
- Event snapshot query는 실제 query 수와 대표 데이터의 fanout을 측정한 경우에만 기존 Store 경계 안에서 batch read를 검토한다.
- 기존 Zod parser, resource별 renderer, CAS/revision, service-role 쓰기 경계를 유지한다. schema version과 outbox는 추가하지 않는다.

## 문서 위치 판단

| 파일 | 분류 | 대상 독자 | 선택 위치 | 대안 위치 | 선택 이유 |
|---|---|---|---|---|---|
| `docs/architecture.md` | 공식 아키텍처 문서 | 사용자·기여자·에이전트 | `docs/architecture.md` | `mydocs/tech/task_198_realtime.md` | 저장소가 이미 공식 아키텍처 기준으로 채택한 문서이며, 최종 Realtime 계약과 무상태 확장 원칙을 외부 독자도 확인해야 한다. 실제 설계 결정이 확정된 경우에만 필요한 부분을 수정한다. |
| `mydocs/plans/task_198.md` | 작업 산출물 | 내부 작업자·에이전트 | `mydocs/plans/` | `docs/` | 수행 범위와 승인 근거는 공식 제품 문서가 아니라 Issue 단위 작업 기억이다. |
| `mydocs/plans/task_198_impl.md` | 작업 산출물 | 내부 작업자·에이전트 | `mydocs/plans/` | `docs/` | 승인된 수행계획을 단계별 구현 항목으로 구체화하는 내부 산출물이다. |
| `mydocs/working/task_198_stage{N}.md` | 단계 보고서 | 내부 작업자·에이전트 | `mydocs/working/` | `docs/` | 단계별 구현·검증·승인 근거를 보존한다. |
| `mydocs/report/task_198_report.md` | 최종 보고서 | 내부 작업자·에이전트 | `mydocs/report/` | `docs/` | Issue 단위 결과와 검증 증거를 장기 보관한다. |

## 예상 변경 파일

신규:

- `mydocs/plans/task_198.md`
- `mydocs/plans/task_198_impl.md`
- `mydocs/working/task_198_stage{N}.md`
- `mydocs/report/task_198_report.md`
- `supabase/migrations/{timestamp}_*.sql` — publication 또는 RLS 변경 필요성이 검증된 경우에만 생성
- 필요한 경우 Event·Competition Realtime lifecycle/local Supabase 행동 테스트 파일

수정:

- `src/app/_resources/event-competition-realtime.tsx`
- `src/domain/event/competition-realtime.ts`
- `src/app/_actions/event/actions.ts` — publication owner 결정에 따라 필요한 경우
- `src/app/_actions/competition/actions.ts` — publication owner 결정에 따라 필요한 경우
- `src/server/data/realtime/event-competition-publisher.ts` — publication owner 결정에 따라 필요한 경우
- `supabase/schema.sql` — migration 필요성이 검증된 경우에만
- 관련 `tests/domain/event/`, `tests/integration/supabase/`, `tests/ui/` 테스트
- `docs/architecture.md` — 최종 계약과 실제 구현을 필요한 범위에서 반영

이번 task 산출물:

- `mydocs/plans/task_198.md`
- `mydocs/plans/task_198_impl.md`
- `mydocs/working/task_198_stage{N}.md`
- `mydocs/report/task_198_report.md`

## 잠정 단계

- **Stage 1 — Realtime 계약과 위험의 행동 검증**
  - publication name/payload/owner, DB commit과 Broadcast 실패 독립성, subscription lifecycle, foreign-topic, token expiry, query fanout을 테스트와 계측으로 고정한다.
  - 변경 여부를 결정하는 각 gate의 재현 결과와 제외 항목을 기록한다.
- **Stage 2 — Event·Competition bounded resubscription과 DB 복구**
  - generation 기반 cleanup, bounded retry, `SUBSCRIBED` refresh를 최소 구현한다.
  - Strict Mode, 빠른 route 전환, stale callback, retry exhaustion, polling fallback을 검증한다.
- **Stage 3 — Publication 계약 단일화**
  - Stage 1에서 승인된 owner와 실패 의미론에 따라 event name과 payload를 정렬하고 비소유 경로를 제거한다.
  - SQL 변경이 실제로 필요한 경우에만 timestamped migration과 schema 변경을 포함한다.
- **Stage 4 — 증거가 확인된 보안·인증·조회 보강**
  - foreign-topic 접근, token expiry, refresh coalescing, query fanout 중 실패 또는 병목이 재현된 항목만 최소 수정한다.
  - 재현되지 않은 항목은 변경하지 않고 근거와 남은 위험을 보고한다.
- **Stage 5 — 통합 검증과 문서 정합성**
  - 전체 lint·테스트·build와 브라우저 수동 시나리오를 검증한다.
  - `docs/architecture.md`, 단계 보고서, 최종 결과보고서를 실제 결정과 결과에 맞춘다.

## 검증 계획

### 단계별 검증

- Stage 1
  - Event·Competition publication 및 lifecycle 관련 targeted tests
  - local Supabase를 이용한 두 익명 세션 foreign-topic 검증
  - token expiry 및 query-count 계측 결과 검토
  - fixed sleep 없이 정확한 event/state 신호와 bounded timeout 사용 확인
- Stage 2
  - Event·Competition Realtime lifecycle targeted tests
  - Strict Mode, navigation, stale generation, bounded retry, `SUBSCRIBED` refresh 테스트
  - 변경 파일 LSP diagnostics
  - `pnpm lint`
- Stage 3
  - publication contract와 한 mutation당 단일 발행 검증
  - DB commit/Broadcast 실패 독립성 검증
  - migration이 있는 경우 local Supabase 적용·schema·publication 테스트
  - 변경 파일 LSP diagnostics
- Stage 4
  - 실제 변경된 항목에 해당하는 RLS/auth/coalescing/query 테스트
  - 정상 topic/view/edit positive test와 foreign-topic negative test
  - secret이 diagnostics에 포함되지 않는지 검토
- Stage 5
  - `pnpm lint`
  - `pnpm test`
  - `pnpm build`
  - Issue #198 검증 포트 `10198`에서 `pnpm start -p 10198` 실행 및 HTTP 확인
  - 정상 Event·Competition 갱신, disconnect/reconnect, 빠른 화면 전환, 두 탭, Broadcast 실패 후 polling 수렴 수동 검증
  - 검증 후 Next.js 및 local Supabase 프로세스 종료 확인

### 통합 검증

- Event·Competition 구독 실패 후 bounded resubscription이 수행되고 매 `SUBSCRIBED`마다 DB-backed refresh가 실행된다.
- Strict Mode와 빠른 route 전환에서 중복 channel, stale callback, 무한 retry가 발생하지 않는다.
- 한 mutation의 publication owner와 event envelope가 하나로 정리된다.
- Broadcast 실패가 성공한 DB commit을 rollback하지 않으며 polling으로 최신 revision에 수렴한다.
- RLS·auth·coalescing·batching은 실패 또는 병목이 재현된 경우에만 변경된다.
- Next.js 서버는 사용자별 상태, subscriber 목록, event queue를 프로세스 메모리에 보관하지 않는다.
- `git status --short`가 PR 준비 전 빈 출력이다.
- `git diff --check`가 경고 없이 통과한다.

## 리스크

- **Publication 계약 정리 중 갱신 중단**: publisher/subscriber 계약 테스트와 실제 발행 횟수를 먼저 고정하고 event name·payload를 정렬한 뒤 비소유 경로를 제거한다.
- **Strict Mode 및 navigation 중 channel 중복**: generation 기반 callback 무효화와 deterministic cleanup 테스트를 적용한다.
- **Reconnect refresh 폭주**: resource와 revision 기준으로 coalescing 필요성을 테스트하고, 재현된 경우에만 bounded 정책을 추가한다.
- **RLS 강화로 정상 링크 차단**: 두 익명 세션의 positive/negative local Supabase 테스트와 confidentiality 의도 확인을 선행한다.
- **Auth 설정의 불필요한 확대**: token expiry 실패를 재현하기 전에는 설정을 변경하지 않는다.
- **Query batching의 조기 최적화**: representative Event의 query fanout을 측정해 병목이 증명된 경우에만 적용한다.
- **관측 로그의 secret 노출**: JWT, Authorization header, service-role key, access code, 전체 payload는 diagnostics와 로그에서 제외한다.
- **범용화로 인한 범위 확대**: 기존 resource별 Store, Zod parser, CAS 서비스 경계를 유지하고 실제 반복이 확인되기 전에는 공통 프레임워크를 만들지 않는다.

## 승인 요청 사항

- Postgres SOT, service-role/CAS 쓰기, 무상태 Next.js, polling fallback을 유지하는 설계 방향
- Event·Competition에 bounded resubscription과 매 `SUBSCRIBED` DB refresh를 국소 적용하는 방향
- publication owner를 미리 정하지 않고 행동 테스트 후 단일화하는 결정 절차
- RLS, auth, refresh coalescing, query batching을 재현·측정 결과가 있을 때만 변경하는 범위
- 5개 잠정 단계와 예상 문서 위치
- 범용 repository/event bus/CQRS/renderer/replay/outbox/idempotency를 제외하는 범위

승인되면 `task_198_impl.md`에서 단계별 산출물, 테스트 우선 순서, 검증 명령, 커밋 메시지를 구체화한다.
