# 구현계획서 — Task #202

수행계획서: [`task_202.md`](task_202.md)
GitHub Issue: [#202](https://github.com/kdm1jkm/ttscore/issues/202)

## 단계 개요

| Stage | 제목 | 주요 산출 | 검증 |
|---|---|---|---|
| 1 | Publisher 외부 계약 PIN과 mutation RED | room/event parity tests | characterization GREEN, mutation RED, 복구 GREEN |
| 2 | 공용 Broadcast 요청 헬퍼 추출 | `supabase-broadcast-request.ts`, 두 publisher adapter | 구조 RED→GREEN, focused tests, integration, lint |
| 3 | 통합 검증과 실제 surface 확인 | 전체 검증, production HTTP/module QA, cleanup | lint·coverage·build, curl, module driver |

## 문서 위치 확인

| 파일 | 수행계획서상 선택 위치 | Stage 산출물 경로 | 일치 여부 | 비고 |
|---|---|---|---|---|
| 공식 제품·API·아키텍처 문서 | 변경 없음 | 해당 없음 | OK | 이미 확정된 외부 계약을 보존하는 내부 구조 변경이므로 공식 문서를 수정하지 않는다. |
| 구현계획서 | `mydocs/plans/` | `mydocs/plans/task_202_impl.md` | OK | 세 Stage의 mutation proof, 구현 순서와 검증 명령을 고정한다. |
| 단계 완료 보고 | `mydocs/working/` | `mydocs/working/task_202_stage{N}.md` | OK | 각 Stage test/source/증거를 한 커밋에 묶는다. |
| 최종 결과 보고 | `mydocs/report/` | `mydocs/report/task_202_report.md` | OK | 전체 수용 기준, 실제 surface와 cleanup 증거를 보존한다. |

## 공통 변경 원칙

- 외부 동작과 Supabase HTTP 계약을 먼저 characterization한 뒤 구조만 바꾼다.
- 공용 helper는 endpoint, 인증 헤더, JSON body와 한 번의 `fetch` 호출만 소유한다.
- Room과 Event·Competition의 parser, topic/event name, 공개 factory, typed error와 timeout policy는 각 publisher에 유지한다.
- Room의 injected timer와 `AbortController`를 유지하고 Event·Competition에는 새 timeout이나 signal을 추가하지 않는다.
- 공용 helper는 `Response`와 원래 fetch rejection을 그대로 돌려주며 publisher-specific 오류를 만들지 않는다.
- 외부 payload는 기존 Zod parser에서 한 번만 파싱한다. 공용 helper에서 재검증하거나 payload type hierarchy를 추가하지 않는다.
- 테스트 expected URL/header/body는 production helper로 재계산하지 않고 fixture 입력에서 독립적으로 명시한다.
- 비동기 timeout 테스트는 기존 `FakeTimers`와 `AbortSignal` event를 사용한다. fixed sleep과 wall-clock polling을 추가하지 않는다.
- 임시 mutation은 `apply_patch`로 하나씩 적용하고 RED 원문을 notepad에 기록한 직후 정확히 되돌린다. mutation은 commit하거나 다른 mutation과 겹치지 않는다.
- TypeScript 변경 전에 programming TypeScript reference와 설치된 Next.js 문서를 읽는다. `node_modules/next/dist/docs/`가 없으면 package 내부에서 관련 서버 경계 문서를 다시 탐색하고, 찾지 못하면 소스 변경 전에 그 사실과 대체 근거를 보고한다.
- 각 Stage 종료 시 `task-stage-report` 절차로 변경과 `mydocs/working/task_202_stage{N}.md`를 함께 검증·커밋하고 다음 Stage 승인을 받는다.
- 기존 미추적 `.omo/`는 수정, 삭제, 이동, stage 또는 commit하지 않는다.

## Stage 1 — Publisher 외부 계약 PIN과 mutation RED

### 산출물

신규:

- `tests/server/data/realtime/event-competition-publisher.test.ts`
- `mydocs/working/task_202_stage1.md`

수정:

- `tests/server/data/realtime/room-publisher.test.ts`

### PIN 1 — Room 성공·HTTP 오류·timeout 계약

테스트 ID:

- `room publisher sends the existing encoded private Broadcast request`
- `room publisher maps a non-OK response to its typed HTTP error`
- 기존 `publisher aborts a Broadcast request at the configured deadline`
- 기존 `successful Broadcast clears its deadline timer`

fixture:

- Room rejected event:
  - room code `0190f000-0000-7000-8000-000000000010`
  - mutation ID `0190f000-0000-7000-8000-000000000099`
  - event name `room:rejected`
- 환경:
  - Supabase URL `https://example.supabase.co/base`
  - secret fixture `server-secret`
- 성공 request PASS:
  - URL `https://example.supabase.co/realtime/v1/api/broadcast/room%3A0190f000-0000-7000-8000-000000000010/events/room%3Arejected?private=true`
  - method `POST`
  - `Authorization: Bearer server-secret`
  - `apikey: server-secret`
  - `Content-Type: application/json`
  - body는 parser가 반환한 rejected event의 정확한 JSON
  - signal이 존재하며 성공 뒤 abort되지 않음
- HTTP 오류 PASS:
  - status `503`
  - `SupabaseRealtimeBroadcastError`
  - `code === "http"`, `status === 503`
- timeout PASS:
  - injected timer `2_500ms`
  - signal abort
  - `SupabaseRealtimeBroadcastError`
  - `code === "timeout"`, `status === undefined`
  - timer 0개

### PIN 2 — Event·Competition 성공·HTTP 오류·timeout 미적용 계약

테스트 ID:

- `event competition publisher sends the existing encoded private Broadcast request`
- `event competition publisher maps a non-OK response to its typed HTTP error`

fixture:

- Competition event:
  - resource kind `competition`
  - code `0190f000-0000-7000-8000-000000000164`
  - revision `2`
  - mutation `competition.dsl-saved`
- 환경:
  - Supabase URL `https://example.supabase.co/base`
  - secret fixture `server-secret`
- 성공 request PASS:
  - URL `https://example.supabase.co/realtime/v1/api/broadcast/competition%3A0190f000-0000-7000-8000-000000000164/events/event-competition%3Achanged?private=true`
  - Room과 동일한 세 header 및 `POST`
  - body는 parser가 반환한 competition event의 정확한 JSON
  - `RequestInit.signal === undefined`
- HTTP 오류 PASS:
  - status `502`
  - `SupabaseEventCompetitionRealtimeBroadcastError`
  - `code === "http"`, `status === 502`

### Mutation proof

각 mutation은 production 파일 하나에 일시 적용하고 focused test가 assertion 이유로 실패하는지 확인한 뒤 즉시 복구한다.

1. `room-publisher.ts`: `endpoint.searchParams.set("private", "true")`를 일시 제거
   - RED PASS 조건: Room exact URL assertion이 `?private=true` 차이로 실패
2. `event-competition-publisher.ts`: event name을 일시적으로 `"event-competition:wrong"`으로 변경
   - RED PASS 조건: Event exact encoded URL assertion이 event segment 차이로 실패
3. `event-competition-publisher.ts`: `apikey` header를 일시 제거
   - RED PASS 조건: Event headers assertion이 `apikey` 누락으로 실패
4. `room-publisher.ts`: non-OK branch의 `throw`를 일시 제거
   - RED PASS 조건: Room typed HTTP error `assert.rejects`가 실패
5. `event-competition-publisher.ts`: non-OK branch의 `throw`를 일시 제거
   - RED PASS 조건: Event typed HTTP error `assert.rejects`가 실패
6. `room-publisher.ts`: timeout catch의 typed timeout 변환을 일시 우회
   - RED PASS 조건: Room timeout error predicate가 `code === "timeout"` 불일치로 실패

Mutation 복구 후 두 테스트 파일을 함께 실행해 GREEN을 캡처한다. 새 assertion이 해당 mutation에서 실패하지 않으면 fixture/assertion을 수정하고 같은 mutation을 한 번만 다시 실행한다.

### Stage 1 검증

```bash
node --env-file-if-exists=.env --test tests/server/data/realtime/room-publisher.test.ts tests/server/data/realtime/event-competition-publisher.test.ts
pnpm exec biome check tests/server/data/realtime/room-publisher.test.ts tests/server/data/realtime/event-competition-publisher.test.ts
git diff --check
```

- production 소스는 mutation 복구 후 `HEAD`와 동일해야 한다.
- 두 변경 테스트 파일의 LSP diagnostics error 0을 확인한다.
- notepad에 characterization GREEN, mutation 6건 RED와 복구 GREEN의 command/output을 기록한다.

### Stage 1 보고·커밋

`task-stage-report`로 `mydocs/working/task_202_stage1.md`를 작성하고 test 파일과 함께 commit한다.

```text
Task #202 Stage 1: Broadcast publisher 외부 계약 고정
```

## Stage 2 — 공용 Broadcast 요청 헬퍼 추출

### 산출물

신규:

- `src/server/data/realtime/supabase-broadcast-request.ts`
- `mydocs/working/task_202_stage2.md`

수정:

- `src/server/data/realtime/room-publisher.ts`
- `src/server/data/realtime/event-competition-publisher.ts`
- `tests/integration/supabase/realtime-publish.test.ts`

### RED — 공용 server-only 요청 경계

integration test ID:

- `server actions use one server-only Supabase Broadcast request boundary`

기존 코드에서 RED:

- `src/server/data/realtime/supabase-broadcast-request.ts`가 없어 `existsSync` assertion 실패
- 두 publisher가 공용 helper를 import/call하지 않아 adapter wiring assertion 실패
- endpoint/header/body/fetch 조립 문자열이 두 publisher에 남아 중복 부재 assertion 실패

test가 검증할 구조:

- 공용 helper 파일이 존재하고 `import "server-only"`를 포함
- 공용 helper가 `/realtime/v1/api/broadcast/`, `Authorization`, `apikey`, `Content-Type`, `JSON.stringify`와 injected fetch 호출을 소유
- 두 publisher가 `publishSupabaseRealtimeBroadcast`를 import/call
- 두 publisher에 `/realtime/v1/api/broadcast/`, `Authorization`, `apikey`, `Content-Type` 중복이 없음
- 각 publisher의 domain parser, topic/event name과 `BroadcastError` class는 기존 파일에 남음
- Room 파일에는 `AbortController`, timeout error와 timer cleanup이 남음
- Event·Competition 파일에는 timer/`AbortController`가 추가되지 않음

### GREEN — 최소 helper와 두 adapter

신규 helper API:

```ts
export type SupabaseBroadcastFetch = (
  input: string | URL,
  init?: RequestInit,
) => Promise<Response>;

export async function publishSupabaseRealtimeBroadcast(input: {
  readonly body: unknown;
  readonly eventName: string;
  readonly fetchImpl: SupabaseBroadcastFetch;
  readonly secretKey: string;
  readonly signal?: AbortSignal;
  readonly supabaseUrl: string;
  readonly topic: string;
}): Promise<Response>;
```

구현 결정:

- helper에서 `new URL()`과 `encodeURIComponent(topic/eventName)`, `private=true`를 구성한다.
- headers와 `JSON.stringify(input.body)`를 한 번 구성해 `input.fetchImpl`을 호출한다.
- `signal`은 값이 있을 때만 `RequestInit`에 포함한다. `exactOptionalPropertyTypes`에서 `signal: undefined`를 전달하지 않는다.
- helper는 `response.ok`를 검사하거나 typed error를 만들지 않는다.
- helper는 retry, timeout, environment lookup, logging 또는 domain parsing을 소유하지 않는다.
- `SupabaseBroadcastFetch` type은 두 publisher options가 재사용한다.

Room adapter:

- parser, environment lookup, topic/event 계산, `AbortController`, timer와 try/catch/finally를 유지한다.
- 직접 `fetchImpl` 대신 helper를 호출하고 response non-OK를 기존 `SupabaseRealtimeBroadcastError`로 변환한다.

Event·Competition adapter:

- parser, environment lookup, topic/event 계산을 유지한다.
- signal 없이 helper를 호출하고 response non-OK를 기존 `SupabaseEventCompetitionRealtimeBroadcastError`로 변환한다.

### Stage 2 검증

```bash
node --env-file-if-exists=.env --test tests/server/data/realtime/room-publisher.test.ts tests/server/data/realtime/event-competition-publisher.test.ts
node --env-file-if-exists=.env --test tests/integration/supabase/realtime-publish.test.ts
pnpm exec biome check src/server/data/realtime/supabase-broadcast-request.ts src/server/data/realtime/room-publisher.ts src/server/data/realtime/event-competition-publisher.ts tests/server/data/realtime/room-publisher.test.ts tests/server/data/realtime/event-competition-publisher.test.ts tests/integration/supabase/realtime-publish.test.ts
pnpm lint
git diff --check
```

- 신규/변경 TypeScript 파일 LSP diagnostics error 0을 확인한다.
- Stage 1 parity tests가 source extraction 전후 같은 request/error/timeout 결과로 GREEN이어야 한다.
- integration structural RED와 helper extraction GREEN 원문을 notepad에 기록한다.
- diff self-review에서 helper가 publisher policy를 흡수하지 않았고 `.omo/`가 제외됐는지 확인한다.

### Stage 2 보고·커밋

`task-stage-report`로 `mydocs/working/task_202_stage2.md`를 작성하고 source/test와 함께 commit한다.

```text
Task #202 Stage 2: Broadcast 요청 메커니즘 공용화
```

## Stage 3 — 통합 검증과 실제 surface 확인

### 산출물

신규:

- `mydocs/working/task_202_stage3.md`
- `/tmp/ulw-task202-publisher-driver.mjs` — QA 전용, commit 금지, 검증 후 삭제

수정:

- 검증 실패가 Task #202 변경에서 발생한 경우에만 해당 source/test

### 전체 자동 검증

입력이 마지막 GREEN 이후 바뀌지 않았음을 확인한 뒤 한 번 실행한다.

```bash
pnpm lint && pnpm test:coverage && pnpm test:coverage:core && pnpm build
git diff --check
```

PASS:

- lint error/warning 0
- 전체 tests/coverage와 core coverage threshold GREEN
- production build exit 0
- integration Supabase Realtime publish test 포함
- 변경 TypeScript 파일 LSP diagnostics error 0

### 실제 module surface QA

`/tmp/ulw-task202-publisher-driver.mjs`를 `apply_patch`로 생성한다.

driver 동작:

- `node:module`의 `registerHooks`로 `server-only`를 빈 data module에 연결
- 두 publisher module을 실제 import
- fixed environment와 injected `fetchImpl`로 Room 및 Event·Competition publisher를 각각 한 번 호출
- 각 fetch에서 URL, method, 세 header, body와 signal 유무를 독립 expected 값과 비교
- Room never-settling fetch를 injected fake timer로 abort하고 typed timeout error를 확인
- secret fixture 원문을 stdout에 출력하지 않음

실행:

```bash
node --env-file-if-exists=.env /tmp/ulw-task202-publisher-driver.mjs
```

binary PASS observables:

```text
ROOM_REQUEST_OK
EVENT_COMPETITION_REQUEST_OK
ROOM_TIMEOUT_OK
```

세 줄이 모두 출력되고 exit 0이어야 한다. output을 notepad에 기록한 뒤 driver 파일을 삭제한다.

### Production HTTP surface QA

사전 확인:

```bash
lsof -i :10202
```

PASS: 기존 listener가 없다.

서버:

```bash
pnpm start -p 10202
```

서버 로그의 ready event를 `monitor`로 구독한 뒤:

```bash
curl -i http://127.0.0.1:10202/health
```

binary PASS:

- status line `HTTP/1.1 200`
- header `content-type: application/json`
- body `{"status":"ok"}`

### Cleanup

- production server process tree 종료
- `kill -0 <pid>`가 non-zero인지 확인
- `lsof -i :10202`가 빈 출력인지 확인
- `/tmp/ulw-task202-publisher-driver.mjs` 삭제 확인
- browser, Supabase container, tmux session은 생성하지 않았음을 기록
- notepad에 PID, port와 temp path별 cleanup receipt를 append

### 최종 self-review

이번 작업은 HEAVY지만 사용자 요청 `ulw-plan`이 만든 `.omo/plans` plan이 없으므로 plan-gated reviewer를 호출하지 않는다. 대신:

- `git diff origin/main...HEAD` 전체 재검토
- 수행계획서의 수용 기준별 RED/GREEN/실제 surface/cleanup 증거 대조
- helper가 외부 계약이나 publisher policy를 바꾸지 않았는지 확인
- secret, broad abstraction, fixed sleep, skipped test, suppression이 없는지 확인
- `.omo/`가 모든 commit에서 제외됐는지 확인

### Stage 3 검증

```bash
pnpm lint && pnpm test:coverage && pnpm test:coverage:core && pnpm build
node --env-file-if-exists=.env /tmp/ulw-task202-publisher-driver.mjs
curl -i http://127.0.0.1:10202/health
git diff --check
```

### Stage 3 보고·커밋

`task-stage-report`로 `mydocs/working/task_202_stage3.md`를 작성한다. Stage 3에서 source/test 수정이 없으면 보고서만 commit한다.

```text
Task #202 Stage 3: 통합 검증과 실제 surface 확인
```

## 검증과 보고 절차

- Stage 1 시작 전 설치된 Next.js 문서와 programming TypeScript reference 확인 결과를 notepad와 단계 보고서에 기록한다.
- Stage별 RED/PIN/GREEN output은 해당 단계 production 변경 전에 순서대로 캡처한다.
- 각 Stage 종료 시 `task-stage-report`를 읽고 단계 보고서, 변경과 검증을 한 commit에 묶는다.
- 다음 Stage는 작업지시자의 명시 승인을 받은 뒤 시작한다.
- Stage 3 승인 뒤 `task-final-report`로 `mydocs/report/task_202_report.md`, 최종 검증, publish branch, PR과 merge 승인 절차를 수행한다.
- Issue #202는 PR 본문의 `Closes #202`와 merge 후 GitHub 자동 종료 결과로만 완료 처리한다.

## 커밋

- 구현계획서: `Task #202: 구현계획서 작성`
- Stage 1: `Task #202 Stage 1: Broadcast publisher 외부 계약 고정`
- Stage 2: `Task #202 Stage 2: Broadcast 요청 메커니즘 공용화`
- Stage 3: `Task #202 Stage 3: 통합 검증과 실제 surface 확인`
- 최종 보고서: `Task #202: 최종 보고서 작성`

모든 commit은 repository convention과 omo attribution footer를 사용하고, `.omo/`를 stage하지 않는다.

## 단계 의존성

- Stage 1은 구현계획서 승인 후 시작한다.
- Stage 2는 Stage 1 테스트·mutation 증거·보고서 commit 승인 후 시작한다.
- Stage 3은 Stage 2 helper extraction·GREEN·보고서 commit 승인 후 시작한다.
- 최종 보고와 PR은 Stage 3 전체 검증·실제 surface·cleanup·보고서 commit 승인 후 시작한다.

## 위험과 대응

- **characterization test가 회귀를 잡지 못함**: expected 값을 output에서 재계산하지 않고 fixture에서 독립 명시하며, seam별 mutation에서 정확한 assertion failure를 요구한다.
- **Event·Competition에 timeout이 생김**: helper는 자체 timer를 만들지 않고 Event adapter는 signal을 넘기지 않는다. 성공 request test가 `signal === undefined`를 고정한다.
- **Room timeout mapping 손실**: `AbortController`와 typed timeout catch는 Room에 남기고 기존 fake timer test와 mutation으로 증명한다.
- **publisher별 HTTP 오류가 공용 오류로 합쳐짐**: helper는 `response.ok`를 해석하지 않고 각 adapter가 기존 error class와 status를 만든다.
- **integration test가 구현 문구에 과결합**: 외부 contract가 아니라 helper file 존재, server-only 경계, adapter wiring과 책임 분리를 검증하며 세부 함수 본문 순서를 pin하지 않는다.
- **bare fetch 규칙과 기존 외부 계약 충돌**: 새 transport dependency를 도입하면 범위와 동작이 커지므로 기존 injected fetch seam을 그대로 이동한다. timeout/retry 정책은 publisher별 기존 계약을 유지한다.
- **Next.js 문서 부재**: `node_modules/next/dist/docs/`를 다시 탐색하고 없으면 source edit 전에 중단해 repository의 강제 규칙을 충족할 대체 경로를 작업지시자에게 확인한다.
- **QA 자원 누수**: server와 temp driver 생성 즉시 cleanup todo를 추가하고 PID, port, path cleanup receipt 없이는 Stage 3을 완료하지 않는다.
- **기존 `.omo/` 혼입**: 모든 staging은 explicit path로 수행하고 commit 전 `git status --short`와 staged diff를 검토한다.

## 승인 요청 사항

- Stage 1의 characterization test 6개와 production seam mutation 6건
- Stage 2의 helper API, publisher별 책임 유지와 integration 구조 RED→GREEN
- Stage 3의 exact full validation, module driver, `/health` HTTP scenario와 cleanup
- 각 Stage별 보고·commit·승인 경계와 위 commit 메시지
- 공식 문서 변경 없음과 `.omo/` 보존

승인 후 Stage 1만 시작하며, Stage 1 보고서와 commit 검증 뒤 다음 단계 승인을 다시 요청한다.
