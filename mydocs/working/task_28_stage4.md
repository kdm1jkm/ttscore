# 단계 보고서

GitHub Issue: [#28](https://github.com/kdm1jkm/ttscore/issues/28)
구현계획서: [`task_28_impl.md`](../plans/task_28_impl.md)
Stage: 4

## 단계 목적

compiled DSL의 child-first IR을 실행 가능한 Competition runtime tree로 고정하고, 참가 엔트리를 leaf 경기방에 결정적으로 배정했다. Competition 소유 경기방을 revision·node key 기준으로 원자 생성하고, 완료된 child 경기방 결과를 검증해 parent 경기방을 한 번만 생성하도록 결과 취합·멱등성·동시성 경계를 구현했다.

## 산출물

| 파일 | 변경 요약 |
|---|---|
| `src/domain/competition-tree.ts` | compiled IR을 immutable parent·children·node 상태·Room link를 가진 runtime tree로 만들고, runtime과 IR의 일치 여부를 검증한다. |
| `src/domain/competition-advancement.ts` | 참가자 selector 해석, leaf 배정, round-robin·single-elimination 결과 산출, child→parent 진출, 동일 revision 멱등성과 결과 정정 충돌을 구현했다. |
| `src/domain/competition-types.ts`, `src/domain/competition-events.ts` | Competition entries·runtime 저장 계약과 entries 변경·runtime advancement 이벤트를 추가하고 기존 draft/compiled 문서의 entries 기본값을 유지했다. |
| `src/server/competition-application-service.ts` | 실행 시작, Competition-owned Room 생성, child 결과 취합, parent 생성, owner·membership·revision 검증과 CAS 재시도를 연결했다. 실행 시작 후 DSL과 내부 edge 수정은 거부한다. |
| `src/server/room-application-service.ts`, `src/server/room-document-store.ts` | Competition-owned Room 생성 입력과 node key를 포함한 저장 포트를 추가하고, 기존 Room 생성 규칙으로 참가자·설정·소유권 스냅샷을 만든다. |
| `src/server/competition-document-store.ts`, `src/server/data/supabase.ts` | Competition revision과 Room·access code를 한 번에 저장하는 runtime RPC 포트와 adapter를 추가하고 access code 충돌을 재시도 가능한 오류로 매핑했다. |
| `supabase/schema.sql`, `supabase/migrations/20260720100000_add_competition_runtime.sql` | service-role 전용 runtime Room 원자 생성 RPC, revision lock, Competition ownership 검증, node key 중복 방지, Broadcast payload를 추가했다. |
| `scripts/verify-local-supabase.mjs` | 실제 로컬 Supabase에서 runtime Room 원자 생성·stale revision 멱등성·부분 실패 rollback을 검증한다. |
| `tests/competition-tree.test.ts`, `tests/competition-advancement.test.ts`, 기존 Competition·Room·schema 테스트 | runtime tree, selector·결과 취합, 중복 replay, DSL lock, 원자성·RLS·RPC 계약을 검증하도록 테스트를 확장했다. |

## 본문 변경 정도 / 본문 무손실 여부

코드 작업이다. 기존 Competition draft와 compiled 문서는 `entries`가 없으면 빈 배열로 읽으며 기존 Room v1~v3 읽기 호환과 v4 단일 쓰기 계약을 유지한다. runtime은 compiled Competition에만 추가되고, Competition-owned Room에는 Competition ID·view code·이름 snapshot만 저장한다. Room 서비스는 Competition 문서나 다른 Room 데이터를 조회하지 않는다. SQL runtime RPC는 service role에서만 실행할 수 있고, 애플리케이션 서비스가 DSL·소유권·멤버십·Room revision을 먼저 검증한다.

## 검증 결과

실행 명령:

```bash
node --env-file-if-exists=.env --test tests/competition-tree.test.ts tests/competition-advancement.test.ts tests/competition-room-plan.test.ts tests/competition-application-service.test.ts tests/room-application-service.test.ts tests/supabase-schema.test.ts tests/architecture-boundaries.test.ts
node --env-file-if-exists=.env --test tests/*.test.ts
node_modules\\.bin\\tsc --noEmit
pnpm lint
node_modules\\.bin\\biome check . --max-diagnostics=200
node --check scripts/verify-local-supabase.mjs
pnpm supabase:up -- -p ttscore-supabase-28
pnpm supabase:verify -- -p ttscore-supabase-28
pnpm supabase:down -- -p ttscore-supabase-28
git diff --check
```

결과:

- OK — Stage 4 지정 테스트 51개 통과, 실패 0개.
- OK — 전체 테스트 346개 통과, 실패 0개.
- OK — TypeScript `--noEmit`, `pnpm lint`, Biome, 검증 스크립트 구문 검사와 `git diff --check`가 통과했다.
- OK — 실제 로컬 Supabase에서 Event·Competition 원자 생성, 불변 ownership, parent membership, IDOR 경계, runtime Room 원자 생성, stale revision 멱등성, 부분 실패 rollback, Broadcast·익명 인증·수신 전용 Realtime 검증이 통과했다.
- OK — 검증 후 `ttscore-supabase-28` 컨테이너와 네트워크를 종료했다.
- 참고 — `pnpm env:local`은 기존 `.env.local`이 있어 새 파일을 생성하지 않았고, 기존 환경 설정으로 통합 검증을 수행했다. 기존 환경 파일은 보존했다.

## 잔여 위험

- Competition runtime 실행·결과 취합은 서버 서비스와 저장소 계약까지 구현했으며, Event 묶음의 summary projection과 운영 UI·라우트는 다음 Stage 범위다.
- 생성된 Competition-owned Room은 기존 Room 생성 흐름의 setup 상태와 참가자·설정을 사용한다. 실제 운영 화면에서 각 Room 결과를 입력하고 실시간으로 Competition 현황에 반영하는 사용자 흐름은 후속 Stage에서 연결한다.
- service-role RPC는 검증된 서버 payload를 신뢰하는 경계다. 익명·일반 authenticated client에는 RPC 실행 권한을 부여하지 않았고, 외부 입력은 애플리케이션 서비스의 schema·IR·ownership 검증을 통과해야 한다.

## 다음 단계 영향

- Stage 5는 Event-owned Competition을 생성·표시 순서로 관리하고, 관련 없는 Competition을 섞지 않는 batch summary projection과 Event revision 비전파를 구현한다.
- Stage 5는 Competition runtime 전체 문서·참가자·점수 대신 이름, 구조 유형, 진행 상태와 주의 상태만 Event에 투영하고, Event와 Competition의 독립 revision·권한·Realtime 경계를 유지해야 한다.
- Stage 6은 이 runtime과 summary를 `/e`, `/c` 화면, DSL 편집·template·prompt·검증 UI와 연결한다.

## 승인 요청

- Stage 4 산출물과 검증 결과를 승인하면 Stage 5로 진행한다.
