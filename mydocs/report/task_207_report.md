# 최종 결과보고서 — Room·Event·Competition Realtime 지연·수렴 경합 전면 보강

GitHub Issue: [#207](https://github.com/kdm1jkm/ttscore/issues/207)
수행계획서: [`task_207.md`](../plans/task_207.md)
구현계획서: [`task_207_impl.md`](../plans/task_207_impl.md)

## 작업 요약

TTScore의 Room·Event·Competition 실시간 동기화를 정상 연결에서는 낮은 지연으로
유지하고, Broadcast·Auth·subscribe·refresh·동시 수정 장애에서는 Postgres revision
SOT로 유한 시간 안에 수렴하도록 보강했다.

5개 Stage로 다음 결과를 구현·검증했다.

1. Room mutation 전체 publication budget, same-revision canonical convergence,
   initiating UI canonical revision gate
2. Event·Competition publisher·Auth·subscribe deadline, retry-safe Auth
   single-flight, dirty trailing refresh와 exhaustion resume
3. Event one-channel aggregate invalidation, multi-topic Competition fan-out,
   competition-owned Room canonical phase invalidation
4. 실제 production browser 두 세션, Realtime outage·concurrent writers,
   50회 latency·visual QA
5. 공식 architecture 계약, full verify, independent review와 PR 게시 준비

DB RPC는 `realtime.messages`와 계속 분리했다. Realtime transport 실패는 이미 성공한
DB save를 rollback하지 않으며, polling·재구독 refresh가 최종 recovery다. durable
outbox·replay log·다른 broker는 운영 요구가 없어 도입하지 않았다.

## 변경 파일 목록과 영향 범위

| 범위 | 주요 파일 | 영향 |
|---|---|---|
| Room server | `src/server/room/application-service.ts`, `src/server/data/realtime/room-publisher.ts` | logical mutation 500ms budget, caller AbortSignal, post-commit phase invalidation |
| Room client | `src/app/r/[roomCode]/_live/room-live-model.ts` | same-revision DB snapshot이 missed rejection speculation 정리 |
| Match input | `match-score-sync-model.ts`, detailed/winner-only/set-editor hooks | highest applied canonical revision으로 늦은 응답 거부 |
| Event lifecycle | `event-competition-realtime-client.ts` | 10초 attempt, Auth single-flight, exhaustion resume |
| Refresh state | `event-competition-refresh-controller.ts`, `event-competition-realtime.tsx` | dirty trailing, single snapshot completion signal, 250ms hard fallback |
| Aggregate routing | Event·Competition consoles, domain event schema | Event topic 하나, observed resources, aggregate completion key |
| Server fan-out | Competition action/service, Event publisher | strict Competition payload를 own Competition+owner Event topic에 병렬 전달 |
| Room parent invalidation | `competition-phase-invalidator.ts`, Room composition, Competition store | phase delta만 abortable lookup 후 aggregate invalidation |
| Security/persistence | Supabase integration tests와 기존 schema | receive-only, client publish 거부, partition-independent save 보존 |
| 공식 문서 | `docs/architecture.md` | 실제 SOT·deadline·routing·recovery 계약 반영 |
| 작업 문서 | Task #207 plans, Stage 1~5, final report | 승인·RED→GREEN·검증·cleanup·PR 근거 |

최종 문서 commit을 제외한 implementation candidate `c673eba0` 기준 전체 Task diff는
42개 파일, 4,349줄 추가, 353줄 삭제다. 대부분은 계획·Stage 보고서와
deterministic test coverage다.

branch base는 `9406ee7c724b13093de41d88ae43292dee77d4e1`이며
`git merge-base HEAD origin/main`도 같은 SHA다. base→candidate 42개 경로는
`docs/architecture.md`, Task #207 문서, 승인된 `src/app`·`src/domain`·`src/server`
Realtime surface와 focused tests로만 구성되고 예상 밖 경로는 0개다.

이 정량값은 review 대상 implementation candidate의 경계를 명시한 것이며, 이후
review verdict를 기록하는 docs-only final report commit은 포함하지 않는다.

scope inventory: `/tmp/ttscore-task207-evidence/stage5/scope-inventory.log`

## 문서 위치 검증

- 제품·기여자 공식 Realtime 계약은 기존 [`docs/architecture.md`](../../docs/architecture.md)에
  최소 수정했다.
- Issue별 수행·구현 계획은 `mydocs/plans/task_207*.md`에 유지했다.
- Stage RED→GREEN·QA·cleanup 근거는 `mydocs/working/task_207_stage*.md`에 유지했다.
- 최종 수용 기준·정량 비교·잔여 위험은 현재 `mydocs/report/task_207_report.md`에
  모았다.
- 새 `mydocs/tech/` 문서를 만들지 않았다. Task #42 기술 조사와 공식 architecture를
  중복 진실 원천으로 복제하지 않았다.

## 변경 전·후 정량 비교

| 항목 | 변경 전 또는 RED | 변경 후 |
|---|---:|---:|
| Room publication deadline | event·retry별 최대 5초 누적 | logical mutation 전체 500ms |
| Event HTTP publisher | timeout 없음 | 1초 shared deadline |
| Event subscription attempt | pending 단계 무제한 | generation별 10초 |
| concurrent no-session Auth | anonymous/setAuth 2/2 | 1/1 single-flight |
| same-revision ghost pending | 2개 잔류 | 0개 |
| reverse canonical response | R+2 뒤 R+1 적용 | R+1 거부, highest R+2 |
| Event page channel | Event 1 + linked Competition N | Event 1 |
| aggregate browser refresh | Event 6780.9ms, Competition 1874.2ms | Event 46.8ms, Competition 47.3ms |
| Room 50회 remote-DOM p50 | Task #42 수용 기준만 존재 | 25.2ms |
| Room 50회 remote-DOM p95 | 수용 기준 250ms | 27.4ms |
| Room 50회 remote-DOM max | 수용 기준 500ms | 32.7ms |
| 500ms 초과 | 허용 0 | 0/50 |
| Realtime outage DB save | transport 장애 영향 위험 | save 유지, 9592ms polling 수렴 |
| concurrent browser writers | 회귀 가능성 | 두 edit+view 모두 Alpha 2/Beta 1 |

Task #42의 250ms p95·500ms max 기준을 그대로 사용했다. Task #207 측정은 production
build와 local loopback Supabase에서 수행했으며 hosted WAN 성능으로 일반화하지 않는다.

## 검증 결과

### 단계별 검증 결과

| Stage | 결과 | 핵심 근거 |
|---|---|---|
| 1 | OK | publication·ghost·reverse RED 3건, targeted 85/85, lint, typecheck, build, module driver |
| 2 | OK | publisher/attempt/Auth/resume/trailing RED 8건, targeted 27/27, module driver |
| 3 | OK | aggregate/publisher/Room phase/owner routing RED→GREEN, targeted 74/74, local Supabase |
| 4 | OK | 50회 p95 27.4ms/max 32.7ms, outage recovery, concurrent writers, aggregate 46.8/47.3ms, visual PASS |
| 5 | OK | official architecture, `pnpm verify`, independent goal·quality·security·QA·context review, clean publication state |

수용 기준별 결과:

- OK — never-resolving publisher와 CAS retry가 logical 500ms budget 하나를 공유
- OK — Broadcast·invalidation failure가 DB commit을 rollback하지 않음
- OK — same-revision canonical snapshot이 ghost provisional 제거
- OK — `R+2` 뒤 `R+1` response가 initiating UI를 회귀시키지 않음
- OK — pending refresh 중 event가 dirty trailing refresh 하나로 수렴
- OK — session/Auth/subscribe 10초 attempt와 Auth single-flight
- OK — shared Auth flight waiter refcount, staggered timeout replacement, serialized latest-token application
- OK — retry exhaustion 뒤 visibility·online resume, dispose 뒤 재시작 없음
- OK — Event one-channel aggregate와 Competition/owner Event dual-topic payload
- OK — private receive-only, anonymous publish non-OK, known-topic bearer model 유지
- OK — current `realtime.messages` partition 제거 뒤 Room save 성공
- OK — 50회 p95 ≤250ms, max ≤500ms
- OK — CJK·overflow·score consistency visual QA
- OK — browser, server, Podman, port, env, shim cleanup

최종 자동 검증:

```bash
pnpm verify
```

- exit 0
- repository lint
- full coverage threshold
- core coverage threshold
- TypeScript
- Next.js production build
- static pages 12/12

local integration:

```bash
pnpm supabase:verify -- -p ttscore-supabase-207
```

- partition-independent save
- Event·Competition ownership·rollback·IDOR
- private known-topic receive
- anonymous client publish denial
- direct Broadcast failure isolation

raw evidence는 `/tmp/ttscore-task207-evidence/stage1`부터 `stage4`에 있고, committed 요약은
Stage 보고서에 남겼다.

최종 post-implementation review:

| Lane | Verdict | 근거 |
|---|---|---|
| 목표·제약 | PASS | full acceptance, reports, base/scope, `pnpm verify`, PR-readiness |
| 코드 품질·concurrency | PASS | Auth waiter/refcount, staggered timeout, desired-token serialization, refresh single completion |
| 보안 | PASS | 80/80 security/lifecycle/schema, private receive-only, secret·routing·DB separation |
| 실행 QA | PASS | 30/30 Event tests, lint, typecheck, retained browser/visual/cleanup hashes |
| context/history | PASS | Task #42/#118, Korean docs, c673eba0 implementation candidate, unexpected paths 0 |

1차·delta review에서 찾은 hung flight, duplicate completion, cross-disposal flight eviction,
staggered waiter retry와 newest-token ordering blocker는 모두 같은 Stage에서 RED→GREEN으로
수정했다. 최종 valid lane은 모두 PASS이며 blocker는 0이다.

## 잔여 위험과 후속 작업

### 잔여 위험

- Broadcast는 subscriber-level durable delivery가 아니다. process crash 또는 전송 유실
  뒤에는 재구독 refresh·foreground polling이 복구한다.
- local 27.4ms p95는 hosted Supabase·WAN latency를 증명하지 않는다.
- `competition.room-updated`는 Room phase edge event라 Competition revision보다 낮아도
  refresh한다. 발행을 canonical phase 변화에만 제한했지만 duplicate event가 refresh
  하나를 추가할 수 있다.
- Event snapshot은 Event·Competition·Room cross-resource transaction snapshot이
  아니다. dirty trailing refresh와 polling으로 최종 수렴한다.
- private topic은 UUID를 아는 authenticated session이 수신하는 bearer-capability
  모델이다. access-code entitlement authorization으로 오인하지 않는다.
- browser에서 120초 exhaustion 전체 시간을 직접 기다리지 않고 deterministic fake
  lifecycle test로 resume·cleanup을 검증했다.

### 후속 작업 후보

- production publisher failure율, revision gap, polling recovery age가 수용 가능한지
  운영 관측한다.
- process crash 뒤 polling보다 빠른 push 복구 SLO가 실제로 요구될 때만 application-owned
  outbox/queue를 별도 Issue로 검토한다.
- access-code 보유자에게 topic entitlement를 제한해야 한다면 `auth.uid()` 기반
  entitlement 발급·만료를 별도 보안 Issue로 설계한다.
- hosted latency가 local 기준을 벗어나면 deadline 숫자만 늘리지 않고 DB·publisher·RSC
  구간을 분리 계측한다.

## 작업지시자 승인 요청

- Task #207 구현·문서·검증·review 결과와 main 대상 Open PR 게시를 승인해 주십시오.
- PR은 merge하지 않고 reviewer·CI 상태 확인을 위해 Open 상태로 둔다.
- Issue #207은 PR 본문의 `Closes #207`에 의해 main merge 시 자동 종료되게 하고 수동
  종료하지 않는다.
