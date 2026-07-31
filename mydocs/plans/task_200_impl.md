# 구현계획서 — Task #200

수행계획서: [`task_200.md`](task_200.md)
GitHub Issue: [#200](https://github.com/kdm1jkm/ttscore/issues/200)

## 단계 개요

| Stage | 제목 | 주요 산출 | 검증 |
|---|---|---|---|
| 1 | CAS mutation lifecycle과 optimistic 수렴 | attempt identity, conflict retry, revision-safe pending | mutation/live model RED→GREEN |
| 2 | bounded Broadcast와 구독 attempt | HTTP deadline, auth/channel attempt deadline | publisher/lifecycle RED→GREEN |
| 3 | 구독 복구와 payload 관측 | `SUBSCRIBED` refresh, payload diagnostic | provider/lifecycle/polling RED→GREEN |
| 4 | 경기 입력 read-your-own-write | canonical result와 warning의 즉시 UI 적용 | match/UI RED→GREEN, browser smoke |
| 5 | 통합 검증과 문서 정합성 | `docs/architecture.md`, 전체 회귀, 실제 두 브라우저 증거 | `pnpm verify`, local Supabase, production QA |

## 문서 위치 확인

| 파일 | 수행계획서상 선택 위치 | Stage 산출물 경로 | 일치 여부 | 비고 |
|---|---|---|---|---|
| 공식 아키텍처 문서 | `docs/architecture.md` | `docs/architecture.md` | OK | Stage 5에서 foreground polling, bounded failure와 `SUBSCRIBED` refresh 계약을 실제 구현과 일치시킨다. |
| 구현계획서 | `mydocs/plans/` | `mydocs/plans/task_200_impl.md` | OK | 다섯 Stage의 RED→GREEN 순서와 검증을 고정한다. |
| 단계 완료 보고 | `mydocs/working/` | `mydocs/working/task_200_stage{N}.md` | OK | 각 Stage source·test·증거를 한 커밋에 묶는다. |
| 최종 결과 보고 | `mydocs/report/` | `mydocs/report/task_200_report.md` | OK | 전체 수용 기준, 실제 browser 증거와 잔여 위험을 기록한다. |

## 공통 변경 원칙

- Postgres room row와 revision을 SOT로 유지하고 Realtime은 bounded 저지연 transport로만 사용한다.
- Server Action → RoomApplicationService → RoomDocumentStore → CAS RPC 경계를 유지한다.
- private receive-only channel, anonymous authenticated JWT와 server-only Secret Key를 유지한다.
- DB schema, migration, Replay, outbox, event bus, repository/factory 추상화를 추가하지 않는다.
- 외부 payload는 기존 Zod schema에서 한 번 파싱하고 diagnostic에는 고정 code/status만 전달한다.
- 모든 production 동작 변경은 정확한 회귀 테스트를 먼저 추가해 기존 코드에서 RED를 확인한 뒤 최소 구현한다.
- 비동기 테스트는 fake timer/deferred signal을 사용하며 fixed sleep이나 wall-clock polling을 사용하지 않는다.
- 각 Stage가 끝날 때 `task-stage-report` 절차로 source/test와 `mydocs/working/task_200_stage{N}.md`를 묶어 검증·커밋하고 다음 단계 승인을 받는다.
- 현재 user-owned 미추적 `.omo/`는 수정하거나 커밋하지 않는다.
- Next.js `router.refresh()` 변경 전에 설치된 Next.js 16.2.10 문서를 읽는다. 현재 branch의 `node_modules`에는 해당 문서가 없으므로 Stage 3 시작 전에 locked dependency 설치 후 `node_modules/next/dist/docs/`의 실제 경로를 탐색한다.

## Stage 1 — CAS mutation lifecycle과 optimistic 수렴

### RED 1 — preferred client mutation ID의 CAS retry 성공

수정:

- `tests/domain/room/room-realtime-mutations.test.ts`
- `tests/domain/room/room-live-model.test.ts`

테스트 ID:

- `client mutation conflict retry emits a new attempt identity and the final authoritative state remains applicable`
- `conflict rejection permits a later retry authoritative snapshot for the logical client mutation`

fixture:

- detailed room, one scheduled/in-progress match, fixed `clientMutationId`
- `conflictsRemaining = 1`
- first provisional → conflict rejection → retry provisional → authoritative
- 각 attempt의 transport mutation ID는 달라야 하며, final authoritative revision과 canonical score가 reducer에 적용돼야 한다.

기존 코드에서 예상 RED:

- `preferredMutationId`가 loop 안에서 매번 그대로 선택돼 attempt ID가 같다는 assertion 실패
- conflict rejection 뒤 `settledMutationIds` short-circuit로 final revision/score assertion 실패

### GREEN 1 — logical correlation과 attempt identity 분리

수정 후보:

- `src/server/room/application-service.ts`
- `src/domain/room/events.ts` — 기존 envelope만으로 안전하게 표현할 수 없을 때 최소 field 추가
- `src/app/r/[roomCode]/_live/room-live-model.ts`

구현 결정:

- logical client mutation ID는 local optimistic correlation에만 사용한다.
- CAS attempt마다 새 server mutation ID를 생성한다.
- 최초 attempt만 client optimistic pending과 직접 correlation하고, conflict retry는 terminal rejection에 막히지 않는 distinct attempt로 발행한다.
- final authoritative snapshot은 mutation settlement 여부보다 revision과 room key를 우선해 수용한다. 같은 authoritative event 중복은 revision 단조 증가로 무해하게 처리한다.
- storage failure와 local action rejection은 해당 logical pending을 rollback할 수 있어야 한다.

### RED 2 — newer authoritative와 stale same-match pending

수정:

- `tests/domain/room/room-live-model.test.ts`

테스트 ID:

- `newer authoritative snapshot supersedes older pending full-match projections`
- `unrelated pending targets remain rebased after authoritative convergence`

fixture:

- revision 1에서 match M의 score 0→1 pending A
- revision 3 authoritative B에 같은 match score 2 포함
- pending A가 남아도 최종 displayed score는 2, displayed revision은 3
- 다른 match/member를 대상으로 한 pending은 유지·재적용

기존 코드에서 예상 RED:

- `rebaseRoomRealtimeState()`가 pending A의 전체 `match.updated`를 revision 3 baseline 위에 덮어 score가 1이 됨

### GREEN 2 — target-aware pending supersession

수정:

- `src/app/r/[roomCode]/_live/room-live-model.ts`

구현 결정:

- authoritative full snapshot은 snapshot이 canonical하게 포함하는 target의 오래된 pending full-state projection을 supersede한다.
- pending event별 change target key를 순수 함수로 계산한다. `match.updated`/`bracket.advanced`는 affected match IDs, room/member/schedule 변경은 해당 aggregate target을 사용한다.
- authoritative snapshot 수신 시 현재 baseline보다 이전 baseRevision의 pending 중 incoming snapshot이 덮는 target만 제거한다.
- 다른 독립 target pending은 기존 순서로 rebase한다.
- 새 범용 patch/event abstraction은 만들지 않고 room-live-model 내부의 최소 helper로 둔다.

### Stage 1 검증

```bash
node --env-file-if-exists=.env --test tests/domain/room/room-realtime-mutations.test.ts tests/domain/room/room-live-model.test.ts
pnpm exec biome check src/server/room/application-service.ts src/app/r/[roomCode]/_live/room-live-model.ts tests/domain/room/room-realtime-mutations.test.ts tests/domain/room/room-live-model.test.ts
git diff --check
```

- production 변경 전 두 RED output을 notepad에 원문 기록한다.
- changed TypeScript files LSP diagnostics error 0을 확인한다.

### Stage 1 커밋

```text
Task #200 Stage 1: CAS 재시도와 optimistic 수렴 수정
```

## Stage 2 — bounded Broadcast와 구독 attempt

### RED 1 — active HTTP Broadcast deadline

신규:

- `tests/server/data/realtime/room-publisher.test.ts`

수정:

- `tests/domain/room/room-realtime-mutations.test.ts`

테스트 ID:

- `publisher aborts a Broadcast request at the configured deadline`
- `provisional Broadcast timeout does not prevent the CAS commit`
- `authoritative Broadcast timeout returns the committed match with a delayed warning`

fixture:

- fetch fake가 `AbortSignal` 전까지 resolve/reject하지 않음
- injected setTimeout/clearTimeout 또는 caller-owned `AbortController`
- provisional timeout 후 store revision 증가
- authoritative timeout 후 action result의 `realtimeWarning === "broadcast-delayed"`

기존 코드에서 예상 RED:

- `RequestInit.signal`이 없어 abort assertion 실패
- never-settling publisher 때문에 mutation completion signal이 오지 않음

### GREEN 1 — publisher-owned bounded request

수정:

- `src/server/data/realtime/room-publisher.ts`
- 필요 시 `src/server/room/application-service.ts`

구현 결정:

- publisher option에 production default deadline과 test timer dependency를 추가한다.
- 각 publish에 새 `AbortController`를 만들고 timeout에서 abort한다.
- completion/rejection 후 timer를 반드시 clear한다.
- abort는 기존 `SupabaseRealtimeBroadcastError`의 비민감 code로 변환하고 URL/body/token을 오류에 포함하지 않는다.
- application service는 기존 failed delivery semantics로 provisional 뒤 DB 저장을 계속하고 authoritative 뒤 saved result를 반환한다.

### RED 2 — auth/setAuth/subscribe 무응답

수정:

- `tests/domain/room/room-realtime-lifecycle.test.ts`
- `tests/domain/room/room-sync-policy.test.ts`

테스트 ID:

- `pending session lookup enters retry after the attempt deadline`
- `pending realtime authentication enters retry after the attempt deadline`
- `silent channel subscription enters retry after the attempt deadline`
- `late completion from a timed-out attempt cannot create or revive a channel`

fixture:

- deferred `getSession`, `setAuth`, status callback
- FakeLifecycle.advance로 attempt deadline 전달
- state `connecting → retrying`, diagnostic code와 retry timer 확인
- timeout 뒤 deferred resolve 시 stale generation이 channel/state를 변경하지 않음

기존 코드에서 예상 RED:

- attempt deadline timer가 없어 `connecting` 유지

### GREEN 2 — generation-scoped attempt deadline

수정:

- `src/app/r/[roomCode]/_live/room-sync-policy.ts`
- `src/app/r/[roomCode]/_live/supabase-room-realtime.ts`

구현 결정:

- `roomSyncPolicy.realtimeAttemptTimeoutMs`를 명시한다.
- `connect()` generation마다 하나의 attempt watchdog을 시작한다.
- auth/session/setAuth/channel `SUBSCRIBED` 중 하나가 성공하기 전 deadline이면 `scheduleRetry`로 보낸다.
- success, failure, generation change와 dispose에서 watchdog을 clear한다.
- late Promise/status callback은 existing `isCurrent()` guard로 무시한다.
- retry window 120초와 attempt timeout의 책임을 분리한다.

### Stage 2 보안 검토

- client bundle에 Secret Key가 들어가지 않는지 확인한다.
- diagnostic/error에 Authorization, JWT, room UUID, payload body, endpoint query를 포함하지 않는다.
- anonymous session과 private channel policy는 변경하지 않는다.

### Stage 2 검증

```bash
node --env-file-if-exists=.env --test tests/server/data/realtime/room-publisher.test.ts tests/domain/room/room-realtime-mutations.test.ts tests/domain/room/room-realtime-lifecycle.test.ts tests/domain/room/room-sync-policy.test.ts
pnpm exec biome check src/server/data/realtime/room-publisher.ts src/app/r/[roomCode]/_live/room-sync-policy.ts src/app/r/[roomCode]/_live/supabase-room-realtime.ts tests/server/data/realtime/room-publisher.test.ts tests/domain/room/room-realtime-lifecycle.test.ts tests/domain/room/room-sync-policy.test.ts
git diff --check
```

### Stage 2 커밋

```text
Task #200 Stage 2: Realtime 전송과 연결 대기 제한
```

## Stage 3 — 구독 복구와 payload 관측

### 사전 확인

- locked dependencies를 설치한다.
- `node_modules/next/dist/docs/`에서 `useRouter`/`router.refresh` 문서를 filename search로 찾고 실제 계약을 읽는다.
- `router.refresh()`는 현재 route의 Server Component payload를 다시 요청하면서 client/browser state를 보존하는지 확인한다.

### RED 1 — every SUBSCRIBED refresh

수정:

- `tests/domain/room/room-realtime-lifecycle.test.ts`
- `tests/domain/room/room-polling-controller.test.ts`
- `tests/ui/room-access-ui.test.ts`

테스트 ID:

- `initial and recovered subscriptions request snapshot convergence`
- `subscription refresh signals coalesce with polling refreshes`

fixture:

- first channel `SUBSCRIBED` → refresh signal 1회
- failure/retry/second `SUBSCRIBED` → refresh signal 추가 1회
- 같은 pending window의 polling/visibility/reconnect signal은 refresh 한 번으로 coalesce

기존 코드에서 예상 RED:

- RoomRealtimePort에 snapshot convergence callback이 없고 `markConnected()`가 refresh를 요청하지 않음

### GREEN 1 — provider-owned convergence signal

수정:

- `src/app/r/[roomCode]/_live/room-realtime-port.ts`
- `src/app/r/[roomCode]/_live/supabase-room-realtime.ts`
- `src/app/r/[roomCode]/_live/room-polling-controller.ts`
- `src/app/r/[roomCode]/_live/room-live-provider.tsx`

구현 결정:

- port handler에 `onSnapshotConvergenceRequested`를 추가한다.
- 모든 current-generation `SUBSCRIBED`에서 connection state 성공과 convergence signal을 보낸다.
- polling controller에 public `refreshRequested()` 또는 의미가 같은 최소 method를 추가해 existing pending coalescing을 재사용한다.
- provider가 callback을 polling controller로 연결하고 별도 router.refresh path를 만들지 않는다.

### RED 2 — malformed payload diagnostic

수정:

- `tests/domain/room/room-realtime-lifecycle.test.ts`

테스트 ID:

- `malformed payload reports a non-sensitive diagnostic without dispatching an event`
- `valid payload remains dispatchable after a malformed payload`

fixture:

- invalid payload에 diagnostic `{ code: "payload" }`
- diagnostic에 payload/body/roomCode 없음
- 다음 valid payload는 onEvent로 정상 전달

기존 코드에서 예상 RED:

- safeParse 실패가 조용히 return되어 diagnostic 없음

### GREEN 2 — fixed payload diagnostic

수정:

- `src/app/r/[roomCode]/_live/room-realtime-port.ts`
- `src/app/r/[roomCode]/_live/supabase-room-realtime.ts`

구현 결정:

- `RoomRealtimeDiagnostic.code`에 `payload` 추가
- parse 실패 또는 parsed room key mismatch를 diagnostic으로 구분하되 raw payload/room key는 전달하지 않는다.
- diagnostic은 retry를 유발하지 않고 해당 message만 폐기한다.

### Stage 3 검증

```bash
node --env-file-if-exists=.env --test tests/domain/room/room-realtime-lifecycle.test.ts tests/domain/room/room-polling-controller.test.ts tests/ui/room-access-ui.test.ts
pnpm exec biome check src/app/r/[roomCode]/_live tests/domain/room/room-realtime-lifecycle.test.ts tests/domain/room/room-polling-controller.test.ts tests/ui/room-access-ui.test.ts
git diff --check
```

### Stage 3 커밋

```text
Task #200 Stage 3: 구독 복구와 payload 진단 보강
```

## Stage 4 — 경기 입력 read-your-own-write

### RED — returned canonical result 소비

수정:

- `tests/domain/match/match-score-sync-model.test.ts`
- route-local UI hook/component 테스트 — React renderer 없이 순수 seam으로 분리할 수 있을 때 신규
- `tests/ui/room-access-ui.test.ts`는 wiring 존재 확인만 보조하며 행동 증거로 사용하지 않는다.

테스트 ID:

- `successful detailed score save applies the returned canonical match state`
- `winner-only save applies the returned canonical match state and warning`
- `set editor save applies the returned canonical match state and warning`

fixture:

- returned `MatchDraftSaveResult`가 caller 현재 상태와 다른 canonical draft/final을 포함
- `broadcast-delayed` warning 포함 fixture와 정상 fixture를 분리
- expected state는 input result에서 독립적으로 명시

기존 코드에서 예상 RED:

- detailed caller는 warning만 설정하고 returned state 무시
- winner-only와 set editor는 entire result 무시

### GREEN — 기존 match sync model 재사용

수정:

- `src/app/r/[roomCode]/m/[matchIndex]/match-score-sync-model.ts`
- `src/app/r/[roomCode]/m/[matchIndex]/use-match-score-sync.ts`
- `src/app/r/[roomCode]/m/[matchIndex]/winner-only-match-input.tsx`
- `src/app/r/[roomCode]/_matches/use-match-set-editor.ts`
- 필요 시 `src/app/r/[roomCode]/_live/room-live-store.ts`

구현 결정:

- `matchRealtimeSnapshotFromSaved`/`applySavedMatchState`를 실제 caller가 사용한다.
- detailed save 성공은 returned canonical draft/final/clear를 local match surface에 즉시 적용하고 warning을 표시한다.
- winner-only는 returned result로 sets/status/active index를 갱신하고 warning을 표시한다.
- set editor는 returned result를 room live store 또는 edit target에 적용하고 warning을 표시한다.
- same-ID authoritative echo와 polling snapshot은 revision monotonic reducer로 idempotent하게 수렴한다.
- failure path의 optimistic rollback과 existing error 문구는 유지한다.

### Stage 4 자동 검증

```bash
node --env-file-if-exists=.env --test tests/domain/match/match-score-sync-model.test.ts tests/domain/room/room-live-model.test.ts tests/ui/room-access-ui.test.ts
pnpm exec biome check src/app/r/[roomCode]/m/[matchIndex] src/app/r/[roomCode]/_matches tests/domain/match/match-score-sync-model.test.ts tests/ui/room-access-ui.test.ts
git diff --check
```

### Stage 4 실제 browser 시나리오

포트: `10200`

- 상세 점수: 편집 context에서 M1 A `+` 버튼 클릭. PASS는 action resolve 직후 편집 화면 점수가 증가하고 조회 context가 Realtime/polling으로 같은 점수에 수렴하는 것.
- winner-only: 편집 context에서 A 승자 버튼 클릭. PASS는 action resolve 직후 선택 세트와 match status가 편집 화면에 반영되고 조회 context가 같은 승자에 수렴하는 것.
- set editor: 현황 화면의 completed match 편집 keypad에서 새 점수를 저장. PASS는 dialog/row가 returned canonical sets를 표시하고 조회 context가 동일 sets에 수렴하는 것.
- 각 시나리오는 Playwright action log와 screenshot path를 notepad에 기록한다.
- browser context와 server는 Stage 종료 전에 닫고 cleanup receipt를 남긴다.

### Stage 4 커밋

```text
Task #200 Stage 4: 경기 입력 저장 결과 즉시 반영
```

## Stage 5 — 통합 검증과 문서 정합성

### 산출물

수정:

- `docs/architecture.md`
- 필요한 architecture/integration regression test
- `mydocs/working/task_200_stage5.md`

### 문서 변경

- Room은 Realtime 상태와 독립된 foreground polling과 visibility refresh로 DB SOT에 수렴함을 기록한다.
- 모든 current-generation `SUBSCRIBED`가 DB-backed refresh를 요청해 initial/reconnect gap을 닫음을 기록한다.
- HTTP Broadcast와 browser connect attempt가 bounded failure이며 persistence와 authoritative SOT를 무기한 막지 않음을 기록한다.
- conflict retry attempt identity와 client optimistic correlation의 구분, authoritative snapshot의 target-aware pending supersession을 기록한다.
- malformed payload diagnostic은 비민감 code만 전달함을 기록한다.

### 전체 자동 검증

```bash
pnpm verify
git diff --check
```

요구 결과:

- lint error/warning 0
- 전체 tests/coverage/core coverage green
- production build exit 0
- changed files LSP diagnostics error 0

### Local Supabase 검증

```bash
pnpm env:local
pnpm supabase:up -- -p ttscore-supabase-200
pnpm supabase:verify
```

- anonymous Auth
- private receive-only Room channel
- direct HTTP provisional/authoritative/rejected Broadcast
- DB CAS/storage와 Broadcast 실패 독립성

### Production surface QA

```bash
pnpm build
pnpm start -p 10200
```

Playwright 두 context:

1. setup room: 방 생성, 참가자 2명, 대진 생성
2. detailed room: editor 즉시 점수 적용, viewer no-refresh 수렴
3. winner-only room: editor 즉시 winner 적용, viewer no-refresh 수렴
4. completed detailed match set editor: canonical corrected result 양쪽 수렴
5. WebSocket 차단 후 HTTP/RSC 유지: 다음 polling 안에 viewer 수렴
6. WebSocket 복원/재구독: `SUBSCRIBED` refresh 후 최신 DB state, 다음 change 저지연 수렴
7. status/ranking/match routes 렌더링과 edit/view access 회귀 없음

증거:

- Playwright action log
- detailed/winner-only/set-editor/status/ranking screenshot
- browser console/pageerror/network failure log
- HTTP server start/response evidence

### Cleanup

- 모든 Playwright page/context/browser close
- `pnpm start` process tree 종료 후 port `10200` listener 없음 확인
- `pnpm supabase:down -- -p ttscore-supabase-200`
- Task 200 Docker container/network 없음 확인
- QA temp script, screenshots 중 report에 포함하지 않는 임시 artifact 삭제
- notepad에 PID/context/project/path별 cleanup receipt 기록

### Stage 5 커밋

```text
Task #200 Stage 5: 통합 검증과 아키텍처 계약 정합화
```

## 검증과 보고 절차

- 각 Stage source/test는 실패 우선 증거를 확보한 뒤 구현한다.
- 각 Stage 종료 시 `task-stage-report` skill을 읽고 단계 보고서, source/test와 검증을 한 커밋에 묶는다.
- 다음 Stage는 작업지시자의 명시 승인을 받은 뒤 시작한다.
- Stage 5 뒤 `mydocs/report/task_200_report.md`를 작성하고 `task-final-report` 절차로 최종 커밋과 PR을 준비한다.
- PR handoff 전 `review-work`를 사용해 goal/quality/security/QA/context review를 수행하고 criterion-cited blocker를 모두 해소한다.
- Issue는 PR 본문의 closing keyword로 merge 뒤 자동 종료하며 수동 close하지 않는다.

## 커밋

- 구현계획서: `Task #200: 구현계획서 작성`
- Stage 1: `Task #200 Stage 1: CAS 재시도와 optimistic 수렴 수정`
- Stage 2: `Task #200 Stage 2: Realtime 전송과 연결 대기 제한`
- Stage 3: `Task #200 Stage 3: 구독 복구와 payload 진단 보강`
- Stage 4: `Task #200 Stage 4: 경기 입력 저장 결과 즉시 반영`
- Stage 5: `Task #200 Stage 5: 통합 검증과 아키텍처 계약 정합화`
- 최종 보고서: `Task #200: 최종 보고서 작성`

## 단계 의존성

- Stage 1은 mutation identity와 optimistic settlement를 함께 고정해야 한다.
- Stage 2는 Stage 1의 event/settlement 계약을 보존한 채 transport와 attempt만 bounded하게 만든다.
- Stage 3은 Stage 2의 generation/watchdog cleanup 위에 subscription convergence signal을 연결한다.
- Stage 4는 Stage 1의 idempotent authoritative settlement와 Stage 3의 shared provider를 재사용한다.
- Stage 5는 Stage 1~4 자동 검증과 단계 승인이 끝난 뒤 전체 QA·문서·cleanup을 수행한다.

## 위험과 대응

- **CAS attempt ID 변경으로 local rollback 손실**: logical client correlation fixture와 storage failure fixture를 함께 유지한다.
- **pending supersession이 독립 변경을 삭제**: same-target와 different-target pending fixture를 분리한다.
- **timeout 정상 경로 오탐**: dependency-injected deterministic test와 actual local Supabase smoke를 모두 통과시킨다.
- **late async completion leak**: generation guard와 cleanup assertion으로 channel/timer 생성을 막는다.
- **SUBSCRIBED refresh 폭주**: existing polling controller pending coalescing 경계 하나만 사용한다.
- **UI 결과와 Realtime echo 이중 적용**: revision/mutation identity 기반 idempotency를 focused test로 고정한다.
- **민감 정보 노출**: diagnostic/error assertion에서 token, key, UUID, endpoint body 부재를 확인한다.
- **범위 확대**: DB migration, Replay, outbox, Event·Competition과 범용 framework는 제외한다.

## 승인 요청

- 위 다섯 Stage의 정확한 RED→GREEN 순서
- logical client correlation과 per-CAS-attempt identity 분리
- target-aware pending supersession
- publisher/connection attempt bounded deadline
- 모든 `SUBSCRIBED`의 coalesced DB refresh
- 기존 match sync model을 통한 returned canonical result 반영
- Task #200 포트 `10200`과 local project `ttscore-supabase-200` 검증·cleanup
- 단계별 보고·승인과 최종 review/PR 절차
