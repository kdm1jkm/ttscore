# 수행계획서 — Room·Event·Competition Realtime 지연·수렴 경합 전면 보강

GitHub Issue: [#207](https://github.com/kdm1jkm/ttscore/issues/207)

## 목적

TTScore의 Room·Event·Competition 실시간 동기화가 정상 연결에서는 기존 저지연 성능을
유지하고, Broadcast·Auth·구독·브라우저 lifecycle 장애와 동시 수정에서는 Postgres
revision SOT로 유한 시간 안에 수렴하도록 보강한다.

Room mutation의 Broadcast 대기를 mutation 전체 단일 budget으로 제한하고, rejection을
놓친 provisional 상태와 역순 Server Action 응답이 화면을 과거 상태로 되돌리지 못하게
한다. Event·Competition은 refresh 진행 중 후속 이벤트를 잃지 않고, 다중 구독의 Auth
경합과 retry exhaustion 뒤 visibility·online 복귀를 안전하게 처리한다.

최종적으로 두 브라우저 세션과 local Supabase에서 실제 동기화·장애 복구를 검증하고,
Task #42의 local remote-DOM 성능 기준인 p95 250ms 이하·최대 500ms 이하를 50회
event-driven 측정으로 확인한 뒤 main 대상 Open PR을 게시한다.

## 배경

현재 Room은 `public.rooms`의 canonical row와 revision을 SOT로 두고 서버 전용 direct
Broadcast의 provisional·authoritative·rejected 이벤트를 Zustand snapshot에 적용한다.
Event·Competition은 strict invalidation event를 받은 뒤 `router.refresh()`로
Postgres snapshot을 다시 읽는다. 모든 리소스는 Realtime 유실 시 재구독 refresh,
foreground polling과 visibility refresh로 수렴한다.

기존 조사에서 다음 결함을 확인했다.

- Room publisher는 요청별 5초 deadline을 사용하므로 provisional·rejected·authoritative
  전송과 CAS retry가 겹치면 Server Action 지연이 누적될 수 있다.
- rejection을 놓치고 DB revision이 증가하지 않으면 same-revision canonical snapshot이
  provisional projection을 제거하지 못할 수 있다.
- Realtime이 차단된 상태에서 canonical 응답 `R+2` 뒤 늦은 `R+1`이 도착하면 initiating
  match UI가 과거 상태로 회귀할 수 있다.
- Event·Competition의 250ms refresh lock은 refresh 진행 중 들어온 후속 이벤트를
  trailing refresh 없이 버릴 수 있다.
- Event·Competition publisher와 Auth·subscribe 일부 단계에는 Room과 동등한 deadline이
  없고, retry exhaustion 뒤 visibility·online 복귀가 push 구독을 재시작하지 않는다.
- Event 화면은 연결 Competition 수만큼 private channel과 Auth 경계를 반복하며,
  Competition-owned Room 변경은 parent Event snapshot을 즉시 invalidate하지 않는다.

참고 진실 원천은 [아키텍처](../../docs/architecture.md), Task #42·#118·#128·#198·#200·#202
계획·보고 문서와 [Task #42 기술 조사](../tech/task_42_realtime.md)다. 특히 Task #118은
managed `realtime.messages` 파티션 누락이 정상 Room 저장을 rollback한 운영 장애를
증명했다. 따라서 이번 작업은 DB mutation을 해당 table과 다시 결합하지 않는다.

## 범위

### 포함

- Room mutation 전체 publication budget과 CAS retry 공유 deadline
- Room provisional finite lifetime과 same-revision canonical convergence
- match canonical save response의 monotonic revision 적용
- Event·Competition publisher, session, Auth, subscribe attempt deadline
- refresh 진행 중 dirty 상태와 정확히 한 trailing refresh
- 다중 target Auth single-flight와 generation-safe cleanup
- retry exhaustion 뒤 visibility·online push 복구
- Event aggregate invalidation과 channel fan-out 축소
- private receive-only Broadcast와 partition-independent save 회귀 검증
- two-session Room·Event·Competition 실제 브라우저 QA
- 고정 sleep 없는 50회 remote-DOM latency 측정
- 관련 테스트, 공식 아키텍처, 단계·최종 보고 문서

### 제외

- DB mutation과 Supabase managed `realtime.messages` insert의 재결합
- 다른 Realtime vendor나 transport로 교체
- 운영 요구와 계측 근거가 없는 durable outbox, replay log, distributed queue 도입
- UUID bearer-capability topic을 `auth.uid()` entitlement 체계로 전환
- Realtime과 무관한 경기 규칙, UI 디자인, 배포 플랫폼 변경
- Issue #207 PR merge와 Issue 수동 종료

## 설계 방향

- Postgres document와 monotonically increasing revision을 유일한 durable SOT로 유지한다.
- Broadcast는 저지연 speculative 전달과 invalidation 수단으로만 사용하고 HTTP 성공을
  subscriber 수신 또는 durable delivery 보장으로 해석하지 않는다.
- Room publication은 요청별 독립 deadline이 아니라 mutation과 모든 CAS attempt가
  공유하는 budget을 사용한다. Broadcast 장애는 DB 저장 성공을 rollback하지 않는다.
- provisional pending은 mutation ID, 기준 revision, 유한 lifetime을 가진다. rejection
  delivery에 의존하지 않고 DB-backed canonical snapshot이 speculation을 정리한다.
- initiating match UI의 canonical 결과는 가장 높은 적용 revision보다 오래된 응답을
  거부하거나 revisioned Room store를 통해 적용한다.
- Event·Competition refresh는 고정 시간 lock만 사용하지 않고 진행 중 event를 dirty로
  기록한다. snapshot revision 수렴 또는 hard fallback 뒤 trailing refresh를 정확히
  한 번 수행한다.
- browser Supabase session 확보는 single-flight로 공유하되 generation·dispose 경계를
  넘은 callback은 적용하지 않는다.
- retry exhaustion은 영구 terminal 상태가 아니다. foreground visibility와 online
  이벤트에서 새 generation으로 bounded subscription을 다시 시작한다.
- Event 화면은 aggregate invalidation을 소비해 Competition별 channel 수와 parent snapshot
  stale 창을 줄인다. Competition 단독 화면의 resource topic 계약은 유지한다.
- test는 fixed sleep 없이 deferred promise, injected clock·scheduler·random,
  observable revision/DOM event를 사용한다.
- 구현 전 Next.js 16 관련 API는 `node_modules/next/dist/docs/`의 현재 설치 문서를 읽고
  해당 계약에 맞춘다.

## 문서 위치 판단

- 대상 독자: TTScore 사용자 동작을 검증하는 유지보수자, Realtime 경계를 수정하는
  기여자, Task #207을 이어받는 후속 작업자
- 공식화 수준: Realtime SOT·전송·수렴 보장은 제품 아키텍처의 공식 계약이고,
  구현·측정·승인 근거는 Issue별 내부 작업 기록이다.
- 선택 경로:
  - 공식 계약: `docs/architecture.md`
  - 수행·구현 계획: `mydocs/plans/task_207*.md`
  - 단계 결과: `mydocs/working/task_207_stage*.md`
  - 최종 결과: `mydocs/report/task_207_report.md`
- 대안 경로: `mydocs/tech/`에 새 설계 문서를 추가하는 방법이 있으나, Task #42 기술
  조사와 공식 아키텍처에 이미 기준이 있어 중복 진실 원천을 만들지 않는다.
- 선택 이유: 제품 경계는 기존 공식 문서에서 최소 수정하고, 일회성 RED/GREEN·측정
  증거는 Hyper-Waterfall task 산출물에 분리한다.

## 예상 변경 파일

- Room server·transport
  - `src/server/room/application-service.ts`
  - `src/server/data/realtime/room-publisher.ts`
  - `src/server/data/realtime/supabase-broadcast-request.ts`
- Room client·match
  - `src/app/r/[roomCode]/_live/room-live-model.ts`
  - `src/app/r/[roomCode]/_live/room-live-store.ts`
  - `src/app/r/[roomCode]/_live/room-live-provider.tsx`
  - `src/app/r/[roomCode]/m/[matchIndex]/match-score-sync-model.ts`
  - 관련 match input hook·component
- Event·Competition
  - `src/domain/event/competition-realtime.ts`
  - `src/app/_client/supabase-browser.ts`
  - `src/app/_resources/event-competition-realtime-client.ts`
  - `src/app/_resources/event-competition-realtime.tsx`
  - `src/server/data/realtime/event-competition-publisher.ts`
  - `src/app/_actions/event/actions.ts`
  - `src/app/_actions/competition/actions.ts`
  - `src/app/e/[eventCode]/event-console.tsx`
  - `src/app/c/[competitionCode]/competition-console.tsx`
- 자동 검증
  - `tests/domain/room/room-realtime-lifecycle.test.ts`
  - `tests/domain/room/room-realtime-mutations.test.ts`
  - `tests/domain/room/room-application-service.test.ts`
  - `tests/server/data/realtime/room-publisher.test.ts`
  - `tests/domain/match/match-score-sync-model.test.ts`
  - `tests/domain/match/match-set-editing.test.ts`
  - `tests/domain/event/realtime.test.ts`
  - `tests/domain/event/realtime-lifecycle.test.ts`
  - `tests/server/data/realtime/event-competition-publisher.test.ts`
  - `tests/integration/supabase/realtime-publish.test.ts`
  - 필요 시 Task #207 전용 event-driven browser/performance harness
- 문서
  - `docs/architecture.md`
  - `mydocs/plans/task_207_impl.md`
  - `mydocs/working/task_207_stage*.md`
  - `mydocs/report/task_207_report.md`

실제 RED 재현과 LSP reference 결과에 따라 파일 수는 줄일 수 있다. 범위 밖 파일을
수정해야 하면 구현계획서에서 근거와 영향을 먼저 승인받는다.

## 잠정 단계

1. **Room 경합과 canonical convergence**
   - publication budget 누적, ghost provisional, reverse match response를 RED로 재현한다.
   - mutation-wide budget, finite speculation, monotonic canonical response를 구현한다.
2. **Event·Competition refresh와 subscription lifecycle**
   - trailing refresh loss, unbounded attempt, auth fan-out, exhausted reconnect를 RED로 재현한다.
   - refresh coordinator, bounded/single-flight Auth, visibility·online restart를 구현한다.
3. **Event aggregate invalidation과 통합 회귀**
   - parent invalidation 누락과 channel fan-out 계약을 고정한다.
   - aggregate invalidation을 연결하고 private receive-only·partition-independent save를
     local Supabase에서 검증한다.
4. **실제 브라우저와 성능 검증**
   - Room·Event·Competition 두 세션 happy/failure surface를 실제 브라우저로 확인한다.
   - 50회 event-driven remote-DOM 측정으로 p95·최대 지연 기준을 검증한다.
5. **통합 검증, 문서와 게시 준비**
   - lint, 전체 test·coverage, local Supabase, production build를 통과한다.
   - 공식 아키텍처, 단계·최종 보고서와 PR 검증 근거를 정리한다.

각 단계는 해당 Stage 보고서와 green commit을 만든 뒤 작업지시자 승인을 받아 다음
단계로 진행한다.

## 검증 계획

### 단계별 검증

- Stage 1
  - deferred publisher와 fake clock으로 additive deadline·CAS retry RED→GREEN
  - missed rejection + same-revision snapshot + unrelated authoritative RED→GREEN
  - `R+2` 뒤 `R+1` canonical response RED→GREEN
  - changed-file LSP diagnostics, Room·match targeted tests, lint
- Stage 2
  - refresh N 진행 중 event N+1 trailing refresh RED→GREEN
  - pending session/sign-in/setAuth/subscribe deadline RED→GREEN
  - multi-target single-flight Auth와 visibility·online restart RED→GREEN
  - Event·Competition targeted tests와 lint
- Stage 3
  - Event aggregate invalidation과 channel membership 테스트
  - local Supabase 두 익명 session private receive, client publish 거부
  - `realtime.messages` partition과 무관한 Room/Event/Competition 저장
- Stage 4
  - agent-browser 두 context Room·Event·Competition happy path
  - Broadcast 차단, rejection 유실, reverse response, reconnect failure path
  - event-driven 50회 remote-DOM latency JSON·log·screenshot
- Stage 5
  - 전체 lint, test coverage, core coverage, local Supabase verification
  - production build/start HTTP surface와 browser smoke
  - reviewer 목표·품질·보안·QA gate

### 통합 검증

```bash
pnpm lint
node --env-file-if-exists=.env --test \
  tests/domain/room/room-realtime-lifecycle.test.ts \
  tests/domain/room/room-realtime-mutations.test.ts \
  tests/domain/room/room-application-service.test.ts \
  tests/server/data/realtime/room-publisher.test.ts \
  tests/domain/match/match-score-sync-model.test.ts \
  tests/domain/match/match-set-editing.test.ts \
  tests/domain/event/realtime.test.ts \
  tests/domain/event/realtime-lifecycle.test.ts \
  tests/server/data/realtime/event-competition-publisher.test.ts
pnpm supabase:verify
pnpm verify
pnpm build
pnpm local:final -- 207
```

실제 브라우저 검증은 HTTP port `10207`을 사용한다. long-lived server와 local Supabase,
브라우저 context, Compose project, 임시 파일은 QA 직후 종료·삭제하고 cleanup 영수증을
Stage 보고서에 기록한다.

## 리스크

- publication budget을 지나치게 줄이면 healthy network에서도 provisional delivery가
  줄 수 있다. Task #42 기준과 새 50회 측정으로 조정하며 DB 저장은 항상 우선한다.
- finite speculation 만료는 잠시 적용된 UI가 canonical 상태로 되돌아가는 것을 보일 수
  있다. 무기한 ghost state보다 명시적 수렴을 우선하고 사용자 메시지는 기존
  non-sensitive 진단 경계를 따른다.
- Event aggregate invalidation은 중복 Broadcast를 만들 수 있다. event ID와 revision으로
  중복을 제거하고 Competition 단독 화면 계약을 회귀 테스트한다.
- Auth single-flight는 stale token 또는 disposed generation을 재사용할 수 있다. 현재
  token을 매 attempt에서 확인하고 late callback을 generation guard로 차단한다.
- `router.refresh()`는 completion promise가 없다. snapshot revision 관찰과 hard fallback을
  결합하고 fixed 250ms lock만으로 완료를 추정하지 않는다.
- 실제 hosted Supabase latency는 local 수치와 다를 수 있다. 이번 PR은 재현 가능한 local
  기준을 통과하고 hosted 계측은 검증 한계로 명시한다.
- LSP가 dependency 설치 또는 freshness 문제로 실패하면 실패를 숨기지 않고 production
  TypeScript build와 전체 test를 추가 근거로 사용한다.

## 승인 요청 사항

- 위 포함·제외 범위와 Postgres SOT·partition-independent Broadcast 경계를 승인해
  주십시오.
- 잠정 5개 Stage와 각 단계별 승인·보고·커밋 절차를 승인해 주십시오.
- Task #42의 local remote-DOM p95 250ms 이하·최대 500ms 이하를 성능 수용 기준으로
  사용하는 것을 승인해 주십시오.
- 수행계획 승인 후 `mydocs/plans/task_207_impl.md` 구현계획서 작성 단계로 진행하는 것을
  승인해 주십시오.
