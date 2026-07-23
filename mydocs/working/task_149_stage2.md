# Task #149 Stage 2 보고서

GitHub Issue: [#149](https://github.com/kdm1jkm/ttscore/issues/149)
구현계획서: [`task_149_impl.md`](../plans/task_149_impl.md)
Stage: 2

## 단계 목적

Stage 2는 Stage 1에서 바꾼 canonical migration history가 `supabase/schema.sql` snapshot과 Supabase 계약 테스트에서 같은 최종 schema로 수렴하는지 고정하는 단계다.

## 산출물

| 파일 | 변경 요약 |
|---|---|
| `tests/integration/supabase/supabase-schema.test.ts` | snapshot과 migration 누적 SQL 모두에서 최종 `replace_room_document`가 Broadcast 결합 없이 동작하는지 검증하는 테스트를 추가했다. |

## 본문 변경 정도 / 본문 무손실 여부

코드 테스트 변경이다. `supabase/schema.sql` 본문은 Stage 1의 최종 migration 누적 결과와 이미 일치해 수정하지 않았다. 새 테스트는 최종 `replace_room_document` 함수 본문에서 `p_change jsonb`, `insert into realtime.messages`, `set_config('realtime.topic'...)`가 없는지 확인한다.

## 검증 결과

실행 명령:

```bash
node --env-file-if-exists=.env --test tests/integration/supabase/supabase-migrations.test.ts tests/integration/supabase/supabase-schema.test.ts tests/integration/supabase/supabase-deploy-workflow.test.ts && git diff --check
```

결과:

- OK: `.env not found. Continuing without it.` 후 `tests 36`, `pass 36`, `fail 0`.
- OK: `git diff --check` 경고 없이 통과.
- 회복 기록: 최초 추가한 정규식이 `p_data jsonb` 뒤의 줄바꿈을 허용하지 않아 schema test 2건이 실패했고, `p_data jsonb\s*\)`로 보정 후 재검증을 통과했다.

## 잔여 위험

- 실제 SQL apply는 아직 정적 문자열 검증이다. Stage 4에서 local Supabase fresh apply로 확인한다.
- production workflow 원격 실행은 PR merge 이후 승인된 시점에서만 확인한다.

## 다음 단계 영향

- Stage 3에서 `docs/deployment.md`의 canonical migration 목록과 production 재실행 기준을 Stage 1·2의 확정 순서로 갱신한다.

## 승인 요청

- 작업지시자가 이미 "stage 4까지 승인"을 명시했으므로, Stage 2 산출물과 검증 결과를 기록하고 Stage 3으로 진행한다.
