# 단계 보고서 — Stage 4 실제 브라우저와 50회 성능 검증

GitHub Issue: [#207](https://github.com/kdm1jkm/ttscore/issues/207)
구현계획서: [`task_207_impl.md`](../plans/task_207_impl.md)
Stage: 4

## 단계 목적

Stage 1~3의 Room·Event·Competition Realtime 동작을 production Next.js, local Supabase,
서로 독립된 실제 Chrome contexts에서 사용한다. 정상 score 동기화, Broadcast 장애
polling 복구, concurrent writer convergence, aggregate Room phase invalidation을
관찰하고 50회 click-to-remote-DOM 성능이 Task #42 기준을 만족하는지 측정한다.

실제 브라우저에서 발견한 aggregate refresh pending 지연은 같은 Stage 안에서
browser RED→GREEN으로 보강한다. 모든 browser, app, container, network, port, env,
temporary shim을 종료·삭제한 뒤 전체 `pnpm verify`를 통과한다.

## 산출물

| 파일 | 변경 요약 |
|---|---|
| `src/app/_resources/event-competition-realtime.tsx` | snapshot·aggregate key를 refresh controller의 단일 completion 신호로 유지한다. |
| `src/domain/event/competition-realtime.ts` | dirty trailing refresh hard fallback을 5초에서 250ms로 줄여 in-flight refresh 중 aggregate event의 최악 지연을 제한한다. |
| `tests/domain/event/realtime.test.ts` | transition completion wiring과 250ms hard fallback policy를 고정한다. |
| `/tmp/ttscore-task207-evidence/stage4/latency-50.json` | 50회 Room click-to-independent-view DOM latency 원시 수치와 통계를 기록한다. |
| `/tmp/ttscore-task207-evidence/stage4/browser-actions.log` | Room happy/outage/concurrent와 Event·Competition aggregate action ledger를 기록한다. |
| `/tmp/ttscore-task207-evidence/stage4/*.png` | Room, Event, Competition, owned Room screenshots와 Competition full-page capture를 기록한다. |
| `/tmp/ttscore-task207-evidence/stage4/visual-qa.log` | lead·independent reviewers의 visual/CJK QA 결과를 기록한다. |
| `/tmp/ttscore-task207-evidence/stage4/full-verify.log` | 전체 lint·coverage·core·build 결과를 기록한다. |
| `/tmp/ttscore-task207-evidence/stage4/cleanup.log` | browser·server·Podman·env·shim cleanup 영수증을 기록한다. |

## 본문 변경 정도 / 본문 무손실 여부

코드 작업이므로 문서 원문 변경은 해당 없다.

- Room publisher, DB CAS, Realtime event schema는 변경하지 않는다.
- Event·Competition strict payload, observed-resource gate, one-channel routing을 유지한다.
- dirty event를 보존하는 trailing refresh contract를 유지한 채 completion signal과
  fallback 상한만 보강한다.
- `router.refresh()`가 completion promise를 반환하지 않는 Next.js 16 계약에서
  snapshot·aggregate key 변화만 authoritative completion으로 사용한다.
- UI layout, copy, theme, score interaction과 accessibility label은 변경하지 않는다.
- DB schema, migration, private topic RLS는 변경하지 않는다.

## 검증 결과

### 실행 환경

- Next.js 16.2.10 production server
- app: `http://127.0.0.1:10207`
- local Supabase: `http://127.0.0.1:8000`
- Podman 5.7.0 + podman-compose 1.6.0
- agent-browser Chrome 152
- isolated named browser sessions
- viewport 1280×800
- `.env.local`을 만든 뒤 production build를 생성해 `NEXT_PUBLIC_*`를 bundle에 반영

Docker CLI가 없어 Podman을 temporary Docker-compatible shim으로 사용했다.

### Room 50회 정상 성능

surface:

- edit: `/r/{editCode}/m/1`
- view: `/r/{viewCode}/m/1`
- action: `Alpha 1점 추가`와 `Alpha 1점 빼기`를 교대
- observable: independent view의 score `section[aria-label]` mutation timestamp
- fixed sleep 없이 button enabled state와 MutationObserver event를 기다림

결과:

```json
{
  "count": 50,
  "p50Ms": 25.2001953125,
  "p95Ms": 27.39990234375,
  "maxMs": 32.7001953125,
  "over250": 0,
  "over500": 0
}
```

- OK — p95 27.4ms ≤250ms
- OK — max 32.7ms ≤500ms
- OK — 500ms 초과 0/50
- 근거: `/tmp/ttscore-task207-evidence/stage4/latency-50.json`

### Room Realtime outage 복구

실행:

- local Realtime container를 중지했다.
- edit context에서 `Alpha 1점 추가`를 저장했다.
- HTTP Broadcast 실패가 DB save를 rollback하지 않았다.
- view context는 polling으로 canonical score를 다시 읽었다.

결과:

- `Alpha 0, Beta 0` → `Alpha 1, Beta 0`
- canonical recovery 9592ms
- foreground polling 8~12초 contract 안에서 수렴
- Realtime container 재시작 뒤 healthy 확인
- screenshots:
  - `/tmp/ttscore-task207-evidence/stage4/room-edit-outage.png`
  - `/tmp/ttscore-task207-evidence/stage4/room-view-recovered.png`

### Room concurrent writers

두 independent edit contexts에서 같은 baseline을 보고 Alpha와 Beta increment를 12ms
차이로 실행했다.

결과:

- edit context 1: Alpha 2, Beta 1
- edit context 2: Alpha 2, Beta 1
- independent view: Alpha 2, Beta 1
- CAS retry와 monotonic response가 canonical DB state로 수렴
- screenshots:
  - `/tmp/ttscore-task207-evidence/stage4/room-edit-concurrent.png`
  - `/tmp/ttscore-task207-evidence/stage4/room-edit2-concurrent.png`
  - `/tmp/ttscore-task207-evidence/stage4/room-view-concurrent.png`

### Aggregate browser RED

실제 competition-owned Room `setup -> league` commit에서 Event·Competition pages가
aggregate event를 받았지만 pending refresh가 unchanged snapshot key로 끝나지 않아
hard fallback 또는 polling까지 기다렸다.

```json
{
  "eventRefreshDelayMs": 6780.89999999851,
  "competitionRefreshDelayMs": 1874.199999999255
}
```

`useTransition` completion signal만 추가한 partial fix에서는:

- Event click-to-RSC 35.4ms — PASS
- Competition click-to-RSC 1930.8ms — FAIL

다른 in-flight refresh가 있을 때도 bounded trailing을 보장하도록 dirty hard fallback을
250ms로 줄였다. 최종 review에서 transition completion effect와 snapshot key effect를
동시에 사용하면 trailing refresh generation을 중복 정리할 수 있음을 확인해,
snapshot key 하나만 completion signal로 남겼다.

근거:

- `/tmp/ttscore-task207-evidence/stage4/aggregate-refresh-red.json`
- `/tmp/ttscore-task207-evidence/stage4/aggregate-transition-partial.json`

### Aggregate browser GREEN

새 Event-owned Competition과 setup Room fixture로 같은 시나리오를 다시 실행했다.
Room `경기 시작` click의 epoch와 각 page RSC resource start epoch를 browser 안에서
기록했다.

```json
{
  "eventClickToRscMs": 46.800048828125,
  "competitionClickToRscMs": 47.300048828125,
  "eventUnder250": true,
  "competitionUnder250": true
}
```

- OK — Event 46.8ms
- OK — Competition 47.3ms
- OK — hard fallback·polling 전 즉시 refresh
- 근거: `/tmp/ttscore-task207-evidence/stage4/aggregate-refresh-green.json`

### 실제 surface screenshots·visual QA

captured:

- Room concurrent scoreboard
- Event aggregate rail
- Competition aggregate editor viewport
- Competition full-page editor·Runtime Tree
- competition-owned Room standings

visual 결과:

- Room score legibility PASS
- Event rail card alignment PASS
- dark-theme contrast·hierarchy PASS
- Korean/CJK glyph clipping 없음
- horizontal overflow·control truncation 없음
- Competition viewport 하단은 normal document scroll이며 full-page capture에서 editor
  boundary, JSON, Prompt Bridge, Runtime Tree가 모두 표시됨
- primary reviewer 최종 PASS
- replacement reviewer GOOD
- blocker 0

근거: `/tmp/ttscore-task207-evidence/stage4/visual-qa.log`

### 자동 통합 검증

실행 명령:

```bash
node --env-file-if-exists=.env --test \
  tests/domain/event/realtime.test.ts \
  tests/domain/event/realtime-refresh-controller.test.ts
pnpm verify
```

결과:

- OK — transition/fallback Event tests 29
- OK — `pnpm verify` exit 0
- OK — repository lint
- OK — full test coverage threshold
- OK — core coverage threshold
- OK — TypeScript
- OK — Next.js production build
- OK — static pages 12/12
- 근거: `/tmp/ttscore-task207-evidence/stage4/full-verify.log`

### cleanup

- agent-browser sessions 0
- app server process 0
- port 10207 listener 0
- Podman project containers 0
- Podman project networks 0
- `.env.local` 없음
- temporary Docker shim 없음
- 결과: CLEAN
- 근거: `/tmp/ttscore-task207-evidence/stage4/cleanup.log`

## 잔여 위험

- 50회 측정은 local loopback production build 기준이다. hosted Supabase·WAN latency는
  별도 운영 관측 대상이다.
- aggregate edge event는 best-effort다. HTTP/WebSocket 유실 시 polling이 최종
  convergence를 담당한다.
- 250ms fallback은 pending refresh가 완료되지 않은 동안 trailing refresh를 시작할 수
  있다. controller dirty coalescing과 React transition이 중복 요청을 제한하며 browser
  RED→GREEN에서 Event·Competition 모두 50ms 미만이었다.
- reverse same-client Server Action response ordering은 deterministic model tests로
  재현했다. 실제 browser에서는 두 independent writers의 CAS convergence를 확인했다.
- browser exhaustion 120초 전체를 기다리는 대신 deterministic lifecycle test에서
  visibility·online `resume()` generation과 cleanup을 검증했다.

## 다음 단계 영향

- Stage 5 공식 아키텍처에 mutation-wide Room budget, same-revision canonical convergence,
  transition-completed trailing refresh, 250ms fallback, Event aggregate topic을 기록한다.
- 최종 보고서와 PR에 50회 latency, outage recovery, concurrent writers, aggregate
  RED→GREEN, local Supabase와 visual evidence를 연결한다.
- review-work는 목표·코드 품질·보안·실제 QA·context를 독립 검토한다.
- Stage 5 production smoke가 새 runtime을 만들면 동일한 cleanup gate를 적용한다.

## 승인 요청

- Stage 4 산출물과 browser RED→GREEN·50회 성능·outage·concurrency·visual QA·cleanup
  결과를 승인하면 Stage 5 통합 검증, 공식 아키텍처와 최종 보고 단계로 진행한다.
