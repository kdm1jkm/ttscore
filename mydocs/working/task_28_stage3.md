# 단계 보고서

GitHub Issue: [#28](https://github.com/kdm1jkm/ttscore/issues/28)
구현계획서: [`task_28_impl.md`](../plans/task_28_impl.md)
Stage: 3

## 단계 목적

경기방을 대회의 독립 실행 단위로 확장할 수 있도록 방식과 소유권을 모델링하고, 컴파일된 DSL 중간 표현을 결정적인 경기방 생성 계획으로 변환한다. 기존 경기방 문서는 v1~v3 읽기 호환을 유지하면서 최신 쓰기를 v4로 통일하고, single-elimination의 대진·부전승·승자 진출을 순수 도메인 규칙으로 검증한다.

## 산출물

| 파일 | 변경 요약 |
|---|---|
| `src/domain/room-tournament.ts` | 2의 거듭제곱 슬롯, 안정적인 경기 키, 부전승, 라운드별 승자 진출과 완료를 제공하는 single-elimination 도메인 규칙을 추가했다. |
| `src/domain/competition-room-plan.ts` | 컴파일된 IR을 부모보다 자식이 먼저 생성되는 결정적 경기방 계획으로 변환하고, 대회 소유권 스냅샷과 부모 관계를 검증한다. |
| `src/domain/room-document.ts`, `src/domain/room-document-codec.ts` | `scheduleKind`, 불변 소유권, 대진 상태를 최신 문서와 v4 메타데이터로 추가하고 v1~v3 레거시 문서의 읽기를 유지했다. |
| `src/server/room-application-service.ts`, `src/server/room-snapshot-projector.ts` | round-robin과 single-elimination 경기방 생성·진행, 안정적인 경기 ID, CAS 재시도, 최소 대회 메타데이터 투영을 구현했다. 경기방 계층은 대회 저장소나 서버 자료에 직접 접근하지 않는다. |
| `src/domain/room-events.ts`, `src/domain/room-types.ts`, `src/app/r/[roomCode]/_live/room-live-model.ts` | 방식·대진 진행 이벤트와 클라이언트 실시간 갱신 모델을 연결했다. |
| `src/server/data/supabase.ts`, `supabase/schema.sql`, `supabase/migrations/20260719120000_add_room_tournament_ownership.sql` | typed 방식·소유권 컬럼, 불변 소유권 트리거, 대회 FK, 최신 RPC 계약과 점진적 마이그레이션을 추가했다. |
| `tests/room-tournament.test.ts`, `tests/competition-room-plan.test.ts` 및 기존 경기방·스키마 테스트 | 대진 규칙, IR 계획, 문서 호환성, 저장 경계, RLS/RPC 계약을 검증하도록 테스트를 확장했다. |
| `scripts/verify-local-supabase.mjs` | v4 컬럼·RPC 계약과 레거시 준비·재적용 검증을 실제 로컬 Supabase에 반영했다. |

## 본문 변경 정도 / 본문 무손실 여부

코드 작업이다. 기존 v1~v3 저장 문서는 읽기 전용으로 해석되며 첫 변경 시 v4로 승격된다. 최신 저장은 typed 메타데이터와 JSONB를 분리하고, 알 수 없는 기존 필드와 UUID 기반 참가자·경기 의미를 보존한다. round-robin의 기존 동작과 이벤트 호환성도 유지했다.

## 검증 결과

실행 명령:

```bash
node --env-file-if-exists=.env --test tests/room-tournament.test.ts tests/competition-room-plan.test.ts tests/competition-dsl-compiler.test.ts tests/room-document.test.ts tests/room-application-service.test.ts tests/room-events.test.ts tests/room-realtime-mutations.test.ts tests/supabase-schema.test.ts tests/architecture-boundaries.test.ts
node_modules\\.bin\\tsc --noEmit
pnpm lint
node_modules\\.bin\\biome check . --max-diagnostics=200
git diff --check
pnpm supabase:verify -- -p ttscore-supabase-28
pnpm supabase:down -- -p ttscore-supabase-28
```

결과:

- OK — 지정 테스트 70개 통과, 실패 0개.
- OK — TypeScript `--noEmit` 통과.
- OK — `pnpm lint`와 Biome 직접 검사가 모두 통과했다.
- OK — `git diff --check` 통과.
- OK — 실제 로컬 Supabase에서 v1 읽기 호환·v4 단일 쓰기·안정적인 UUID·unknown 필드 보존·CAS 재시도, 행사·대회 원자 생성·불변 소유권·부모 멤버십·IDOR 경계, Broadcast·익명 인증·수신 전용 Realtime 검증이 통과했다.
- OK — 검증 완료 후 `ttscore-supabase-28` 컨테이너와 네트워크를 종료했다.

## 잔여 위험

- 경기방 서비스는 소유권 스냅샷의 형식과 불변성은 검증하지만, 대회 저장소를 조회하거나 대회의 참가자·하위 경기방을 생성하지 않는다. 대회 존재 확인과 전체 생성의 원자성은 다음 단계 범위다.
- 현재 계획은 결정적인 IR→경기방 계획과 경기방 내부 대진 실행까지이며, 행사·대회 화면과 대회 전체 집계·다음 대회 생성은 아직 구현하지 않았다.
- 대회 보기 URL은 스냅샷에 최소 메타데이터로만 노출되며, 실제 대회 라우트는 후속 단계에서 연결해야 한다.

## 다음 단계 영향

- Stage 4는 이 계획을 입력으로 대회 소유 경기방들을 원자적으로 생성하고, 선언된 참가자 선택 규칙을 실행하며, 각 경기방 결과를 수집해야 한다.
- 부모 대회와 행사 사이의 링크·메타데이터만 노출하고 하위 경기방이 상위 저장소에 접근하지 않는 경계를 유지해야 한다.
- 경기방 생성 재시도와 결과 집계는 CAS·멱등 키·불변 소유권을 함께 사용해야 한다.

## 승인 요청

- Stage 3 산출물과 검증 결과를 승인하면 Stage 4로 진행한다.
