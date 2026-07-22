# Task #28 Stage 2 완료 보고서

GitHub Issue: [#28](https://github.com/kdm1jkm/ttscore/issues/28)
구현계획서: [`task_28_impl.md`](../plans/task_28_impl.md)
Stage: 2

## 단계 목적

Stage 1의 Competition DSL을 신뢰할 수 있는 Event·Competition 저장 경계에 연결했다. Event와 Competition은 각각 standalone으로 만들 수 있고, Event 편집 링크로 새 Competition을 만들 때만 `event_owned`가 된다. 생성 후 소유 관계·부모 membership·attach·detach·reparent를 application, RPC, DB 제약에서 변경할 수 없도록 했다.

EventDocument에는 하위 Competition의 ID, view code, 이름 snapshot과 순서만 저장한다. CompetitionDocument는 draft 또는 서버가 다시 검증한 compiled DSL·canonical JSON·IR·hash union만 저장하며, 브라우저가 보낸 IR·hash를 신뢰하지 않는다.

## 산출물

| 파일 | 변경 요약 |
|---|---|
| `src/domain/resource-ownership.ts` | Event·Competition·Room ownership schema, 이름·ID·공유 코드 상한, immutable ownership 검사 |
| `src/domain/event-types.ts`, `src/domain/event-document.ts` | EventDocument v1 및 Competition link snapshot 계약, 중복 link·순서 검증, document re-export 경계 |
| `src/domain/event-events.ts` | Event 이름·Competition 추가·순서 변경의 strict change 계약 |
| `src/domain/competition-types.ts`, `src/domain/competition-document.ts` | Competition draft/compiled document union, canonical DSL·IR 재검증, document re-export 경계 |
| `src/domain/competition-events.ts` | Competition 이름·DSL draft·compiled 변경의 strict change 계약 |
| `src/server/event-document-store.ts` | Event 저장 port, access mode·revision conflict 및 Event-owned 원자 생성 port |
| `src/server/competition-document-store.ts` | Competition 저장 port, access mode·revision conflict 계약 |
| `src/server/event-application-service.ts` | Event 생성·읽기·이름 변경·순서 변경, edit/view 분리와 CAS 처리 |
| `src/server/competition-application-service.ts` | standalone/Event-owned Competition 생성, DSL draft 저장·서버 compile·이름 변경, IDOR·CAS 처리 |
| `src/server/data/supabase.ts` | 새 aggregate 저장 adapter, service-role RPC 호출, typed change parsing, conflict 변환 |
| `supabase/schema.sql` | Event·Competition 테이블·access code·RLS·owner trigger·FK RESTRICT·service-role RPC·private Realtime topic |
| `supabase/migrations/20260719090000_add_event_competition_storage.sql` | 기존 migration 경로에도 Event·Competition 저장·권한·불변성·RPC를 반영 |
| `scripts/verify-local-supabase.mjs` | 원자 생성, owner mutation, attach/detach, parent membership, rename, parent delete와 기존 Room 통합 검증 |
| `tests/aggregate-ownership.test.ts` | standalone과 event_owned ownership 구분·불변 검증 |
| `tests/event-document.test.ts` | Event link-only document와 상위 상태·전체 데이터 차단 검증 |
| `tests/competition-document.test.ts` | draft/compiled union, 위조 canonical JSON·IR 차단 검증 |
| `tests/event-application-service.test.ts` | Event access mode, 이름 변경, CAS 검증 |
| `tests/competition-application-service.test.ts` | standalone compile, Event-owned 생성, view code·IDOR 차단 검증 |
| `tests/aggregate-test-stores.ts` | application service 테스트용 Event·Competition 저장 double |
| `tests/supabase-schema.test.ts`, `tests/supabase-migrations.test.ts` | snapshot·migration의 RLS·service-role RPC·owner immutable·membership·Realtime 정적 계약 검증 |

## 본문 변경 정도 / 본문 무손실 여부

기존 Room document·Room application 동작은 보존했다. `src/server/data/supabase.ts`의 기존 Room adapter와 `supabase/schema.sql`의 기존 Room RPC·Realtime 계약은 유지하고, Event·Competition 저장 경계를 추가했다.

Event-owned Competition 생성은 Event revision 확인, Event link 추가, Competition 및 두 access code 생성을 하나의 DB RPC에서 수행한다. 별도의 attach API나 ownership 변경 API는 추가하지 않았다. Event child link는 기존 링크의 순서 변경만 허용하며, 직접 RPC 호출로 새 link를 주입하거나 기존 link를 제거할 수 없다.

문서 산출물은 신규 단계 보고서만 추가했다. 기존 공식 문서의 내용을 재작성하거나 삭제하지 않았다.

## 검증 결과

실행 명령:

```powershell
node_modules\.bin\tsc --noEmit
node_modules\.bin\biome check .
node --test tests/*.test.ts
node --test tests/supabase-schema.test.ts tests/architecture-boundaries.test.ts
pnpm env:local
pnpm supabase:up
pnpm supabase:verify
pnpm supabase:down
git diff --check
```

결과:

- OK — TypeScript 검사 통과.
- OK — Biome 231개 파일 검사 통과.
- OK — 전체 테스트 248개 통과, 실패·취소·skip 없음.
- OK — Stage 2 신규 application/domain 테스트 9개 통과.
- OK — schema·architecture 정적 테스트 통과. 신규 테이블 RLS, service-role 전용 RPC, owner trigger, parent FK RESTRICT, private receive-only topic을 확인했다.
- OK — 로컬 Supabase 통합 검증 통과. Event·Competition 원자 생성, 소유권 변경 차단, attach/detach 차단, Event-owned Competition rename 후 parent membership 유지, child가 있는 Event 삭제 차단, 기존 Room JSONB·CAS·Realtime·anonymous auth 검증을 확인했다.
- OK — 검증 완료 후 Supabase 컨테이너를 종료했다.
- OK — `git diff --check` 경고 없음.

## 잔여 위험

- Event·Competition route와 Server Action은 다음 Stage 이후 산출물이다. 따라서 request/IP 기반 생성 rate limit 연결은 아직 UI/API 진입점에 묶지 않았고, 현재 Stage에서는 RPC를 service role 전용으로 제한했다. Stage 6 route 구현 시 기존 `consume_rate_limit` 경계를 Event·Competition 생성에도 연결해야 한다.
- Competition 내부 Room 생성·참가 배정·결과 취합과 Room의 `competition_owned` 저장 계약은 Stage 3~4에서 구현한다. 현재 Stage의 CompetitionDocument는 DSL 저장과 compile 검증까지만 담당한다.
- Event summary projection과 관련 없는 Competition 묶음 화면은 Stage 5에서 구현한다. 현재 EventDocument는 link snapshot과 순서만 제공한다.

## 다음 단계 영향

- Stage 3은 이 Stage의 `competition_owned` ownership 타입과 저장 port를 사용해 모든 내부 Room node가 동일 Competition을 owner로 갖도록 확장해야 한다.
- Stage 3의 Room document는 parent의 전체 document를 복제하지 않고 Competition 이름·view link snapshot만 저장해야 한다.
- Stage 4의 원자 Room 생성은 Competition revision·node key·access mode를 함께 검증하고, 현재 Event·Competition ownership trigger와 FK 정책을 우회하지 않아야 한다.
- Stage 5의 Event summary는 EventDocument의 link snapshot과 독립적으로 투영하며, Competition 변경이 Event revision을 갱신하지 않는 경계를 유지해야 한다.

## 승인 요청

- Stage 2 산출물과 검증 결과를 승인하면 Stage 3 경기방 방식과 compiled 구조 생성으로 진행한다.
