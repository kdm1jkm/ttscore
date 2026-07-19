# Task #118 Stage 1 단계 보고서

GitHub Issue: [#118](https://github.com/kdm1jkm/ttscore/issues/118)
구현계획서: [task_118_impl.md](../plans/task_118_impl.md)
Stage: 1

## 단계 목적

운영 realtime.messages의 실제 파티션 범위와 Supabase migration 상태를 읽기 전용으로 확인하고, 이번 저장 실패가 애플리케이션 migration drift인지 Realtime 파티션 관리 문제인지 분류한다.

## 산출물

| 파일 | 변경 요약 |
|---|---|
| mydocs/working/task_118_stage1.md | 운영 파티션 조사 결과, migration 대조, 원인 분류와 Stage 2 영향 기록 |
| 소스 파일 | 변경 없음 |

## 본문 변경 정도 / 본문 무손실 여부

소스·schema·공식 배포 문서는 변경하지 않았다. Supabase CLI 연결로 생성된 supabase/.temp/ 메타데이터는 로컬 작업 상태이며 Git 추적 대상이 아니다. 운영 데이터와 secret은 보고서에 기록하지 않았다.

## 검증 결과

실행 명령:

~~~bash
gh issue view 118 --repo kdm1jkm/ttscore --json number,title,state
pnpm exec supabase migration list --linked
pnpm exec supabase db push --linked --dry-run
pnpm exec supabase db query --linked --output-format json "select current_timestamp as database_now, pg_get_partkeydef('realtime.messages'::regclass) as partition_key;"
pnpm exec supabase db query --linked --output-format json "select child.oid::regclass::text as partition_name, pg_get_expr(child.relpartbound, child.oid) as partition_bound from pg_inherits join pg_class parent on parent.oid = inhparent join pg_class child on child.oid = inhrelid join pg_namespace nsp on nsp.oid = parent.relnamespace where nsp.nspname = 'realtime' and parent.relname = 'messages' order by child.relname;"
git status --short
git diff --check
~~~

결과:

- gh issue view: Issue #118, 상태 OPEN 확인 — OK
- migration list --linked: 저장소의 4개 migration version이 remote와 모두 일치 — OK
- db push --linked --dry-run: Remote database is up to date. — OK
- 운영 DB 현재 시각: 2026-07-19 05:54:07+00, partition key: RANGE (inserted_at) — OK
- 운영 realtime.messages leaf partition: 2026-07-13부터 2026-07-18까지의 일별 파티션 6개만 존재하며, 최신 파티션은 2026-07-19 00:00:00에서 종료한다. 2026-07-19 당일 파티션은 없음 — 원인 확인
- git status --short: 출력 없음 — OK
- git diff --check: 경고 없음 — OK

## 원인 분류

운영 DB에는 오류 발생 시각인 2026-07-19 05:12를 포함할 당일 파티션이 없었다. 따라서 realtime.messages 삽입이 23514와 no partition of relation messages found for row로 실패한 직접 원인이 확인되었다.

local/remote 애플리케이션 migration은 모두 일치하고 저장소의 migration과 schema.sql은 realtime.messages 자체를 생성하지 않는다. 저장소는 Realtime 관리 테이블에 정책을 설정하고 replace_room_document에서 Broadcast row를 삽입할 뿐이므로, 애플리케이션 migration drift는 원인에서 배제한다.

Supabase 공식 문서에 따르면 realtime.messages는 일별 파티션 테이블이며, 현재·향후 파티션은 WebSocket client 연결, tenant health check, scheduled janitor 경로에서 생성된다. database broadcast 삽입 자체는 파티션을 생성하지 않는다.

- [Realtime Concepts](https://supabase.com/docs/guides/realtime/concepts)
- [Realtime missing partition troubleshooting](https://supabase.com/docs/guides/troubleshooting/realtime-warn-sending-broadcast-message)

따라서 이번 Stage의 원인 분류는 Supabase Realtime의 파티션 생성·janitor·health 경로가 운영 당일 파티션을 만들지 못한 문제다. 어느 내부 trigger가 실패했는지는 Realtime service log가 없어 확정하지 않는다.

## 잔여 위험

- Realtime service log가 없으므로 janitor, tenant health check, WebSocket 연결 중 어느 경로가 실패했는지는 미확정이다.
- 당일 파티션을 복구하지 않은 상태에서 같은 RPC를 다시 호출하면 경기방 저장이 계속 실패할 수 있다.
- replace_room_document가 Broadcast 삽입 실패를 같은 트랜잭션에서 반환하므로, 오류를 삼키는 애플리케이션 fallback은 데이터와 Realtime 상태 불일치를 만들 수 있다.

## 다음 단계 영향

- Stage 2는 realtime.messages를 애플리케이션 migration으로 직접 생성·수정하지 않고, 지원되는 Realtime 파티션 생성 경로의 운영 복구와 재발 감지 방법을 우선 확정해야 한다.
- 운영 복구는 WebSocket 연결 또는 Supabase tenant health 경로를 통한 지원되는 방법을 우선 검토하고, 임의의 partition 생성·detach·SQL Editor 변경은 하지 않는다.
- Stage 2에서 저장소 변경이 필요하다고 판단되면 local 검증 또는 파티션 범위 감지 테스트만 최소 변경으로 추가하며, 원자적 room update/Broadcast 계약은 유지한다.
- Stage 3 운영 적용 전에는 당일·향후 파티션 범위와 운영 스모크 검증을 다시 확인한다.

## 승인 요청

- Stage 1의 운영 파티션 원인 분류와 migration drift 배제 결과를 승인해 주십시오.
- Stage 2에서 Realtime 지원 경로를 우선 복구 대상으로 삼고, realtime.messages를 임의 migration으로 변경하지 않는 방향을 승인해 주십시오.
- 승인되면 Stage 2의 최소 검증·재발 방지 설계로 진행합니다.
