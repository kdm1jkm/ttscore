# 단계 보고서 — Stage 2 Event·Competition refresh와 subscription lifecycle

GitHub Issue: [#207](https://github.com/kdm1jkm/ttscore/issues/207)
구현계획서: [`task_207_impl.md`](../plans/task_207_impl.md)
Stage: 2

## 단계 목적

Event·Competition publisher의 무제한 HTTP 대기, session·anonymous Auth·`setAuth`·subscribe
status의 무제한 attempt, 다중 target의 중복 Auth, refresh 진행 중 후속 event 유실,
retry exhaustion 뒤 push 복구 불능을 deterministic RED로 재현하고 해결한다.

Event·Competition document와 revision은 계속 Postgres SOT로 유지한다. Browser는 private
Broadcast를 invalidation으로만 사용하고 snapshot refresh·polling으로 수렴한다.

## 산출물

| 파일 | 변경 요약 |
|---|---|
| `src/server/data/realtime/event-competition-publisher.ts` | 1초 request deadline, AbortController signal, typed `http | timeout` error와 timer cleanup을 추가한다. |
| `src/app/_resources/event-competition-realtime-client.ts` | generation-scoped 10초 attempt timer, phase diagnostic, client-keyed Auth single-flight, exhaustion-gated callable `resume()` handle을 추가한다. |
| `src/app/_resources/event-competition-refresh-controller.ts` | pending·dirty·snapshot receipt·5초 hard fallback을 관리하고 정확히 한 trailing refresh를 실행하는 pure controller를 추가한다. |
| `src/app/_resources/event-competition-realtime.tsx` | inline 250ms lock을 controller로 교체하고 snapshot revision 수렴, visibility·online resume·refresh, cleanup을 연결한다. |
| `src/domain/event/competition-realtime.ts` | refresh 5초 hard fallback과 subscription attempt 10초 정책을 명시한다. |
| `tests/server/data/realtime/event-competition-publisher.test.ts` | never-resolving fetch의 1초 abort·typed timeout·timer cleanup RED→GREEN을 추가한다. |
| `tests/domain/event/realtime-lifecycle.test.ts` | 네 pending phase deadline, Auth single-flight, exhaustion resume·dispose RED→GREEN을 추가한다. |
| `tests/domain/event/realtime-refresh-controller.test.ts` | 기존 coalescing characterization과 dirty trailing refresh RED→GREEN을 추가한다. |
| `tests/domain/event/realtime.test.ts` | 제거된 `refreshPendingRef` source detail assertion을 behavior controller test로 대체한다. |

## 본문 변경 정도 / 본문 무손실 여부

코드 작업이므로 문서 원문 변경은 해당 없다.

- private topic, `event-competition:changed` event name, strict payload와 resource revision
  gate를 유지한다.
- retry exponential delay·30초 cap·120초 window와 generation cleanup을 유지한다.
- HTTP URL·headers·body와 non-OK error 의미를 유지한다.
- anonymous token, Supabase key, raw payload를 새 diagnostic이나 log에 포함하지 않는다.
- `router.refresh()` invalidation과 foreground polling을 유지한다.
- Event·Competition 화면의 UI·문구·layout은 변경하지 않는다.
- DB RPC, schema, `realtime.messages` policy는 변경하지 않는다.

## 검증 결과

### PIN

실행 명령:

```bash
node --env-file-if-exists=.env --test \
  tests/domain/event/realtime.test.ts \
  tests/domain/event/realtime-lifecycle.test.ts \
  tests/server/data/realtime/event-competition-publisher.test.ts
```

결과:

- OK — tests 18, pass 18, fail 0
- OK — Biome 7 files
- 기존 private payload, retry, `SUBSCRIBED` refresh, publisher request 계약을 고정했다.
- 근거: `/tmp/ttscore-task207-evidence/stage2/pin.log`

### RED

publisher:

- never-resolving fetch의 timer delays actual `[]`, expected `[1000]`
- RED — tests 3, pass 2, fail 1
- 근거: `/tmp/ttscore-task207-evidence/stage2/publisher-red.log`

lifecycle:

- session lookup, anonymous sign-in, `setAuth`, silent subscribe의 pending delays가 모두
  actual `[]`, expected `[10000]`
- concurrent Auth actual `{anonymous:2, auth:2}`, expected `{anonymous:1, auth:1}`
- exhausted subscription `resume` actual `undefined`, expected `function`
- RED — tests 11, pass 5, fail 6
- 근거: `/tmp/ttscore-task207-evidence/stage2/lifecycle-red.log`

refresh:

- behavior-preserving controller extraction 뒤 pending refresh 중 두 event를 추가했다.
- snapshot 수렴 후 refresh actual `["realtime"]`, expected
  `["realtime","realtime"]`
- RED — tests 2, pass 1, fail 1
- 근거: `/tmp/ttscore-task207-evidence/stage2/refresh-red.log`

### GREEN

실행 명령:

```bash
node --env-file-if-exists=.env --test \
  tests/domain/event/realtime-refresh-controller.test.ts \
  tests/domain/event/realtime.test.ts \
  tests/domain/event/realtime-lifecycle.test.ts \
  tests/server/data/realtime/event-competition-publisher.test.ts
pnpm lint
pnpm exec tsc --noEmit
pnpm build
git diff --check
```

결과:

- OK — targeted tests 27, suites 4, pass 27, fail 0, skipped 0
- OK — Biome 328 files, 오류 0
- OK — TypeScript `--noEmit`, 오류 0
- OK — Next.js 16.2.10 production build, compile 성공, static page 12/12
- OK — `git diff --check`, 출력 없음
- OK — production LSP:
  - realtime client error 0
  - domain policy error 0
  - publisher error 0
  - component/controller fresh diagnostics는 3초 timeout
- 근거: `/tmp/ttscore-task207-evidence/stage2/final-green.log`

### 실제 module surface

첫 plain Node 실행은 `server-only` package가 server module의 client import를 의도대로
거부했다. 실제 React server condition을 적용해 같은 driver를 다시 실행했다.

실행 명령:

```bash
node --conditions=react-server \
  /tmp/ttscore-task207-evidence/stage2/manual-driver.mjs
```

결과:

```json
{"trailingRefreshes":["realtime","realtime"],"authCalls":{"anonymous":1,"setAuth":1},"resumedChannels":1,"publisherTimeout":"timeout"}
```

- OK — dirty event 여러 개가 trailing refresh 하나로 합쳐졌다.
- OK — concurrent subscription의 anonymous sign-in·`setAuth`가 각각 1회였다.
- OK — exhausted subscription이 resume generation 하나를 만들었다.
- OK — publisher가 typed `timeout`으로 종료하고 timer를 정리했다.
- cleanup — subscriptions dispose, fake timer 0, child process 종료
- 근거: `/tmp/ttscore-task207-evidence/stage2/manual-surface.log`

## 잔여 위험

- visibility·online browser event가 실제 Supabase WebSocket exhaustion 뒤 push를 복구하는
  동작은 Stage 4 실제 브라우저 failure-path QA 전까지 module wiring 계약이다.
- refresh 5초 hard fallback과 1초 publisher deadline의 hosted latency 영향은 Stage 4
  50회 측정 전까지 local 기준이다.
- Auth single-flight는 `createSupabaseEventCompetitionRealtime` adapter instance별
  WeakMap이다. production은 browser singleton adapter를 사용하며 해당 경계를 유지해야
  한다.
- Event page의 linked Competition별 channel fan-out과 parent invalidation 누락은 Stage 3
  범위로 남아 있다.
- component/controller 일부 LSP fresh diagnostics는 timeout됐으나 TypeScript 전체
  검사와 production build는 green이다.

## 다음 단계 영향

- Stage 3은 Event page subscription resource와 observed revision resource를 분리해 event
  aggregate topic 하나로 줄인다.
- aggregate subscriber도 같은 Auth single-flight와 callable resume handle을 사용한다.
- competition·owned Room invalidation burst는 refresh controller의 dirty trailing
  semantics으로 합쳐야 한다.
- multi-topic publication은 Event publisher의 1초 deadline을 전체 fan-out에서 공유해야
  하고 DB 저장을 rollback하지 않아야 한다.
- component cleanup은 visibility·online listener, subscription handle, refresh/polling
  timer를 모두 제거해야 한다.

## 승인 요청

- Stage 2 산출물과 RED→GREEN·module surface·검증 결과를 승인하면 Stage 3 Event aggregate
  invalidation과 local Supabase 통합으로 진행한다.
