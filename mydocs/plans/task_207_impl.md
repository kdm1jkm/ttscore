# 구현계획서 — Room·Event·Competition Realtime 지연·수렴 경합 전면 보강

수행계획서: [`task_207.md`](task_207.md)
GitHub Issue: [#207](https://github.com/kdm1jkm/ttscore/issues/207)

## 단계 개요

| Stage | 제목 | 주요 산출 | 검증 |
|---|---|---|---|
| 1 | Room publication·canonical convergence | mutation-wide budget, same-revision snapshot, monotonic match result | Room·match RED→GREEN, lint, LSP |
| 2 | Event·Competition refresh·subscription lifecycle | bounded publisher/Auth, refresh controller, retry resume | Event RED→GREEN, lifecycle tests, lint |
| 3 | aggregate invalidation·local Supabase | Event aggregate topic, owner invalidation, fan-out 축소 | integration, private receive-only, partition-independent save |
| 4 | 실제 브라우저·50회 성능 QA | two-session action log, screenshot, latency JSON | Room/Event/Competition surface, p95·max |
| 5 | 통합 검증·문서·게시 준비 | 전체 verify, 공식 아키텍처, 보고서, review evidence | lint, coverage, build, production smoke |

## 문서 위치 확인

수행계획서의 문서 위치 판단을 그대로 따른다.

- 공식 제품·기여자 계약: `docs/architecture.md`
- 구현 단계 계약: `mydocs/plans/task_207_impl.md`
- 단계별 RED→GREEN·QA·cleanup 근거: `mydocs/working/task_207_stage{N}.md`
- 최종 통합 결과와 남은 리스크: `mydocs/report/task_207_report.md`
- raw test·browser·performance evidence: `/tmp/ttscore-task207-evidence/`

새 `mydocs/tech/` 문서는 만들지 않는다. Task #42 기술 조사와 공식 아키텍처가 이미
진실 원천이므로 이번 Issue의 일회성 판단·측정은 Stage·최종 보고서에만 기록한다.

## Stage 1 — Room publication과 canonical convergence

### 산출물

- `src/server/data/realtime/room-publisher.ts`
  - `RoomRealtimePublisher.publish`가 caller `AbortSignal`을 받을 수 있는 typed option
  - 기존 publisher 자체 5초 safety deadline과 caller signal의 조합
  - caller budget abort와 HTTP non-OK를 구분하는 typed error
- `src/server/room/application-service.ts`
  - 하나의 logical mutation과 모든 CAS attempt가 공유하는 500ms publication budget
  - provisional·rejected·authoritative 전송에 동일 deadline·signal 사용
  - budget 소진과 무관한 DB CAS 지속, 저장 결과 rollback 금지
  - timer/clock/AbortController 생성 seam을 dependency로 주입
- `src/app/r/[roomCode]/_live/room-live-model.ts`
  - 과거 revision은 거부하고 same-revision DB snapshot은 canonical convergence로 적용
  - snapshot replacement 시 모든 provisional pending·settled/seen transport state 정리
- `src/app/r/[roomCode]/m/[matchIndex]/match-score-sync-model.ts`
  - live Room revision과 해당 surface가 적용한 최고 canonical revision을 함께 비교
- `src/app/r/[roomCode]/m/[matchIndex]/use-match-score-sync.ts`
  - detailed score·automatic initialize/swap의 highest-applied revision ref
- winner-only·set editor canonical 적용 callsite
  - 동일 monotonic gate 연결
- Room·match 관련 테스트와 Stage 1 보고서

### 변경 내용

1. PIN
   - provisional → CAS → authoritative 정상 순서, mutation ID 재사용, 저장 성공 시
     Broadcast 실패가 DB SOT를 rollback하지 않는 기존 테스트를 먼저 그대로 통과시킨다.
2. RED — publication budget
   - never-resolving publisher와 8회 CAS retry fixture를 사용한다.
   - 현재 구현이 요청별 deadline을 직렬 누적하거나 완료하지 못하는 것을 fake scheduler로
     재현한다.
   - assertion은 logical mutation의 단일 500ms deadline, DB `replace` 호출 수와 최종
     revision, timer 잔존 여부를 직접 검사한다.
3. GREEN — publication budget
   - logical mutation 진입에서 deadline과 AbortSignal 하나를 만들고 CAS loop 전체에
     전달한다.
   - publisher는 caller signal을 HTTP request signal과 연결한다.
   - budget 소진 뒤 Broadcast는 `failed`로 수렴하고 이후 전송은 즉시 실패시키되 DB
     read·CAS·canonical result는 계속 수행한다.
   - mutation 종료 시 timer와 signal listener를 반드시 정리한다.
4. RED — ghost provisional
   - revision `R` provisional 적용 뒤 rejection을 전달하지 않는다.
   - DB same-revision `R` snapshot, unrelated revision `R+1` authoritative,
     same-revision `R+1` DB snapshot을 순서대로 전달한다.
   - 설정·멤버·일정·match pending이 canonical snapshot 뒤에도 남는 현재 동작을
     각각 assertion으로 고정한다.
5. GREEN — canonical replacement
   - `snapshot.revision < state.revision`만 거부한다.
   - `===` snapshot은 authoritative DB source로 취급해 pending·seen·settled를 비우고
     canonical snapshot으로 교체한다.
   - `>` snapshot의 기존 revision 전진 계약을 유지한다.
6. RED — reverse canonical response
   - WebSocket revision을 고정하고 deferred save result를 `R+2`, `R+1` 순으로 resolve한다.
   - detailed score, winner-only, set editor가 `R+1`로 회귀하는 assertion을 캡처한다.
7. GREEN — monotonic initiating UI
   - surface별 `highestAppliedCanonicalRevision`을 ref로 유지한다.
   - `max(liveStore.revision, highestApplied)`보다 낮은 result를 무시한다.
   - accepted result 적용 직후 ref를 해당 revision으로 올린다.

### 검증

RED와 GREEN은 같은 명령을 사용하고 `/tmp/ttscore-task207-evidence/stage1/`에
`*-red.log`, `*-green.log`로 저장한다.

```bash
node --env-file-if-exists=.env --test \
  tests/domain/room/room-realtime-mutations.test.ts \
  tests/domain/room/room-application-service.test.ts \
  tests/server/data/realtime/room-publisher.test.ts \
  tests/domain/match/match-score-sync-model.test.ts \
  tests/domain/match/match-set-editing.test.ts
node --env-file-if-exists=.env --test \
  tests/domain/room/room-live-model.test.ts \
  tests/ui/detailed-score-ux.test.ts
pnpm lint
```

- changed TypeScript/TSX 파일 LSP error 0
- fake scheduler pending timer 0
- skipped·`only`·고정 sleep 추가 0

### 커밋

- Stage 보고서: `mydocs/working/task_207_stage1.md`
- 메시지: `Task #207 Stage 1: Room Realtime 수렴 경합 보강`
- 소스·테스트·Stage 보고서를 하나의 green commit으로 묶는다.

## Stage 2 — Event·Competition refresh와 subscription lifecycle

### 산출물

- `src/server/data/realtime/event-competition-publisher.ts`
  - 1초 request deadline, AbortController, timer cleanup, typed timeout
- `src/app/_resources/event-competition-refresh-controller.ts`
  - refresh pending·dirty·snapshot received·hard fallback pure controller
- `src/app/_resources/event-competition-realtime.tsx`
  - controller wiring, observed revision 변화 통지
  - visibility·online resume listener와 cleanup
- `src/app/_resources/event-competition-realtime-client.ts`
  - session lookup·anonymous sign-in·setAuth·subscribe status를 포함한 10초 attempt deadline
  - client별 Auth single-flight
  - generation-safe subscription handle의 `dispose()`·`resume()`
  - retry exhaustion 뒤 명시적 resume
- `src/domain/event/competition-realtime.ts`
  - refresh fallback·attempt deadline 정책 상수와 typed diagnostic
- Event·Competition publisher/lifecycle/controller 테스트와 Stage 2 보고서

### 변경 내용

1. PIN
   - private topic·event name·strict payload parse, retry delay·120초 window,
     first/recovered `SUBSCRIBED` refresh, disposal generation guard를 통과시킨다.
2. RED — publisher·attempt deadline
   - never-resolving HTTP fetch, `getSession`, `signInAnonymously`, `setAuth`,
     silent subscribe status를 각각 deferred로 만든다.
   - 각 단계가 현재 영구 pending 또는 unbounded request가 되는 것을 fake scheduler로
     캡처한다.
3. GREEN — bounded publisher·attempt
   - publisher request는 1초 뒤 abort하고 non-sensitive timeout diagnostic을 반환한다.
   - subscription attempt는 current generation 10초 deadline 하나를 공유한다.
   - deadline 뒤 channel·late callback을 무효화하고 retry schedule로 전환한다.
4. RED — Auth fan-out
   - session이 없는 동일 client에 다수 target을 동시에 subscribe한다.
   - anonymous auth와 `setAuth`가 target 수만큼 중복되는 현재 동작을 캡처한다.
5. GREEN — Auth single-flight
   - client identity별 in-flight Auth promise를 공유한다.
   - 성공 뒤 current token을 각 channel generation이 사용하고 실패·dispose 뒤 stale
     promise를 캐시하지 않는다.
6. RED — trailing refresh
   - refresh `N`을 pending으로 유지한 채 DB revision `N+1` event를 전달한다.
   - 250ms lock에서 event가 버려지고 polling까지 refresh가 없는 현재 동작을 캡처한다.
7. GREEN — refresh controller
   - pending 중 request는 dirty 하나로 합친다.
   - observed snapshot revision 변화 또는 5초 hard fallback이 pending을 해제한다.
   - dirty면 정확히 한 trailing refresh를 시작하고 추가 event는 다시 하나로 합친다.
8. RED→GREEN — exhausted resume
   - retry window를 소진한 뒤 `visibilitychange` foreground와 `online`을 전달한다.
   - 새 generation channel 하나가 생기고 중복 listener·channel이 없는지 검증한다.

### 검증

```bash
node --env-file-if-exists=.env --test \
  tests/domain/event/realtime.test.ts \
  tests/domain/event/realtime-lifecycle.test.ts \
  tests/server/data/realtime/event-competition-publisher.test.ts
pnpm lint
```

- `/tmp/ttscore-task207-evidence/stage2/` RED/GREEN log
- changed TypeScript/TSX LSP error 0
- pending timer·listener·channel cleanup 0
- Auth call count 1 for concurrent no-session targets
- one pending refresh + one trailing refresh, 추가 refresh 0

### 커밋

- Stage 보고서: `mydocs/working/task_207_stage2.md`
- 메시지: `Task #207 Stage 2: Event Realtime lifecycle 보강`

## Stage 3 — Event aggregate invalidation과 local Supabase 통합

### 산출물

- Event·Competition realtime port
  - subscription topic과 payload `resource` revision domain 분리
  - 하나의 event topic에서 event와 linked competition invalidation 소비
- Competition mutation result
  - canonical document ownership에서 `ownerEventId`를 server layer가 projection
- Event·Competition publisher
  - 같은 payload를 competition topic과 owner event topic에 병렬 발행
  - 모든 target request가 하나의 1초 signal을 공유
- Room owner invalidation bridge
  - competition-owned Room canonical commit 뒤 `competition.room-updated` invalidation
  - competition record의 owner Event가 있으면 event aggregate topic에도 발행
  - Room DB commit과 분리된 best-effort port, 남은 publication budget만 사용
- Event console
  - subscription은 event aggregate topic 하나
  - observed resources는 event revision과 linked competition revision 목록 유지
- Competition console
  - 기존 competition topic 한 개 유지
- integration·source-boundary·local Supabase 테스트와 Stage 3 보고서

### 변경 내용

1. RED — fan-out과 parent stale
   - linked competition 수만큼 channel이 생성되는 Event page 계약을 fixture로 재현한다.
   - competition mutation과 competition-owned Room mutation 뒤 event topic subscriber가
     invalidation을 받지 못하는 것을 local publisher fixture로 캡처한다.
2. GREEN — aggregate subscription
   - `EventCompetitionRealtimeRefresh` 입력을 `subscriptionResources`와
     `observedResources`로 분리한다.
   - Event page는 event topic 하나만 subscribe하고 event·linked competition revisions를
     비교한다.
3. GREEN — owner fan-out
   - Competition application service가 persistence record를 raw action에 노출하는 대신
     `competitionId`, `revision`, optional `ownerEventId` realtime projection을 반환한다.
   - publisher는 competition payload를 competition topic과 owner event topic에 병렬
     전송한다.
4. GREEN — Room owner invalidation
   - Room server composition에 cross-resource invalidation port를 주입한다.
   - canonical commit이 competition-owned Room이면 `competition.room-updated`를
     competition payload revision domain으로 발행하고 owner event topic에도 전달한다.
   - lookup·Broadcast 실패는 Room 저장을 rollback하지 않고 non-sensitive diagnostic과
     polling convergence를 유지한다.
5. Security·ordering
   - client publish 권한을 열지 않는다.
   - payload에 access code, secret, JWT, raw DB row, full Event/Competition document를
     포함하지 않는다.
   - duplicate topic/event는 resource revision gate와 refresh controller로 합친다.

### 검증

```bash
node --env-file-if-exists=.env --test \
  tests/domain/event/realtime.test.ts \
  tests/domain/event/realtime-lifecycle.test.ts \
  tests/server/data/realtime/event-competition-publisher.test.ts \
  tests/integration/supabase/realtime-publish.test.ts
pnpm supabase:verify
pnpm lint
```

- Event page linked competition 수와 무관하게 subscription channel 1
- Competition page subscription channel 1
- competition·owned Room commit 뒤 event aggregate invalidation 수신
- private receive 성공, anonymous client publish 거부
- current-day `realtime.messages` partition 제거 상태에서도 DB save 성공
- raw evidence: `/tmp/ttscore-task207-evidence/stage3/`

### 커밋

- Stage 보고서: `mydocs/working/task_207_stage3.md`
- 메시지: `Task #207 Stage 3: Event aggregate invalidation 연결`

## Stage 4 — 실제 브라우저와 50회 성능 검증

### 산출물

- Task #207 전용 event-driven QA harness
  - local Supabase fixture·resource codes 생성
  - two-context browser action log
  - Mutation 시작·remote DOM update timestamp 50회 JSON
  - p50·p95·max·500ms 초과 count 계산
- Room screenshots
  - healthy two-session update
  - rejection loss/same-revision canonical recovery
  - reverse action response final canonical state
- Event·Competition screenshots
  - burst mutation trailing refresh
  - visibility·online exhausted reconnect
  - competition-owned Room parent Event update
- cleanup receipt
- Stage 4 보고서

### 변경 내용

1. production app port는 `10207`, Compose project는 `ttscore-local-final-207`을 사용한다.
2. browser channel은 agent-browser 또는 사용 가능한 real Chrome automation을 사용한다.
3. Room happy path
   - edit context에서 score·setting을 수정한다.
   - view context DOM revision/score가 event signal 뒤 갱신되는지 확인한다.
4. Room failure path
   - Broadcast request/channel을 선택적으로 차단하고 DB save를 수행한다.
   - rejection 없이 same-revision polling/visibility refresh에서 canonical 상태로 수렴하는지
     확인한다.
5. reverse response
   - QA-only server seam 또는 deterministic browser driver로 두 save response를 역순
     resolve하고 최종 DOM·DB revision이 높은 값을 유지하는지 확인한다.
6. Event·Competition
   - event name/order와 competition mutation을 burst로 수행한다.
   - polling interval 전에 one trailing refresh로 최신 snapshot을 표시하는지 확인한다.
   - competition-owned Room 결과가 Event aggregate view에 반영되는지 확인한다.
7. 50회 성능
   - fixed sleep 없이 mutation response/event timestamp와 `MutationObserver`를 사용한다.
   - remote-DOM latency p95 ≤250ms, max ≤500ms, 500ms 초과 0/50을 PASS로 한다.
8. 화면 QA
   - connection diagnostic, Korean text, score/revision이 잘리지 않고 layout이 유지되는지
     screenshot으로 확인한다.
9. cleanup
   - browser contexts, server PID, port 10207, Compose project, temp env·fixture를 제거한다.

### 검증

실행 전 구체 selector와 fixture code를 Stage 보고서에 기록한다. PASS binary observable은
다음과 같다.

- Room remote DOM의 score/revision이 DB canonical 값과 동일
- Event/Competition remote DOM revision/name/order가 최신 값과 동일
- failure recovery 뒤 ghost provisional element 0
- latency JSON에서 `p95 <= 250`, `max <= 500`, `over500 = 0`
- cleanup 뒤 app PID 없음, port 10207 listener 없음, Compose project 없음

raw artifact:

- `/tmp/ttscore-task207-evidence/stage4/browser-actions.log`
- `/tmp/ttscore-task207-evidence/stage4/room-*.png`
- `/tmp/ttscore-task207-evidence/stage4/event-competition-*.png`
- `/tmp/ttscore-task207-evidence/stage4/latency-50.json`
- `/tmp/ttscore-task207-evidence/stage4/cleanup.log`

### 커밋

- Stage 보고서: `mydocs/working/task_207_stage4.md`
- 메시지: `Task #207 Stage 4: 다중 세션 성능 QA 완료`
- QA harness가 제품 검증에 재사용 가능할 때만 저장소에 커밋하고, 일회성 driver와
  screenshot·raw log는 `/tmp` evidence로 유지한다.

## Stage 5 — 통합 검증, 문서와 게시 준비

### 산출물

- `docs/architecture.md`
  - mutation-wide publication, same-revision canonical convergence
  - Event refresh dirty/trailing, bounded Auth, aggregate topic contract
  - 실제 보장과 best-effort 한계
- `mydocs/working/task_207_stage5.md`
- `mydocs/report/task_207_report.md`
- full validation log와 reviewer evidence
- PR 검증 본문 초안

### 변경 내용

1. Stage 1~4 이후 실제 구현과 수행계획서의 범위를 대조한다.
2. 공식 아키텍처를 코드·테스트가 증명한 계약만으로 최소 수정한다.
3. 전체 lint·coverage·core coverage·production build를 한 번 실행한다.
4. local Supabase security·partition-independent verification을 다시 실행한다.
5. production build/start를 port 10207에서 실행하고 HTTP·browser smoke 뒤 정리한다.
6. post-implementation review는 목표·코드 품질·보안·실제 QA·context를 독립 검토한다.
7. criterion blocker를 수정하고 영향 scenario만 재검증한 뒤 unconditional approval을
   확보한다.
8. Stage 5 보고서와 최종 보고서에 명령, 결과, evidence path, cleanup, 남은 리스크를
   기록한다.

### 검증

```bash
pnpm lint
pnpm test:coverage
pnpm test:coverage:core
pnpm verify
pnpm build
pnpm supabase:verify
pnpm local:final -- 207
```

- 모든 실행 command exit 0
- skipped/only/coverage 저하 없음
- changed-file 및 workspace LSP error 0 또는 LSP 환경 실패를 production compiler로
  대체했다는 명시적 근거
- production HTTP 200과 browser smoke PASS
- runtime resource cleanup PASS
- reviewer criterion blocker 0

### 커밋

- Stage 커밋: `Task #207 Stage 5: 통합 검증과 게시 준비 완료`
- 최종 보고서 커밋: `Task #207: 최종 보고서 작성`
- 두 커밋 모두 독립적으로 lint·test·build green 상태를 유지한다.

## 검증

검증 진실 원천:

- TDD RED/GREEN raw log: `/tmp/ttscore-task207-evidence/stage{N}/`
- committed 요약: `mydocs/working/task_207_stage{N}.md`
- 통합 결과: `mydocs/report/task_207_report.md`
- PR 검증 표: `.github/pull_request_template.md` 형식

최종 검증은 테스트 통과만으로 완료하지 않는다. Room·Event·Competition 실제 브라우저
surface, failure path, 50회 latency, local Supabase security, cleanup을 모두 만족해야 한다.

## 커밋

| 순서 | 메시지 | 필수 green 증거 |
|---|---|---|
| 계획 | `Task #207: 구현계획서 작성` | 문서 구조, 링크, `git diff --check` |
| Stage 1 | `Task #207 Stage 1: Room Realtime 수렴 경합 보강` | Room·match targeted, lint, LSP |
| Stage 2 | `Task #207 Stage 2: Event Realtime lifecycle 보강` | Event targeted, lint, LSP |
| Stage 3 | `Task #207 Stage 3: Event aggregate invalidation 연결` | integration, Supabase verify, lint |
| Stage 4 | `Task #207 Stage 4: 다중 세션 성능 QA 완료` | browser artifacts, latency JSON, cleanup |
| Stage 5 | `Task #207 Stage 5: 통합 검증과 게시 준비 완료` | full verify, build, production smoke |
| 최종 | `Task #207: 최종 보고서 작성` | clean status, final evidence ledger |

각 Stage commit은 해당 Stage 소스·테스트·보고서만 포함한다. 다음 Stage는 작업지시자의
직전 Stage 승인 뒤 시작한다.

## 단계 의존성

- Stage 1은 Room의 revision·publication contract를 먼저 고정한다.
- Stage 2는 Stage 1의 shared transport signal 계약을 Event publisher에서 재사용할 수
  있지만 Room domain state에는 의존하지 않는다.
- Stage 3은 Stage 2의 subscription topic/payload 분리와 refresh controller가 green인
  상태에서 aggregate invalidation을 연결한다.
- Stage 4는 Stage 1~3의 실제 wiring이 모두 완료된 뒤 수행한다.
- Stage 5는 Stage 4 cleanup과 성능 기준 통과 뒤에만 시작한다.
- 각 Stage 실패는 같은 Stage 안에서 복구하며 승인 없이 다음 Stage로 넘기지 않는다.

## 위험과 대응

- **500ms Room budget이 healthy publisher를 조기 abort**
  - Task #42 p95 227ms·max 230ms와 Stage 4 50회 측정으로 검증한다.
  - 기준을 넘으면 숫자만 늘리지 않고 DB·publisher 병목 근거를 먼저 기록한다.
- **same-revision snapshot이 newer local canonical result를 덮음**
  - Room store revision과 highest-applied match revision을 비교하고 DB-backed snapshot만
    canonical replacement source로 허용한다.
- **Auth single-flight가 stale generation에 token 전달**
  - promise 결과 적용 직전에 generation·dispose·current session을 다시 확인한다.
- **trailing refresh loop**
  - pending 중 dirty boolean 하나만 허용하고 snapshot received 또는 5초 fallback마다
    최대 한 번만 재실행한다.
- **aggregate duplicate invalidation**
  - resource revision gate와 refresh dirty coalescing으로 중복을 제거한다.
- **Room owner lookup이 mutation latency 증가**
  - DB commit과 분리된 best-effort port로 실행하고 남은 publication budget만 사용한다.
  - 실패 시 polling convergence를 유지한다.
- **private topic 권한 확대**
  - 기존 authenticated receive-only prefix policy를 유지하고 client INSERT를 열지 않는다.
- **QA nondeterminism**
  - fixed sleep을 금지하고 exact event, deferred promise, MutationObserver, bounded timeout을
    사용한다.

## 승인 요청 사항

- 5개 Stage의 산출물·RED→GREEN·검증·커밋 경계를 승인해 주십시오.
- Room logical mutation publication budget을 500ms, Event·Competition HTTP publisher를
  1초, browser subscription attempt를 10초, refresh hard fallback을 5초로 고정하는
  것을 승인해 주십시오.
- Event page를 event aggregate topic 하나로 줄이고 Competition/owned Room mutation을
  owner event topic에도 invalidate하는 범위를 승인해 주십시오.
- 각 Stage 완료보고서와 green commit 뒤 다음 Stage 승인을 받는 절차를 승인해 주십시오.
- 승인 후 Stage 1 RED 테스트 작성부터 구현을 시작하는 것을 승인해 주십시오.
