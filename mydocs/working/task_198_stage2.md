# Task #198 Stage 2 완료보고서

GitHub Issue: [#198](https://github.com/kdm1jkm/ttscore/issues/198)
구현계획서: [`task_198_impl.md`](../plans/task_198_impl.md)
Stage: 2

## 단계 목적

Event·Competition private Broadcast가 실패할 때 generation 기반으로 stale callback을 차단하고 bounded resubscription을 수행한다. 초기 구독과 재구독의 모든 `SUBSCRIBED`에서 `router.refresh()`를 요청해 Server Component 조회와 subscription 사이 및 연결 단절 중 누락된 변경을 Postgres SOT에서 복구한다.

## 산출물

| 파일 | 변경 요약 |
|---|---|
| `src/app/_resources/event-competition-realtime-client.ts` | import 가능한 Event·Competition 전용 Supabase adapter, generation ownership, auth/channel failure retry, 120초 exhaustion, stale payload 차단과 `onSubscribed` callback을 구현했다. |
| `src/app/_resources/event-competition-realtime.tsx` | 첫 연결과 재연결의 `SUBSCRIBED`를 DB refresh로 연결하고, subscription effect를 revision과 무관한 resource membership key로 안정화했다. |
| `src/domain/event/competition-realtime.ts` | 1초 exponential retry, ±20% jitter, 30초 cap, 120초 retry window 순수 정책을 추가했다. |
| `tests/domain/event/realtime-lifecycle.test.ts` | subscribe refresh, 실패 후 재구독, 중복 failure 무시, stale payload 차단, pending auth dispose를 deterministic fake lifecycle로 검증했다. |
| `tests/domain/event/realtime.test.ts` | retry 수치 정책과 refresh wiring/resource key 계약을 검증했다. |
| `mydocs/working/task_198_stage2.md` | 구현과 자동·수동 검증 결과를 기록했다. |

## 본문 변경 정도 / 본문 무손실 여부

Event·Competition notification의 `{resource, revision, mutation}` 계약과 기존 polling/visibility refresh를 보존했다. Room Realtime 파일과 provisional/authoritative/rejected 프로토콜은 수정하지 않았다. 새 공통 framework는 만들지 않고 Event·Competition 전용 adapter로 분리했다.

## 검증 결과

실행 명령:

```bash
node --env-file-if-exists=.env --test tests/domain/event/realtime.test.ts tests/domain/event/realtime-lifecycle.test.ts tests/ui/event-competition.test.ts
pnpm lint
pnpm build
pnpm start -p 10198
curl -i http://127.0.0.1:10198/health
curl -i http://127.0.0.1:10198/
curl -i http://127.0.0.1:10198/e/invalid
```

결과:

- OK — Event Realtime lifecycle/domain/UI 17개 테스트가 모두 통과했다.
- OK — Biome가 322개 파일을 검사했고 오류가 없었다.
- OK — Next.js 16.2.10 production build가 TypeScript, 12개 static page 생성까지 통과했다.
- OK — production server가 포트 `10198`에서 133ms 안에 Ready 상태가 되었고 `/health`, `/`, `/e/invalid` HTTP 표면을 실제 요청했다.
- OK — QA 후 production server를 종료했다.
- 참고 — LSP fresh diagnostics 요청은 3초 제한에서 timeout이 발생했으나 production TypeScript build가 통과해 변경 파일의 실제 타입 검증을 대체 확인했다.

### Next.js 16 근거

- `node_modules/next/dist/docs/01-app/01-getting-started/05-server-and-client-components.md`: DB 조회는 Server Component에 유지하고 lifecycle·WebSocket은 작은 Client Component 경계에서 처리한다.
- `node_modules/next/dist/docs/01-app/03-api-reference/04-functions/use-router.md`: `router.refresh()`는 현재 route를 서버에서 다시 요청하고 RSC payload를 병합하지만 completion promise를 제공하지 않는다. 따라서 기존 bounded pending-release와 polling fallback을 유지했다.

## 잔여 위험

- `router.refresh()` completion을 직접 알 수 없으므로 250ms pending release는 기존과 동일하다. Stage 1에서 실제 최신 revision 누락을 재현하지 못해 highest-revision coalescing은 추가하지 않았다.
- 실제 browser network 단절 조작과 두 탭 동시 갱신은 Stage 5의 local Supabase production QA에서 수행한다.
- publication SQL dependency는 Stage 3에서 제거되기 전까지 남는다.

## 다음 단계 영향

- Stage 3은 direct HTTP Broadcast를 단일 owner로 고정하고 legacy SQL insert/trigger를 migration으로 제거한다.
- 새 client adapter의 strict envelope과 `onSubscribed` refresh는 Stage 3 publication 변경 후에도 유지한다.
- Stage 4에서는 Stage 1에서 재현되지 않은 auth/coalescing/query 변경을 추가하지 않는다.

## 승인 요청

- 작업지시자가 “PR까지 수행”을 승인했으므로 Stage 2 결과에 따라 Stage 3으로 계속 진행한다.
