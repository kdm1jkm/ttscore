# 단계 보고서

GitHub Issue: [#134](https://github.com/kdm1jkm/ttscore/issues/134)
구현계획서: [`task_134_impl.md`](../plans/task_134_impl.md)
Stage: 1

## 단계 목적

운영에 이미 적용된 `20260719153000_decouple_room_broadcast.sql`을 canonical migration으로 확정하고, 동일 SQL이지만 운영 history에 없는 `20260719120000_separate_room_realtime_event.sql`을 로컬 history에서 제거한다. migration 계약 테스트가 정리된 5개 history와 최신 함수 계약을 검증하도록 갱신한다.

## 산출물

| 파일 | 변경 요약 |
|---|---|
| `supabase/migrations/20260719120000_separate_room_realtime_event.sql` | 운영에 미적용된 중복 migration 삭제 |
| `tests/integration/supabase/supabase-migrations.test.ts` | canonical 5개 목록, timestamp 중복 방지, 최신 migration·schema 계약 검증으로 갱신 |

## 본문 변경 정도 / 본문 무손실 여부

중복 migration 파일은 운영에 적용된 후속 파일과 Git blob hash가 동일함을 확인한 뒤 삭제했다. canonical 파일 `20260719153000_decouple_room_broadcast.sql`, `supabase/schema.sql`, `replace_room_document` SQL 동작은 변경하지 않았다.

## 검증 결과

실행 명령:

```powershell
git rev-parse HEAD:supabase/migrations/20260719120000_separate_room_realtime_event.sql
git hash-object supabase/migrations/20260719153000_decouple_room_broadcast.sql
node --env-file-if-exists=.env --test tests/integration/supabase/supabase-migrations.test.ts tests/integration/supabase/supabase-schema.test.ts
git diff --check
```

결과:

- OK — 삭제 전 중복 migration blob과 canonical 파일 hash가 모두 `2602ece0207a143b4f06ff9074a30c87c059f1e7`로 일치했다.
- OK — migration·schema 계약 테스트 19개 통과, 실패 0개.
- OK — canonical migration 디렉터리는 5개 파일이며 최신 파일은 `20260719153000_decouple_room_broadcast.sql`이다.
- OK — `git diff --check` 경고 없음.

## 잔여 위험

- 운영 DB의 실제 migration list와 schema drift는 아직 원격 workflow에서 확인하지 않았다. Stage 3~4에서 로컬·원격 검증으로 확인한다.

## 다음 단계 영향

- Stage 2는 이 canonical 파일 목록을 기준으로 `docs/deployment.md`와 workflow 계약 검증 경계를 정합화한다.

## 승인 요청

- Stage 1 산출물과 검증 결과를 승인하면 Stage 2로 진행한다.
