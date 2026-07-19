# 수행계획서

GitHub Issue: [#118](https://github.com/kdm1jkm/ttscore/issues/118)

## 목적

실 서버에서 `realtime.messages`의 현재 `inserted_at` 값을 수용할 파티션을 찾지 못해 경기방 생성·수정이 실패하는 원인을 확인하고, 운영 저장 경로와 Realtime Broadcast를 복구한다. 동일한 파티션 경계 누락이 다시 발생하지 않도록 저장소가 관리하는 검증 또는 운영 절차도 보완한다.

이번 task는 데이터베이스 오류를 애플리케이션에서 숨기는 방식보다, `replace_room_document`의 원자적 저장 계약을 유지하면서 파티션 관리 주체와 배포 경계를 명확히 하는 방향으로 진행한다.

## 배경

실 서버의 Next.js 16.2.10에서 경기방 저장 시 다음 오류가 반복되었다.

- PostgreSQL code: `23514`
- partition key: `inserted_at = 2026-07-19 05:12:55.063688`
- message: `no partition of relation "messages" found for row`

현재 `replace_room_document`는 `public.rooms`를 갱신한 뒤 `realtime.messages`에 `room:changed` Broadcast를 삽입한다. `realtime.messages`에 해당 시각 범위의 파티션이 없으면 Broadcast 삽입이 실패하고, 같은 트랜잭션의 경기방 저장도 함께 롤백된다. 관련 계약은 [supabase/schema.sql](../../supabase/schema.sql), [Atomic room broadcast 마이그레이션](../../supabase/migrations/20260717144142_add_atomic_room_broadcast.sql), [Room typed metadata 마이그레이션](../../supabase/migrations/20260718094426_add_room_typed_metadata.sql)에 있다.

## 범위

### 포함

- 운영 `realtime.messages`의 파티션 범위, 생성·보존 정책, 관리 주체를 읽기 전용으로 확인
- 운영 migration 이력과 저장소의 Supabase schema·migration 계약 대조
- 원인이 저장소 관리 대상이면 최소한의 migration, 로컬 초기화, 검증 테스트 중 필요한 항목만 수정
- 원인이 호스팅 Supabase 관리 영역이면 지원되는 운영 조치와 배포 후 검증 절차를 확정하고 저장소 변경 필요성을 판정
- 경기방 저장 성공과 private `room:changed` Broadcast 수신을 검증하는 회귀·스모크 테스트 보완
- 운영 적용 전후의 migration, 파티션 범위, 경기방 저장 상태 기록

### 제외

- Realtime 아키텍처 전면 개편
- Broadcast 오류를 무시하거나 경기방 저장과 분리해 데이터베이스 오류를 숨기는 변경
- 이번 오류와 무관한 UI·도메인 기능 변경
- 원인 확인 없이 운영 데이터 삭제, 파티션 detach 또는 과거 데이터 정리
- 직접적인 원인과 관계없는 Next.js·Supabase 버전 업그레이드
- 승인 없이 운영 SQL Editor에서 임의 SQL 실행 또는 migration 이력 repair

## 설계 방향

- 먼저 운영 `realtime.messages`의 실제 partition bound와 파티션 생성 주체를 확인해, Supabase 관리 테이블인지 저장소가 통제하는 self-hosted/local 구성인지 분리한다.
- 운영 관리 영역의 문제라면 저장소 migration으로 관리 테이블을 임의 변경하지 않고, 지원되는 운영 조치와 재발 감지 검증을 기록한다.
- 저장소가 관리하는 구성의 문제라면 기존 `supabase/migrations/`와 `supabase/schema.sql`의 forward-only·expand-contract 규칙을 따르고, 예상하지 못한 schema drift가 있으면 중단한다.
- `replace_room_document`의 `security definer`, private topic, 원자적 room update/Broadcast 계약은 유지한다. 애플리케이션에서 Broadcast 실패를 삼키는 fallback은 기본 대안으로 채택하지 않는다.
- 운영 적용은 백업·복구 가능 상태, 대상 프로젝트, migration 목록, dry-run을 확인하고 별도 적용 승인을 받은 뒤 수행한다.
- Next.js 검증 port는 Issue #118 기준 `10000 + 118 = 10118`로 고정한다. 개발 서버와 production `start` 서버 모두 다른 port로 임의 변경하지 않는다.

## 문서 위치 판단

현재는 제품·사용자·기여자·외부 통합·API·아키텍처 문서 변경을 계획하지 않는다. Incident-specific 판단과 결과는 이 task의 계획·단계 보고·최종 보고에 남기며, 재사용 가능한 배포 절차를 새로 확정해야 하는 경우에만 별도 승인 후 [docs/deployment.md](../../docs/deployment.md)를 수정한다.

| 파일 | 분류 | 대상 독자 | 선택 위치 | 대안 위치 | 선택 이유 |
|---|---|---|---|---|---|
| `mydocs/plans/task_118.md` 및 단계·최종 보고서 | 작업 산출물 | 내부 작업자·작업지시자 | `mydocs/` | `docs/` | Issue #118의 조사·승인·검증 기록이며 공식 제품 문서가 아님 |
| 해당 없음 | 공식 문서 | 해당 없음 | 해당 없음 | `docs/deployment.md` | 현재는 기존 배포 절차의 적용 여부를 조사하는 단계이며 공식 절차 변경은 범위에 확정하지 않음 |

## 예상 변경 파일

조사 결과에 따라 실제 필요한 파일만 변경한다.

신규:

- `mydocs/plans/task_118.md`
- 필요 시 `supabase/migrations/{timestamp}_*.sql`
- 필요 시 `tests/*realtime*`, `tests/*supabase*` 또는 운영 검증 스크립트

수정:

- 필요 시 `supabase/schema.sql`
- 필요 시 `scripts/verify-local-supabase.mjs`
- 필요 시 관련 Supabase migration 계약 테스트
- 공식 배포 절차의 재사용 가능한 내용이 실제로 추가될 때만 `docs/deployment.md`

이번 task 산출물:

- `mydocs/plans/task_118.md`
- `mydocs/plans/task_118_impl.md`
- `mydocs/working/task_118_stage{N}.md`
- `mydocs/report/task_118_report.md`

## 잠정 단계

- **Stage 1 — 운영 파티션 원인과 관리 경계 조사**
  - 운영 파티션 bound·생성 주체·보존 상태, migration 이력과 저장소 계약의 대조 결과를 기록한다.
  - 읽기 전용 확인으로 해결 경로를 저장소 변경, 지원되는 운영 조치, 또는 추가 조사로 분류한다.

- **Stage 2 — 최소 수정과 회귀 검증 보완**
  - 승인된 해결 경로에 필요한 migration·local 구성·검증 코드만 수정한다.
  - local Supabase에서 room 저장 rollback과 Broadcast 수신 계약을 포함한 관련 테스트를 검증한다.

- **Stage 3 — 운영 적용 및 저장 흐름 스모크 검증**
  - 백업·dry-run·migration 상태를 확인하고 승인된 운영 조치를 적용한다.
  - 계산된 port `10118`에서 앱 저장 흐름과 Realtime 반영을 확인하고, 적용 전후 파티션 범위를 기록한다.

- **Stage 4 — 단계·최종 보고와 PR 준비**
  - 각 단계의 검증 결과와 남은 위험을 보고서에 기록한다.
  - 최종 수용 기준을 확인한 뒤 최종 보고서와 PR 준비 상태를 만든다.

## 검증 계획

### 단계별 검증

- Stage 1
  - `gh issue view 118 --repo kdm1jkm/ttscore --json number,title,state,body`
  - 운영 DB의 `realtime.messages` partition bound와 migration 상태를 식별 정보·비밀값 없이 읽기 전용 확인
  - `pnpm exec supabase migration list --linked`
  - `pnpm exec supabase db push --linked --dry-run` 또는 운영 대상에 맞는 읽기 전용 dry-run

- Stage 2
  - `pnpm supabase:verify -- -p ttscore-supabase-118`
  - `pnpm lint`
  - `pnpm test`
  - `pnpm build`
  - 필요한 경우 `pnpm dev -p 10118`로 개발 서버 기동·수동 흐름 확인 후 정상 종료

- Stage 3
  - `pnpm local:final -- 118`으로 production build와 `start -p 10118` 흐름을 확인하고 종료 시 local Supabase가 정리되었는지 확인
  - 운영 적용 전후 `realtime.messages`의 현재·다음 partition bound 확인
  - 합성 경기방의 생성·수정·Realtime 구독 반영 스모크 테스트
  - 점유된 port를 임의의 다른 값으로 바꾸지 않고, 충돌 시 중단 또는 점유 프로세스 확인

- Stage 4
  - `git status --short`
  - `git diff --check`
  - 최종 수용 기준, migration 상태, 서버 종료 결과, 운영 검증 결과를 보고서와 PR에 대조

### 통합 검증

- 운영 경기방 생성·수정이 성공한다.
- 저장 시 `23514` 및 `no partition of relation "messages" found for row`가 재발하지 않는다.
- 저장 결과가 private `room:changed` Realtime 구독 화면에 반영된다.
- 현재와 다음 partition 경계가 사전에 확인되거나 자동 검증된다.
- PR 준비 시 `git status --short`가 예상한 보고서·소스 변경 외에 깨끗하고 `git diff --check`가 경고 없이 통과한다.

## 리스크

- **호스팅 관리 영역 접근 제한**: `realtime.messages`가 Supabase 관리 영역이면 저장소 migration으로 직접 수정할 수 없다. 지원되는 Dashboard·지원 채널·운영 절차를 확인하고, 불확실하면 SQL 실행을 중단한다.
- **파티션 경계 재발**: 현재 오류만 해결하면 다음 경계에서 재발할 수 있다. 현재·다음 범위를 함께 확인하고 유지보수 또는 감지 책임을 명시한다.
- **원자성 훼손**: Broadcast 실패를 무시하면 저장 결과와 실시간 상태가 달라질 수 있다. 원자적 계약을 유지하고 fallback은 별도 설계·승인을 요구한다.
- **운영 데이터 손상**: migration drift 또는 backup 상태 미확인 상태에서 적용하면 복구가 어려울 수 있다. backup·dry-run·대상 확인 전 적용하지 않는다.
- **검증 서버 잔류**: 개발·production 서버와 local Supabase를 검증 후 종료·정리하고, port `10118` 점유 여부를 확인한다.

## 승인 요청 사항

- Stage 1~4의 조사·최소 수정·운영 검증 범위를 승인해 주십시오.
- `realtime.messages`가 호스팅 관리 영역인지 확인하기 위한 운영 읽기 전용 점검을 승인해 주십시오.
- 저장소 관리 대상 변경이 필요할 때에도 `supabase/migrations/`와 검증 테스트를 통한 최소 변경만 허용하고, 운영 적용은 별도 승인 후 진행하는 방향을 승인해 주십시오.
- 공식 배포 문서 변경은 재사용 가능한 절차가 실제로 도출될 때 별도 범위로 다시 승인받는 것으로 확인해 주십시오.

수행계획서 승인 후 `task_118_impl.md`에서 구현 파일, 단계별 명령, 보고서와 커밋 메시지를 구체화한다.
