# 단계 보고서 — Task #202 Stage 2

GitHub Issue: [#202](https://github.com/kdm1jkm/ttscore/issues/202)
구현계획서: [`task_202_impl.md`](../plans/task_202_impl.md)
Stage: 2

## 단계 목적

Stage 1에서 고정한 Room 및 Event·Competition publisher 외부 계약을 유지하면서 Supabase Realtime HTTP Broadcast endpoint, 인증 headers, JSON body와 `fetch` 호출 중복을 하나의 최소 server-only 요청 helper로 추출한다.

Domain parser, topic/event name, publisher별 typed HTTP 오류, Room timeout/abort/timer cleanup과 Event·Competition의 timeout 미적용은 기존 adapter에 유지한다.

## 산출물

| 파일 | 변경 요약 |
|---|---|
| `src/server/data/realtime/supabase-broadcast-request.ts` | encoded private endpoint, POST headers, JSON 직렬화와 injected fetch만 소유하는 공용 server-only helper를 추가했다. |
| `src/server/data/realtime/room-publisher.ts` | Room parser/topic/event, environment, timeout/abort와 typed 오류를 유지하고 공용 helper에 request 전송만 위임했다. |
| `src/server/data/realtime/event-competition-publisher.ts` | Event·Competition parser/topic/event, environment와 typed 오류를 유지하고 signal 없이 공용 helper를 호출한다. |
| `tests/integration/supabase/realtime-publish.test.ts` | 두 adapter에 request 조립이 중복돼야 한다는 기존 구조 assertion을 공용 server-only 경계와 책임 분리 assertion으로 교체했다. |

## 본문 변경 정도 / 본문 무손실 여부

공개 publisher factory, options property, event schema, topic/event name, typed error class/message/code/status와 timeout policy는 변경하지 않았다.

공용 helper는 `Response`와 원래 fetch rejection을 그대로 반환하며 `response.ok`, retry, timeout, environment lookup, logging 또는 domain parsing을 해석하지 않는다. Room만 `AbortSignal`을 전달하고 Event·Competition은 signal을 생략하므로 기존 비대칭 동작을 유지한다.

## 검증 결과

### 구조 RED

실행 명령:

```bash
node --env-file-if-exists=.env --test --test-name-pattern='server actions use one server-only Supabase Broadcast request boundary' tests/integration/supabase/realtime-publish.test.ts
```

결과:

- RED — expected `true`, actual `false`
- 실패 위치: 공용 helper 파일 존재 assertion
- syntax/import 오류가 아니라 계획된 server-only 요청 경계가 아직 없어서 실패했다.

### 최소 GREEN 구현

공용 helper 책임:

- `import "server-only"`
- topic/event path segment `encodeURIComponent`
- `/realtime/v1/api/broadcast/.../events/...`
- `private=true`
- `POST`
- `Authorization`, `apikey`, `Content-Type`
- `JSON.stringify`
- injected `fetchImpl`
- caller가 제공한 경우에만 `AbortSignal`

Adapter에 남은 책임:

- Room: `parseRoomRealtimeLiveEvent`, topic/event 계산, environment, `AbortController`, timer, timeout/HTTP typed error
- Event·Competition: `parseEventCompetitionRealtimeEvent`, resource topic/event 계산, environment, HTTP typed error, timeout 미적용

### Targeted GREEN

실행 명령:

```bash
node --env-file-if-exists=.env --test tests/server/data/realtime/room-publisher.test.ts tests/server/data/realtime/event-competition-publisher.test.ts
node --env-file-if-exists=.env --test tests/integration/supabase/realtime-publish.test.ts
pnpm exec biome check src/server/data/realtime/supabase-broadcast-request.ts src/server/data/realtime/room-publisher.ts src/server/data/realtime/event-competition-publisher.ts tests/server/data/realtime/room-publisher.test.ts tests/server/data/realtime/event-competition-publisher.test.ts tests/integration/supabase/realtime-publish.test.ts
pnpm lint
pnpm exec tsc --noEmit
git diff --check
```

결과:

- publisher parity: OK — tests 6, suites 2, pass 6, fail 0
- Supabase integration/architecture contract: OK — tests 10, suite 1, pass 10, fail 0
- changed-file Biome: OK — 6 files, no fixes
- full lint: OK — 325 files, no fixes
- TypeScript compiler: OK — exit 0
- diff check: OK — 빈 출력

Stage 1 parity assertions가 extraction 뒤에도 다음을 동일하게 확인했다.

- Room/Event·Competition exact encoded URL
- Authorization/apikey/Content-Type와 JSON body
- publisher별 typed HTTP status error
- Room abort/typed timeout/timer cleanup
- Event·Competition `signal === undefined`

### LSP

- `src/server/data/realtime/`: 5 files scanned, errors 0, diagnostics 0
- `tests/integration/supabase/`: 5 files scanned, errors 0, diagnostics 0

### Self-review

- helper는 한 번의 Supabase Broadcast request만 표현하며 event bus, retry, repository 또는 transport framework를 추가하지 않았다.
- request descriptor는 두 publisher가 공유하는 실제 domain request type으로 명명했다.
- `requiredEnvironment`는 이번 request helper의 필수 책임이 아니므로 각 adapter에 유지했다.
- response body, endpoint 문자열 또는 secret을 오류·로그에 추가하지 않았다.
- `.omo/`는 수정하거나 stage하지 않았다.

## 잔여 위험

- 전체 coverage/core coverage와 production build는 Stage 3 통합 검증에서 아직 실행해야 한다.
- 실제 module driver와 production `/health` HTTP surface 검증 및 server/temp artifact cleanup이 남아 있다.
- helper의 실제 request shape는 targeted tests로 고정됐지만 Stage 3의 테스트 외 module invocation으로 한 번 더 확인한다.

## 다음 단계 영향

- Stage 3는 source 기능을 확대하지 않고 전체 lint·coverage·build, 실제 publisher module driver와 포트 `10202` production HTTP 검증을 수행한다.
- QA module driver와 production server를 생성할 때 즉시 cleanup todo를 등록하고 PID, port, temp path receipt를 기록한다.
- Stage 3에서 Task #202로 인한 실패가 발견된 경우에만 최소 source/test 수정 후 영향을 받은 검증을 다시 실행한다.

## 승인 요청

- 공용 helper의 제한된 책임, 두 publisher adapter의 policy 보존, 구조 RED→GREEN과 targeted 검증 결과를 승인하면 Stage 3 통합 검증과 실제 surface QA로 진행한다.
