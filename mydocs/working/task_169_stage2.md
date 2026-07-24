# 단계 보고서 — Task #169 Stage 2

GitHub Issue: [#169](https://github.com/kdm1jkm/ttscore/issues/169)
구현계획서: [`task_169_impl.md`](../plans/task_169_impl.md)
Stage: 2

## 단계 목적

Event/Competition Realtime refresh provider에 polling fallback 정책을 구현했다. 기본 10초 interval, refresh error capped exponential backoff, ±20% jitter, in-flight coalescing, visibility pause/resume, 마지막 수신 성공 기준 timer reset을 코드와 targeted test로 고정했다.

## 산출물

| 파일 | 변경 요약 |
|---|---|
| `src/domain/event-competition-realtime.ts` | polling policy constants, capped backoff, jitter delay 계산 함수, polling diagnostic code 추가 |
| `src/app/_live/event-competition-realtime.tsx` | 기존 Realtime `router.refresh()` 경계에 polling fallback timer, visibility handling, in-flight skip, polling error diagnostic 추가 |
| `tests/event-competition-realtime.test.ts` | 10초 interval, backoff cap, jitter 범위, polling diagnostic source boundary 검증 추가 |
| `mydocs/working/task_169_stage2.md` | Stage 2 구현·검증 결과 기록 |

## 본문 변경 정도 / 본문 무손실 여부

기존 Event/Competition Realtime subscription과 payload validation 흐름은 유지했다. `EventCompetitionRealtimeRefresh` 내부에 polling fallback schedule만 추가했고, Room Realtime provider/store/projection은 변경하지 않았다. production secret 또는 token 원문을 읽거나 기록하지 않았다.

## 구현 요약

- 기본 interval: `eventCompetitionPollingPolicy.baseIntervalMs = 10_000`.
- error backoff: `10_000ms → 20_000ms → 40_000ms → 80_000ms → 160_000ms → 240_000ms` cap.
- jitter: `eventCompetitionPollingPolicy.jitterRatio = 0.2`, deterministic test 기준 `8_000ms`, `10_000ms`, `12_000ms` 확인.
- 마지막 수신 성공 reset: Realtime refresh, polling refresh, visibility 복귀 refresh 모두 `router.refresh()` 성공 시 `consecutivePollingErrors = 0`과 timer anchor reset을 수행한다.
- polling refresh error는 `polling-refresh-error`, in-flight skip은 `polling-skipped-in-flight`, hidden pause는 `polling-visibility-paused`로 Realtime `auth-session`/`realtime-auth`/`subscribe`와 구분한다.
- hidden 상태에서는 polling timer를 멈추고, visible 복귀 시 coalesced refresh를 요청한 뒤 timer를 다시 계산한다.

## 검증 결과

실행 명령:

```bash
node --env-file-if-exists=.env --test tests/event-competition-realtime.test.ts tests/event-competition-ui.test.ts
git diff --check
```

결과:

- OK — targeted tests `tests 13`, `pass 13`, `fail 0`.
- OK — `.env`는 없었고 Node test가 `--env-file-if-exists`로 계속 실행됨.
- OK — `git diff --check` 경고 없음.

## 잔여 위험

- `router.refresh()` 자체는 synchronous trigger이며 RSC payload 완료 시점을 직접 알려주지 않는다. 기존 Task #163처럼 짧은 pending release window(`250ms`)를 유지했다.
- 실제 two-browser stale 제한은 Stage 4 browser smoke에서 확인해야 한다.

## 다음 단계 영향

- Stage 3에서는 diagnostic/test 경계가 계획과 일치하는지 추가 검토하고, 필요한 경우 source-text 회귀 검증을 보강한다.
- Stage 4에서는 port `10169`에서 browser smoke와 `pnpm test`, `pnpm build`를 실행한다.

## 승인 요청

작업지시자가 “최종보고서까지 진행”을 명시했으므로 Stage 3으로 계속 진행한다.
