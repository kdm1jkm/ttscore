# Task #198 Stage 3 완료보고서

GitHub Issue: [#198](https://github.com/kdm1jkm/ttscore/issues/198)
구현계획서: [`task_198_impl.md`](../plans/task_198_impl.md)
Stage: 3

## 단계 목적

Event·Competition mutation의 Realtime publication owner를 실제 subscriber가 소비하는 post-commit direct HTTP Broadcast 하나로 고정한다. 브라우저가 소비하지 않는 SQL `realtime.messages` insert와 competition summary trigger를 제거해 Broadcast infrastructure 장애가 DB transaction을 rollback하는 의존성을 없앤다.

## 산출물

| 파일 | 변경 요약 |
|---|---|
| `supabase/migrations/20260730190000_decouple_event_competition_broadcast.sql` | Event/Competition replace와 runtime room RPC를 persistence-only로 재정의하고 legacy summary trigger/function을 제거했다. |
| `supabase/schema.sql` | 최종 schema snapshot에서 SQL Broadcast insert, topic set_config, summary function/trigger와 grant를 제거했다. |
| `tests/integration/supabase/realtime-publish.test.ts` | 세 persistence RPC와 schema 전체에서 SQL publication이 없고 HTTP publisher가 owner임을 검증한다. |
| `tests/integration/supabase/supabase-schema.test.ts` | snapshot과 migration 합성 결과 모두에서 Event·Competition persistence/Broadcast 분리를 검증한다. |
| `mydocs/working/task_198_stage3.md` | 단일 owner 결정과 local Supabase 검증 결과를 기록했다. |

## 본문 변경 정도 / 본문 무손실 여부

Event·Competition table, access code, ownership, CAS revision과 JSONB 저장 계약은 보존했다. `p_change` 함수 인자는 외부 RPC signature 호환을 위해 유지하지만 SQL publication에는 사용하지 않는다. 브라우저와 direct HTTP publisher의 `event-competition:changed` strict invalidation envelope은 변경하지 않았다.

## 검증 결과

실행 명령:

```bash
node --env-file-if-exists=.env --test tests/integration/supabase/realtime-publish.test.ts tests/integration/supabase/supabase-schema.test.ts tests/domain/event/realtime.test.ts tests/domain/event/realtime-lifecycle.test.ts
pnpm lint
pnpm supabase:up -- -p ttscore-supabase-198
pnpm supabase:verify -- -p ttscore-supabase-198
pnpm supabase:down -- -p ttscore-supabase-198
git diff --check
```

결과:

- OK — publication/domain/schema 31개 테스트가 모두 통과했다.
- OK — Biome가 322개 파일을 검사했고 오류가 없었다.
- OK — 새 migration이 local Supabase에 적용되었다.
- OK — Event·Competition atomic creation, ownership, parent membership, runtime Room atomicity, idempotency, rollback 검증이 계속 통과했다.
- OK — Realtime messages partition을 제거한 뒤 Room persistence가 계속 성공하는 기존 검증을 보존했다. Event·Competition persistence도 schema contract상 `realtime.messages` 의존이 없어졌다.
- OK — direct private Broadcast와 receive-only 익명 subscriber 검증이 통과했다.
- OK — 검증 후 local Supabase stack을 종료했다.

## 잔여 위험

- direct HTTP Broadcast 실패는 DB commit을 rollback하지 않으며 다음 `SUBSCRIBED` refresh, polling, visibility refresh로 복구한다. 즉시 알림 전달 보장은 하지 않는다.
- application action 밖에서 Event·Competition mutation을 새로 호출할 경우 direct publisher 호출을 누락할 수 있다. 현재 공개 mutation action과 envelope mutation enum의 정합성은 전체 테스트와 Stage 5 검토에서 다시 확인한다.
- known topic bearer capability 위험은 Stage 4에서 변경 제외 근거와 후속 설계 조건을 확정한다.

## 다음 단계 영향

- Stage 4는 entitlement 구조 없는 RLS policy-only 변경을 하지 않는다.
- auth expiry, refresh coalescing, Event query batching은 Stage 1에서 재현된 실패가 없으므로 코드 변경 없이 제외 판단을 검증한다.
- Stage 5는 `docs/architecture.md`의 Event·Competition SQL Broadcast 설명을 post-commit direct Broadcast로 갱신한다.

## 승인 요청

- 작업지시자가 “PR까지 수행”을 승인했으므로 Stage 3 결과에 따라 Stage 4로 계속 진행한다.
