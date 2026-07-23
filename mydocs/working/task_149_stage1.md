# Task #149 Stage 1 보고서

GitHub Issue: [#149](https://github.com/kdm1jkm/ttscore/issues/149)
구현계획서: [`task_149_impl.md`](../plans/task_149_impl.md)
Stage: 1

## 단계 목적

Stage 1은 production에 이미 applied된 `20260719153000_decouple_room_broadcast.sql`을 기준으로 Task #28 신규 migration을 이후 version으로 이동하고, fresh local apply와 production pending apply가 모두 최신 SQL 계약으로 수렴하도록 migration SQL 의존성을 정리하는 단계다.

## 산출물

| 파일 | 변경 요약 |
|---|---|
| `supabase/migrations/20260719153000_decouple_room_broadcast.sql` | ownership column 도입 전에도 fresh apply가 가능하도록 metadata 단계의 `replace_room_document`를 9인자 decoupled RPC로 보정했다. |
| `supabase/migrations/20260720090000_add_event_competition_storage.sql` | 기존 `20260719090000_add_event_competition_storage.sql`을 production canonical `20260719153000` 이후 version으로 이동했다. |
| `supabase/migrations/20260720093000_add_room_tournament_ownership.sql` | 기존 `20260719120000_add_room_tournament_ownership.sql`을 `20260719153000` 이후·runtime 이전 version으로 이동하고, 최종 `replace_room_document`를 Broadcast 결합 없는 14인자 decoupled RPC로 보정했다. |
| `tests/integration/supabase/supabase-migrations.test.ts` | 새 canonical migration 순서, 이동된 파일명, decoupled RPC 보존, `realtime.messages` insert 부재를 검증하도록 갱신했다. |

## 본문 변경 정도 / 본문 무손실 여부

코드·SQL 작업이다. Task #28 storage SQL 본문은 rename만 수행했다. ownership SQL은 room ownership column·constraint·create room RPC 계약을 유지하면서 `replace_room_document`의 최종 계약만 최신 decoupled 형태로 바꿨다. `20260719153000`은 fresh local apply를 위해 ownership column 의존성을 제거하고 metadata 단계의 9인자 RPC만 decouple하도록 축소했다.

## 검증 결과

실행 명령:

```bash
node --env-file-if-exists=.env --test tests/integration/supabase/supabase-migrations.test.ts && git diff --check
```

결과:

- OK: `.env not found. Continuing without it.` 후 `tests 8`, `pass 8`, `fail 0`.
- OK: `git diff --check` 경고 없이 통과.

## 잔여 위험

- 실제 Supabase CLI fresh apply는 Stage 4에서 local Supabase로 검증한다. Stage 1은 정적 migration 계약 테스트까지 확인했다.
- production remote에는 `20260719153000`이 이미 applied이므로 해당 SQL 보정은 production에서 재실행되지 않는다. 이후 pending migration이 최종 RPC 계약을 형성하는지는 Stage 2·4에서 계속 확인한다.

## 다음 단계 영향

- Stage 2에서 `supabase/schema.sql`과 `tests/integration/supabase/supabase-schema.test.ts`, deploy workflow 테스트를 새 canonical history 기준으로 대조한다.
- `replace_room_document` 최종 추출 기준은 `20260720093000_add_room_tournament_ownership.sql`이다.

## 승인 요청

- 작업지시자가 이미 "stage 4까지 승인"을 명시했으므로, Stage 1 산출물과 검증 결과를 기록하고 Stage 2로 진행한다.
