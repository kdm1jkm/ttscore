# 단계 보고서

GitHub Issue: [#28](https://github.com/kdm1jkm/ttscore/issues/28)
구현계획서: [`task_28_impl.md`](../plans/task_28_impl.md)
Stage: 5

## 단계 목적

Event가 데이터상 독립적인 여러 Competition을 생성·정렬하고 한 화면에서 볼 수 있도록, Event 문서에는 불변 link만 유지하면서 현재 상태를 child aggregate에서 최소 요약으로 batch 투영했다. Competition의 참가자·DSL·Room 문서·점수·편집 코드는 Event summary에 복제하지 않고, Competition 변경은 Event revision과 다른 Competition에 전파되지 않도록 분리했다.

## 산출물

| 파일 | 변경 요약 |
|---|---|
| `src/domain/event-types.ts`, `src/domain/event-document.ts` | Competition phase·구조 유형·Room 진행 수·주의 상태를 담는 제한된 Event snapshot schema와 Event 내부 Competition 순서 이동 함수를 추가했다. 기존 Event 문서는 link snapshot과 순서만 저장한다. |
| `src/domain/event-events.ts` | Event revision을 바꾸지 않는 `event.competition-summary-updated` 최소 Realtime change 계약을 추가했다. |
| `src/server/event-snapshot-projector.ts` | Event link에 명시된 Competition만 병렬 조회하고 Event-owned·view code·Event ID를 재검증해 이름, 구조 유형, phase, Room count와 주의 상태만 투영한다. 다른 Competition의 Room은 owner ID로 제외한다. |
| `src/server/event-application-service.ts` | Event 대회 순서를 이동할 때 나머지 순서를 함께 정규화하고, 주입된 snapshot projector로 안전한 Event 현황을 읽는 경로를 추가했다. |
| `src/server/data/supabase.ts`, `src/server/room-document-store.ts` | Room 원문을 반환하지 않는 Competition Room 진행 요약 조회 포트를 추가했다. |
| `supabase/schema.sql`, `supabase/migrations/20260720110000_add_event_competition_summary.sql` | Competition row 변경 후 Event view topic으로 최소 summary만 Broadcast하는 service-role trigger와 함수, anon/authenticated 실행 차단을 추가했다. Event revision은 갱신하지 않는다. |
| `tests/event-snapshot-projector.test.ts`, `tests/event-document.test.ts`, `tests/supabase-migrations.test.ts`, `tests/supabase-schema.test.ts` | 관련 없는 Competition 격리, raw 데이터·edit code 비노출, Room count·phase·attention 투영, 순서 이동, summary event와 SQL 권한 계약을 검증했다. |

## 본문 변경 정도 / 본문 무손실 여부

코드 작업이다. 기존 EventDocument의 schema와 link 데이터는 유지하며, snapshot은 별도 투영 결과로만 제공한다. Event 문서에는 Competition 내부 상태를 저장하지 않고, Competition row 변경은 독립 revision을 유지한다. 기존 Event·Competition 생성, owner 불변, Event membership 불변과 기존 Room 저장 호환을 유지했다.

## 검증 결과

실행 명령:

```bash
node --env-file-if-exists=.env --test tests/event-document.test.ts tests/event-application-service.test.ts tests/event-snapshot-projector.test.ts tests/competition-application-service.test.ts tests/aggregate-ownership.test.ts tests/architecture-boundaries.test.ts
node --env-file-if-exists=.env --test tests/*.test.ts
node_modules\\.bin\\tsc --noEmit
pnpm lint
node_modules\\.bin\\biome check . --max-diagnostics=200
pnpm supabase:up -- -p ttscore-supabase-28
pnpm supabase:verify -- -p ttscore-supabase-28
pnpm supabase:down -- -p ttscore-supabase-28
git diff --check
```

결과:

- OK — Stage 5 지정 테스트 15개 통과, 실패 0개.
- OK — 전체 테스트 352개 통과, 실패 0개.
- OK — TypeScript `--noEmit`, Biome와 `git diff --check`가 통과했다. `pnpm lint`는 pnpm 전역 저장소 DB를 열지 못해 실행기 단계에서 중단되었고, 동일한 Biome 검사 바이너리는 통과했다.
- OK — 실제 로컬 Supabase에서 새 summary migration·trigger 적용, 기존 Event·Competition·Room 원자 저장, 소유권·멤버십 불변, runtime Room 원자성·멱등성·rollback, RLS와 private receive-only Realtime 검증이 통과했다.
- OK — 검증 후 `ttscore-supabase-28` 컨테이너와 네트워크를 종료했다.
- 참고 — 기존 `.env.local`을 통합 검증에 사용했으며 환경 파일을 덮어쓰거나 저장소에 추가하지 않았다.

## 잔여 위험

- Event snapshot은 Competition별 Room의 개별 링크·대진·점수·참가자를 제공하지 않고 집계 수만 제공한다. 상세 진행 트리와 Room 현황은 Competition 화면 범위다.
- Event-owned 생성 직후의 초기 화면은 Event link와 snapshot 재조회로 최신 상태를 얻으며, Competition 변경 후에는 Event view topic의 최소 summary event를 사용한다. revision 공백 복구와 실제 client event 적용은 Stage 6에서 연결한다.
- Event link의 이름 snapshot은 소유 metadata 정책에 따라 생성 시 값으로 유지된다. Competition 이름 변경이 Event revision이나 link snapshot을 암묵적으로 바꾸지 않는다.

## 다음 단계 영향

- Stage 6은 `EventSnapshot`과 `event.competition-summary-updated`를 `/e` 화면에 연결하고, Event edit/view code·Realtime 구독·revision recovery를 구현해야 한다.
- Competition 화면은 기존 runtime tree, child→parent advancement와 Room 링크를 상세 표시하고, Event 화면은 이번 단계의 최소 summary만 소비해야 한다.
- DSL template·prompt·JSON 편집, 참가 등록, 실행 시작과 결과 취합은 기존 Stage 1~4 서비스에 연결하되 Event가 그 내부 데이터를 소유하거나 복제하지 않도록 유지한다.

## 승인 요청

- Stage 5 산출물과 검증 결과를 승인하면 Stage 6으로 진행한다.
