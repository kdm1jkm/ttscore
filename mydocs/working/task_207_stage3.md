# 단계 보고서 — Stage 3 Event aggregate invalidation과 local Supabase 통합

GitHub Issue: [#207](https://github.com/kdm1jkm/ttscore/issues/207)
구현계획서: [`task_207_impl.md`](../plans/task_207_impl.md)
Stage: 3

## 단계 목적

Event 페이지가 linked Competition 수만큼 private channel을 만드는 fan-out을 Event topic
하나로 줄이고, Competition mutation과 competition-owned Room의 canonical phase 변화가
Event·Competition snapshot을 즉시 invalidate하게 한다.

transport routing topic은 strict payload 밖에 유지한다. Room phase invalidation은 DB
commit 뒤 기존 500ms publication signal을 공유하고, lookup·Broadcast 실패가 Room
저장을 rollback하지 않게 한다. `realtime.messages` partition-independent persistence와
receive-only private topic policy를 local Supabase에서 실제 검증한다.

## 산출물

| 파일 | 변경 요약 |
|---|---|
| `src/domain/event/competition-realtime.ts` | strict `competition.room-updated` mutation을 추가하고, 같은 Competition의 Room aggregate invalidation만 revision 비교를 우회한다. |
| `src/app/_resources/event-competition-realtime-client.ts` | strict parse 뒤 optional `isObservedResource` predicate로 subscription topic과 payload resource를 분리한다. |
| `src/app/_resources/event-competition-realtime.tsx` | `subscriptionResources`, `observedResources`, `aggregateKey`를 분리하고 snapshot completion key에 aggregate projection을 포함한다. |
| `src/app/e/[eventCode]/event-console.tsx` | Event topic 하나를 구독하고 Event+linked Competition revisions와 roomCounts를 관찰한다. |
| `src/app/c/[competitionCode]/competition-console.tsx` | Competition topic 하나를 구독하고 node roomPhase aggregate를 snapshot key로 제공한다. |
| `src/server/competition/application-service.ts` | 모든 canonical Competition mutation result에 optional `ownerEventId`를 server layer에서 projection한다. |
| `src/app/_actions/competition/actions.ts` | payload resource는 Competition으로 유지하고 optional owner Event를 typed transport topic으로 전달한다. |
| `src/server/data/realtime/event-competition-publisher.ts` | own topic+typed extra topics를 dedupe하고 한 1초 controller/signal로 병렬 전송한 뒤 `allSettled` 결과를 처리한다. |
| `src/server/room/application-service.ts` | canonical Room metadata phase가 바뀐 competition-owned commit만 post-commit invalidator를 authoritative publication과 병렬 실행한다. |
| `src/server/room/competition-phase-invalidator.ts` | 현재 Competition revision·owner Event를 abortable lookup하고 `competition.room-updated`를 typed topics로 발행한다. |
| `src/server/room/composition.ts` | concrete Competition store와 Event publisher를 Room phase invalidator에 조립한다. |
| `src/server/competition/document-store.ts` | Competition `find`에 optional AbortSignal 계약을 추가한다. |
| `src/server/data/supabase/competition-store.ts` | PostgREST query에 caller `.abortSignal()`을 연결한다. |
| `src/server/room/snapshot-projector.ts` | competition-owned Room link를 실제 `/c/{viewCode}` route로 고친다. |
| `src/domain/room/events.ts` | authoritative realtime Competition link를 strict app-relative `/c/{22-char-code}`로 검증한다. |
| `tests/domain/event/realtime.test.ts` | Room aggregate mutation parse·revision exception·normal stale/unrelated gate를 검증한다. |
| `tests/domain/event/realtime-lifecycle.test.ts` | Event topic의 linked Competition payload 수신과 unlinked·malformed 거부를 검증한다. |
| `tests/ui/event-competition.test.ts` | Event·Competition one-channel 및 roomCounts·roomPhase aggregate config를 검증한다. |
| `tests/server/data/realtime/event-competition-publisher.test.ts` | multi-topic 병렬 시작, dedupe, identical body, shared signal, partial failure, pre-abort를 검증한다. |
| `tests/server/competition/application-service.test.ts` | event-owned ownerEventId projection과 standalone absence를 검증한다. |
| `tests/domain/room/room-realtime-mutations.test.ts` | setup→league, explicit·automatic completion, CAS retry, failure·abort phase invalidation과 route를 검증한다. |
| `tests/server/room/competition-phase-invalidator.test.ts` | abortable lookup, strict payload, owner Event route와 pre-abort를 검증한다. |
| `tests/integration/supabase/realtime-publish.test.ts` | action routing, concrete invalidator wiring, shared request boundary와 partition independence를 검증한다. |

## 본문 변경 정도 / 본문 무손실 여부

코드 작업이므로 문서 원문 변경은 해당 없다.

- payload는 `{resource, revision, mutation}` strict schema를 유지하며 owner Event ID와 route
  정보를 넣지 않는다.
- private channel, anonymous authenticated receive-only, client publish 거부를 유지한다.
- normal Event·Competition mutation은 계속 `event.revision > current.revision`을 요구한다.
- `competition.room-updated`만 같은 Competition에서 edge-triggered refresh를 허용한다.
- Room score·member·setting 등 phase가 바뀌지 않는 high-frequency commit은 parent
  invalidation을 발행하지 않는다.
- DB RPC, trigger, `supabase/schema.sql`, `realtime.messages` insert는 변경하지 않는다.
- Event·Competition·Room 화면 layout과 사용자 문구는 변경하지 않는다.

## 검증 결과

### PIN과 계약 보정

Stage 2 publisher deadline 추가 뒤 broader integration source assertion 하나가 여전히
`AbortController`를 금지해 41/42로 실패했다. raw HTTP URL·auth header 조립 금지는
유지하고, behavior-tested publisher timeout은 허용하도록 보정했다.

- RED — 41/42, stale source-boundary assertion
- GREEN PIN — aggregate 후보 tests 42/42
- 근거:
  - `/tmp/ttscore-task207-evidence/stage3/pin-contract-red.log`
  - `/tmp/ttscore-task207-evidence/stage3/pin.log`

### RED

- owner projection: Event-owned mutation result `ownerEventId` actual
  `undefined`, expected Event ID
- aggregate client/domain/UI: tests 30, pass 26, fail 4
  - Room aggregate revision exception
  - linked Competition payload acceptance
  - one Event subscription
  - Competition roomPhase aggregate key
- publisher fan-out: tests 7, pass 3, fail 4
  - second route, shared signal, all-settlement, pre-abort
- Room phase invalidation: tests 18, pass 12, fail 6
  - setup→league, explicit·automatic completion, CAS retry, failure, budget abort
- action routing: ownerEventId와 typed Event topics 부재
- concrete invalidator: module·composition·abortable lookup 부재
- competition-owned authoritative snapshot: invalid `/competition/` route와 absolute URL schema

근거:

- `/tmp/ttscore-task207-evidence/stage3/owner-projection-red.log`
- `/tmp/ttscore-task207-evidence/stage3/aggregate-client-red.log`
- `/tmp/ttscore-task207-evidence/stage3/publisher-fanout-red.log`
- `/tmp/ttscore-task207-evidence/stage3/room-phase-red.log`
- `/tmp/ttscore-task207-evidence/stage3/action-routing-red.log`
- `/tmp/ttscore-task207-evidence/stage3/concrete-invalidator-red.log`
- `/tmp/ttscore-task207-evidence/stage3/room-route-red.log`

### GREEN

실행 명령:

```bash
node --env-file-if-exists=.env --test \
  tests/domain/event/realtime.test.ts \
  tests/domain/event/realtime-lifecycle.test.ts \
  tests/domain/event/realtime-refresh-controller.test.ts \
  tests/ui/event-competition.test.ts \
  tests/server/data/realtime/event-competition-publisher.test.ts \
  tests/server/competition/application-service.test.ts \
  tests/domain/room/room-realtime-mutations.test.ts \
  tests/server/room/competition-phase-invalidator.test.ts \
  tests/integration/supabase/realtime-publish.test.ts
pnpm lint
pnpm exec tsc --noEmit
pnpm build
git diff --check
```

결과:

- OK — targeted tests 74, suites 8, pass 74, fail 0, skipped 0
- OK — Biome 330 files, 오류 0
- OK — TypeScript `--noEmit`, 오류 0
- OK — Next.js 16.2.10 production build, compile 성공, static page 12/12
- OK — `git diff --check`, 출력 없음
- 근거: `/tmp/ttscore-task207-evidence/stage3/final-green.log`

주요 focused 결과:

- aggregate client/domain/UI 32/32
- publisher 7/7
- Competition owner projection 4/4
- Room phase+publisher 22/22
- concrete invalidator integration 1/1, unit 2/2
- competition-owned route 1/1

### local Supabase 실제 검증

Docker CLI가 설치되지 않아 Podman 5.7.0과 podman-compose 1.6.0을 temporary
Docker-compatible shim으로 사용했다.

실행 명령:

```bash
PATH=<temporary-shim>:$PATH pnpm supabase:verify -- -p ttscore-supabase-207
node --conditions=react-server --env-file=.env.local \
  /tmp/ttscore-task207-evidence/stage3/local-multi-topic.mjs
```

결과:

- OK — JSONB compatibility와 v4 single-write
- OK — Event·Competition atomic creation, ownership, IDOR, runtime Room,
  idempotency, rollback
- OK — `realtime.messages` current partition 제거 뒤 Room save 성공
- OK — private receive-only와 anonymous client publish 거부
- OK — Competition topic과 owner Event topic이 strict 동일 payload 수신
- OK — multi-topic driver:

```json
{"competitionTopicReceived":true,"eventTopicReceived":true,"payloadsEqual":true,"anonymousPublish":"timed out"}
```

- 근거: `/tmp/ttscore-task207-evidence/stage3/local-supabase.log`

### cleanup

- Podman containers 0
- Podman project networks 0
- `.env.local` 삭제
- temporary Docker shim·directory 삭제
- background `supabase:up` session 종료
- 남은 process·project resource 없음
- 근거: `/tmp/ttscore-task207-evidence/stage3/cleanup.log`

## 잔여 위험

- `competition.room-updated`는 Room phase edge event라 Competition revision보다 낮아도
  refresh한다. phase 변화로만 발행 범위를 제한했지만 지연·중복 event는 추가 refresh
  하나를 만들 수 있다.
- Event snapshot은 Event·Competition·Room cross-resource transaction snapshot이 아니다.
  Stage 2 dirty trailing refresh와 polling이 최종 수렴을 담당한다.
- owner Competition lookup과 dual-topic HTTP publication은 Room의 남은 500ms budget을
  공유한다. budget 소진 시 parent 화면은 polling까지 지연되지만 Room DB commit은
  보존된다.
- local Supabase는 Podman compatibility 경로로 검증했다. production hosted latency와
  browser WebSocket lifecycle은 Stage 4 actual browser·50회 측정 전까지 남는다.
- Event·Competition 페이지가 실제 DOM에서 one-channel aggregate update를 표시하는지는
  Stage 4 두 browser context QA에서 확인한다.

## 다음 단계 영향

- Stage 4 Event·Competition browser QA는 linked Competition 수와 무관하게 Event channel
  하나인지 확인한다.
- Room phase transition 뒤 Event roomCounts와 Competition node roomPhase가 polling
  interval 전에 바뀌는지 확인한다.
- normal Competition mutation은 revision gate를 유지하고 Room aggregate mutation만
  edge-triggered refresh인지 action log로 구분한다.
- 50회 latency 측정은 Room high-frequency path를 기준으로 하며 aggregate invalidation이
  score-only mutation에 발행되지 않는지 함께 확인한다.
- Stage 4 cleanup은 Podman fallback을 사용할 때도 container·network·env·shim을 모두
  제거해야 한다.

## 승인 요청

- Stage 3 산출물과 RED→GREEN·local Supabase·multi-topic surface·cleanup 결과를 승인하면
  Stage 4 실제 브라우저와 50회 성능 검증으로 진행한다.
