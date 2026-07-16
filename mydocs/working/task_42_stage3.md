# Task #42 Stage 3 완료 보고서 — 클라이언트 전체 증분 적용과 DB 복구 구현

GitHub Issue: [#42](https://github.com/kdm1jkm/ttscore/issues/42)
구현계획서: [`task_42_impl.md`](../plans/task_42_impl.md)
Stage: 3

## 단계 목적

Stage 2의 단일 `room:changed` event를 방 현황·세부점수 입력·승자 전용 입력 화면에서 같은 revision 규칙으로 소비한다. 정상 연결에서는 10개 typed change를 추가 fetch·RSC refresh·대기 없이 즉시 적용하고, DB SOT 재조회는 revision 공백·실제 재연결·저장 실패 recovery로 제한한다.

## 산출물

| 파일 | 변경 요약 |
|---|---|
| `src/domain/room-events.ts` | Stage 2 전환용 레거시 document·score event 타입을 제거하고 단일 event 계약만 남겼다. |
| `src/app/r/[roomCode]/room-realtime-port.ts` | `onEvent`와 실제 `onReconnect`만 제공하는 단일 port로 교체했다. |
| `src/app/r/[roomCode]/supabase-room-realtime.ts` | runtime parser, private short replay, 첫 구독·재연결 구분, auth/unmount 안전 cleanup을 구현했다. |
| `src/app/r/[roomCode]/room-live-model.ts` | 공통 revision sequencer, pending buffer, recovery 상태와 10개 change의 immutable `RoomSnapshot` 적용을 구현했다. |
| `src/app/r/[roomCode]/room-live-store.ts` | 단일 event 수신·snapshot 교체·recovery 요청 action으로 Zustand store를 바꿨다. |
| `src/app/r/[roomCode]/room-live-state.ts` | 정상 event 즉시 적용과 gap·reconnect recovery coalescing을 연결했다. |
| `src/app/r/[roomCode]/room-match-utils.ts` | document match delta를 이름·draft timestamp를 포함한 view snapshot으로 바꾸는 순수 projection을 추가했다. |
| `src/app/r/[roomCode]/room-client.tsx` | 전체 `RoomSnapshot`을 live store에서 렌더하고 room 완료 안내도 event 상태를 따르게 했다. |
| `src/app/r/[roomCode]/m/[matchIndex]/match-score-port.ts` | 경기 입력도 공통 `RoomRealtimeEvent`와 reconnect 계약을 사용하게 했다. |
| `src/app/r/[roomCode]/m/[matchIndex]/match-score-adapter.ts` | 공통 Supabase 구독 port를 그대로 연결한다. |
| `src/app/r/[roomCode]/m/[matchIndex]/match-score-sync-model.ts` | document match의 draft·clear·final과 room 완료를 입력 화면 상태로 바꾸는 순수 모델을 추가했다. |
| `src/app/r/[roomCode]/m/[matchIndex]/use-match-score-sync.ts` | 세부점수 save 응답·Realtime event·gap/reconnect/save-failure recovery를 하나의 revision sequencer에 연결했다. |
| `src/app/r/[roomCode]/m/[matchIndex]/match-input-client.tsx` | 세부점수 화면이 정상 event를 즉시 적용하고 recovery callback만 `router.refresh()`를 사용하게 했다. |
| `src/app/r/[roomCode]/m/[matchIndex]/winner-only-match-input.tsx` | 승자 전용 화면에도 동일 revision·recovery 규칙과 room 완료 반영을 구현했다. |
| `tests/room-live-model.test.ts` | 10개 change 연속 적용, standings·draft, 중복·과거·타방 무시, gap buffer·snapshot 복구·semantic 오류를 검증한다. |
| `tests/match-score-sync-model.test.ts` | 경기 입력의 draft·clear·final·room 완료와 타 경기 무시를 검증한다. |
| `tests/room-realtime-lifecycle.test.ts` | runtime parse, short replay config, 첫 구독·실제 재연결, auth 중 unmount, 반복 cleanup을 검증한다. |
| `mydocs/orders/20260717.md` | Stage 3 완료보고서 승인 대기 상태로 갱신했다. |
| `mydocs/working/task_42_stage3.md` | Stage 3 변경·검증·잔여 위험과 Stage 4 입력을 기록했다. |

## 본문 변경 정도 / 본문 무손실 여부

Stage 2의 DB schema, 서버 mutation, 10개 change payload와 13개 mutation 발행 계약은 변경하지 않았다. 기존 화면의 정렬·fullscreen·점수 입력·수정 동작도 유지했다.

클라이언트 동기화 경로는 다음과 같이 교체했다.

- 정상 event는 `revision === current + 1`일 때만 즉시 snapshot에 적용한다.
- 중복·과거·다른 방 event는 상태 객체를 바꾸지 않고 무시한다.
- 미래 revision은 최대 64개 pending map에 보관하고 즉시 recovery를 요청한다. 누락 event가 뒤늦게 와도 시작된 recovery는 DB snapshot으로 확인할 때까지 유지한다.
- recovery snapshot revision 이하 pending은 버리고, snapshot보다 큰 연속 pending은 즉시 이어 적용한다. stale snapshot이나 semantic 오류는 recovery 상태를 유지한다.
- member·room 설정·schedule·match·completion change를 적용한 뒤 기존 standings 순수 계산을 재사용한다.
- `match.updated`는 현황 화면과 세부점수·승자 전용 입력에서 draft·clear·final을 동일하게 처리한다. action 응답이 event보다 먼저 오거나 나중에 와도 revision으로 중복을 제거한다.
- private channel은 최근 5분의 Database Broadcast를 최대 25개 short replay해 Server snapshot과 hydration·구독 사이의 공백을 증분으로 메운다. replay 중복은 무시하고 revision 공백은 DB recovery로 전환한다.
- 첫 `SUBSCRIBED`는 reconnect가 아니며, 구독 성공 뒤 `CHANNEL_ERROR`·`TIMED_OUT`·`CLOSED`를 거쳐 다시 `SUBSCRIBED`가 된 경우만 reconnect recovery를 요청한다.
- 정상 event 경로에는 `router.refresh()`, debounce, `setTimeout`, `setInterval`이 없다. 남은 `router.refresh()` 3곳은 방 recovery callback, 세부점수 recovery callback, 승자 전용 `startRecovery`다.

`security-review`에 따라 외부 Realtime payload는 strict Zod parser를 통과한 경우만 reducer에 전달한다. room code가 현재 구독과 다른 event도 거부한다. anonymous auth가 끝나기 전에 unmount되면 channel을 만들지 않고, 소유한 channel은 cleanup 반복에도 한 번만 제거한다. token·payload·secret은 로그에 남기지 않는다.

## 검증 결과

실행 명령:

```powershell
node --env-file-if-exists=.env --test tests/room-events.test.ts tests/room-live-model.test.ts tests/match-score-sync-model.test.ts tests/room-realtime-lifecycle.test.ts tests/architecture-boundaries.test.ts
pnpm lint
pnpm test
pnpm exec tsc --noEmit
pnpm build
rg -n --pcre2 "room:document-changed|room:score-changed|\bonDocumentChanged\b|\bonScore\b|RoomScoreChangedEvent|RoomDocumentChangedEvent|receiveScore" src tests
rg -n "router\.refresh" src/app/r/[roomCode]
rg -n "setTimeout|setInterval|debounce" src/app/r/[roomCode]/room-live-model.ts src/app/r/[roomCode]/room-live-state.ts src/app/r/[roomCode]/m/[matchIndex]/use-match-score-sync.ts src/app/r/[roomCode]/m/[matchIndex]/winner-only-match-input.tsx
git diff --check
```

결과:

- OK — Stage 3 지정 계약 테스트 19개가 통과했다.
- OK — 전체 테스트 172개가 통과했다.
- OK — Biome이 193개 파일을 검사했고 오류가 없었다.
- OK — TypeScript `--noEmit` 검사와 Next.js 16.2.10 production build가 통과했다.
- OK — 레거시 event 이름·handler·타입 검색 결과가 없다.
- OK — `router.refresh()`는 recovery 진입점 3곳에만 남았다.
- OK — 정상 Realtime reducer·입력 경로에 timer·interval·debounce 검색 결과가 없다.
- OK — client graph에 server module이 들어오지 않고 source cycle이 없다는 architecture test가 통과했다.
- OK — `git diff --check`가 경고 없이 통과했다.

## 잔여 위험

- Stage 3은 자동 계약·build 검증까지 완료했으며 실제 두 브라우저 세션의 전체 mutation 수용·지연 수치는 Stage 4에서 측정해야 한다.
- short replay는 최대 25개다. 그보다 큰 burst는 reducer가 revision 공백을 감지해 DB snapshot recovery로 수렴하지만 정상 증분 경로보다 비용이 커진다.
- 예외 recovery는 의도적으로 RSC refresh를 사용한다. Stage 4에서 네트워크 단절·복구와 동시 입력 뒤 DB revision과 두 화면 상태가 일치하는지 확인해야 한다.
- 운영 Supabase의 public channel 비활성화와 hosted 환경의 replay·RLS 동작은 Stage 4 수동 검증이 남아 있다.

## 다음 단계 영향

- Stage 4는 설정 단계의 참가자·방 설정 mutation과 진행 단계의 schedule·draft·점수·승자·완료를 두 브라우저 세션에서 전부 확인한다.
- 각 정상 mutation이 전체 refresh 없이 반영되는지 개발자 도구·화면 상태로 확인하고 DB snapshot과 대조한다.
- 세부점수를 최소 50회 반복해 DB commit 완료부터 다른 화면 DOM 반영까지 p50·p95·최댓값을 기록하고 p95 250ms·최대 500ms 기준과 비교한다.
- replay, 중복·역전·누락, 네트워크 단절·재연결, 새로고침·화면 이탈 뒤 room revision 수렴을 검증한다.
- 최종 구현과 측정 결과를 `docs/architecture.md`와 기술 조사 문서에 반영한다.

## 승인 요청

- Stage 3 산출물과 검증 결과를 승인하면 Stage 4의 다중 세션 성능·수용 검증과 공식 문서화를 진행한다.
