# 단계 보고서 — Task #179 Stage 2 제한된 Realtime 재구독 구현

GitHub Issue: [#179](https://github.com/kdm1jkm/ttscore/issues/179)
구현계획서: [`task_179_impl.md`](../plans/task_179_impl.md)
Stage: 2

## 단계 목적

Stage 1에서 고정한 base retry, 지수 백오프, jitter, 개별 delay cap, 총 retry window를 Supabase 경기방 Realtime adapter에 적용한다. auth·channel 실패를 같은 제한된 lifecycle로 복구하고 성공 reset, 중복 timer/channel 방지, unmount cleanup을 자동 테스트로 검증한다.

## 산출물

| 파일 | 변경 요약 |
|---|---|
| `src/app/r/[roomCode]/_live/supabase-room-realtime.ts` | clock·random·timer 주입, connection state callback, auth/channel 실패 재구독, 2분 watchdog, generation 기반 stale callback 차단, owned channel cleanup 구현 |
| `tests/domain/room/room-realtime-lifecycle.test.ts` | fake lifecycle scheduler, backoff·cap, auth retry, 성공 reset, duplicate failure, retry window, pending attempt exhaustion 테스트 추가 |
| `mydocs/working/task_179_stage2.md` | Stage 2 구현·검증·보안 경계 기록 |

## 본문 변경 정도 / 본문 무손실 여부

코드 작업으로 문서 원문 보존 대상은 없다. 기존 `room:{roomCode}` private topic, `broadcast.self`, anonymous session 준비, `realtime.setAuth`, provisional·authoritative·rejected event 등록, runtime payload parsing은 유지했다.

adapter lifecycle만 확장했다. 각 attempt는 generation을 소유하고, 실패 시 이전 generation을 무효화한 뒤 owned channel을 한 번 제거한다. retry timer와 전체 2분 watchdog은 성공·unsubscribe·exhaustion에서 모두 정리된다.

`security-review` 기준으로 access token은 기존처럼 `setAuth` 호출에만 전달하며 state, diagnostic, timer, 로그에 저장하지 않는다. 오류 객체·stack·secret은 callback으로 전달하지 않고 기존 비민감 code와 channel status만 내부 diagnostic으로 유지한다. 사용자 connection state에는 `connecting`, `connected`, `retrying`, `exhausted` 외 정보가 없다.

## 검증 결과

실행 명령:

```bash
node --env-file-if-exists=.env --test tests/domain/room/room-sync-policy.test.ts tests/domain/room/room-realtime-lifecycle.test.ts
pnpm exec biome check "src/app/r/[roomCode]/_live/room-sync-policy.ts" "src/app/r/[roomCode]/_live/room-realtime-port.ts" "src/app/r/[roomCode]/_live/supabase-room-realtime.ts" tests/domain/room/room-sync-policy.test.ts tests/domain/room/room-realtime-lifecycle.test.ts
git diff --check
git status --short
```

결과:

- OK — targeted tests: 2 suites, 12 tests, 12 pass, 0 fail.
- OK — 최초 channel `SUBSCRIBED` 후 `CHANNEL_ERROR`가 발생하면 기존 channel을 한 번 제거하고 1초 뒤 새 channel을 만든다.
- OK — 같은 stale channel이 `CLOSED`를 중복 전달해도 diagnostic과 retry timer가 추가되지 않는다.
- OK — 성공 재연결은 retry timer와 2분 watchdog을 제거하고, 다음 단절을 attempt 0의 1초 delay부터 다시 시작한다.
- OK — anonymous auth 실패도 `auth-anonymous` 비민감 diagnostic을 유지하면서 1초, 2초 순서로 같은 lifecycle을 사용한다.
- OK — adapter 실제 예약 delay가 `1s → 2s → 4s → 8s → 16s → 30s`로 증가하고 cap 이후 30초를 넘지 않는다.
- OK — 새 attempt가 status를 아직 반환하지 않은 상태에서도 첫 실패 2분 뒤 watchdog이 channel과 timer를 정리하고 `exhausted`로 전환한다.
- OK — 기존 pending auth unmount, repeated subscription, private event parsing 회귀 테스트 통과.
- OK — Biome: 5 files checked, 0 error.
- OK — `git diff --check`: whitespace 오류 없음.
- OK — `git status --short`: Stage 2 adapter·lifecycle test와 본 보고서 외 변경 없음.

## 잔여 위험

- Supabase client 자체 reconnect 동작이 channel status callback을 늦게 전달할 수 있다. generation guard가 stale callback을 차단하지만 실제 브라우저 transport 차단·복구는 Stage 4에서 확인해야 한다.
- connection state는 아직 store와 UI에 연결되지 않았다. 현재 사용자 화면의 기존 diagnostic 문구 제거는 Stage 3 범위다.
- watchdog은 첫 실패부터 2분 wall clock을 사용한다. 브라우저 background throttling 중 실제 callback 시각은 늦어질 수 있지만 visible 복귀 polling이 DB 수렴을 담당하도록 Stage 3에서 분리한다.

## 다음 단계 영향

- Stage 3 provider는 `onConnectionState`를 store에 전달하고 internal `onDiagnostic`을 사용자 UI 상태에서 제거한다.
- DB polling은 adapter의 connection state, retry timer, exhausted 여부를 참조하지 않고 별도 lifecycle로 항상 동작해야 한다.
- Stage 4는 WebSocket transport 차단 뒤 실제 browser에서 retrying 안내, polling 수렴, transport 복구 후 connected reset을 확인한다.

## 승인 요청

- 작업지시자가 최종보고서까지 사전 승인했으므로 Stage 2 산출물과 검증 결과를 커밋한 뒤 Stage 3 DB polling과 사용자 안내 연결로 진행한다.
