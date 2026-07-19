# Task #118 Stage 2 단계 보고서

GitHub Issue: [#118](https://github.com/kdm1jkm/ttscore/issues/118)
구현계획서: [task_118_impl.md](../plans/task_118_impl.md)
Stage: 2

## 단계 목적

Stage 1에서 확인한 Realtime 당일 파티션 누락을 애플리케이션 migration으로 직접 수정하지 않고, local 검증이 같은 문제를 조기에 탐지하도록 최소 guard와 회귀 검증을 추가한다. 원자적인 room update/Broadcast 계약은 유지한다.

## 산출물

| 파일 | 변경 요약 |
|---|---|
| scripts/verify-local-supabase.mjs | Realtime subscriber 연결 후 current-day messages partition 존재 여부를 읽기 전용 psql로 확인하고, 누락 시 명확한 오류를 반환 |
| tests/realtime-publish.test.ts | local verification이 current-day partition guard를 포함하는지 회귀 검증 |
| mydocs/working/task_118_stage2.md | Stage 2 변경·검증·운영 미적용 상태 기록 |

## 본문 변경 정도 / 본문 무손실 여부

기존 room 저장 RPC, Broadcast payload, transaction rollback, private channel 권한 동작은 변경하지 않았다. 운영 Supabase schema·migration과 공식 배포 문서는 변경하지 않았다. local 검증 script에만 읽기 전용 partition 확인을 추가했다.

## 검증 결과

실행 명령:

~~~bash
pnpm supabase:verify -- -p ttscore-supabase-118
pnpm exec node --env-file-if-exists=.env --test tests/realtime-publish.test.ts tests/supabase-migrations.test.ts
pnpm lint
git diff --check
~~~

결과:

- pnpm supabase:verify -- -p ttscore-supabase-118: OK
  - Realtime current-day messages partition exists. 출력 확인
  - JSONB v1→v3 호환성, CAS retry, 원자적 Broadcast RPC, forced Broadcast rollback, anonymous receive-only Realtime 검증 통과
  - 검증 후 pnpm supabase:down -- -p ttscore-supabase-118으로 컨테이너·네트워크 정리
- 대상 node test 10개: 모두 통과
  - Realtime publish 계약 5개
  - Supabase migration 계약 5개
- pnpm lint: Biome 검사 통과
- git diff --check: 경고 없음
- 의존성 준비: pnpm install --frozen-lockfile 성공
- 운영 DB: Stage 2에서 변경하지 않음

## 잔여 위험

- 새 guard는 local Supabase 검증에서 누락을 탐지할 뿐, hosted Realtime의 janitor·tenant health·WebSocket 경로를 자동 복구하지 않는다.
- Stage 1에서 확인한 운영 당일 partition 누락은 Stage 2에서 변경하지 않았으며, 운영 복구와 재검증은 Stage 3에서 별도 승인 후 수행해야 한다.
- 운영 Realtime service log가 없으므로 파티션 생성 경로의 내부 실패 원인은 아직 확정하지 않았다.
- current_date와 partition bound 비교는 Realtime의 일별 partition 계약에 의존한다. Realtime 관리 테이블을 임의 migration으로 소유하지 않는다.

## 다음 단계 영향

- Stage 3은 운영 DB의 현재·향후 partition bound를 다시 읽기 전용 확인한 뒤, Supabase가 지원하는 WebSocket 연결 또는 tenant health 경로를 우선 사용해 당일 partition 생성을 유도해야 한다.
- 운영 조치 후 동일한 partition query와 경기방 저장·private Broadcast 수신 스모크 검증을 수행한다.
- 당일 partition이 복구되지 않으면 임의 SQL, partition detach, migration repair를 실행하지 않고 Supabase 운영 상태·service log를 확인한다.
- Stage 3에서는 계산된 Next.js port 10118을 사용하고, local 검증 자원은 검증 후 정리한다.

## 승인 요청

- Stage 2의 current-day Realtime partition guard와 회귀 검증 결과를 승인해 주십시오.
- 운영 schema·migration을 변경하지 않고 Stage 3에서 지원되는 Supabase Realtime 복구 경로를 적용하는 방향을 승인해 주십시오.
- 승인되면 Stage 3 운영 적용·경기방 저장·Realtime 스모크 검증으로 진행합니다.
