# 단계 보고서 — Task #179 Stage 3 DB polling과 사용자 안내 연결

GitHub Issue: [#179](https://github.com/kdm1jkm/ttscore/issues/179)
구현계획서: [`task_179_impl.md`](../plans/task_179_impl.md)
Stage: 3

## 단계 목적

Realtime 연결 상태와 독립된 DB snapshot polling을 경기방 provider에 연결하고, 최신 revision만 authoritative state로 반영한다. 내부 diagnostic을 사용자 UI 상태에서 분리하고 정상·재시도·한도 초과 상태를 사용자 중심 안내로 표시한다.

## 산출물

| 파일 | 변경 요약 |
|---|---|
| `src/app/r/[roomCode]/_live/room-polling-controller.ts` | 10초 ±20% polling, visibility pause/resume, 즉시 refresh, pending coalescing, 5초 fallback release, dispose cleanup 구현 |
| `src/app/r/[roomCode]/_live/room-sync-policy.ts` | `pollingPendingReleaseMs = 5_000` 정책 추가 |
| `src/app/r/[roomCode]/_live/room-live-provider.tsx` | App Router `router.refresh()` polling, snapshot 수신 release, visibility listener, connection state store 연결 |
| `src/app/r/[roomCode]/_live/room-live-model.ts` | 사용자 상태를 connection state로 전환하고 Realtime event·snapshot 교체에서 보존 |
| `src/app/r/[roomCode]/_live/room-live-store.ts` | `receiveConnectionState` store action 추가, 사용자 diagnostic 저장 제거 |
| `src/app/r/[roomCode]/_live/room-realtime-port.ts` | 기존 개발 용어 사용자 메시지 함수 제거, 내부 diagnostic type과 callback 유지 |
| `src/app/r/[roomCode]/_room/room-client.tsx` | connection state 기반 사용자 안내만 `Notice`로 표시 |
| `tests/domain/room/room-polling-controller.test.ts` | 반복 polling, visibility, coalescing, snapshot/fallback release, sync 오류 cleanup 테스트 추가 |
| `tests/domain/room/room-sync-policy.test.ts` | pending release 정책 검증 추가 |
| `tests/domain/room/room-live-model.test.ts` | connection state 초기값·전이·Realtime event 보존·store action 테스트로 전환 |
| `tests/ui/room-access-ui.test.ts` | Realtime retry adapter와 DB polling provider 경계 분리 검증 |
| `mydocs/working/task_179_stage3.md` | Stage 3 구현·검증 결과 기록 |

## 본문 변경 정도 / 본문 무손실 여부

코드 작업으로 문서 원문 보존 대상은 없다. 기존 경기방 route의 단일 `RoomRealtimeProvider`, Realtime event 즉시 projection, detailed score optimistic update/rollback, edit/view access, completed room 안내는 유지했다.

DB polling은 `room-polling-controller.ts`로 분리해 Supabase adapter의 retry state를 참조하지 않는다. controller는 foreground에서 독자적으로 timer를 예약하고 hidden 상태에서 중지하며 visible 복귀 시 즉시 한 번 refresh한다. `router.refresh()` 완료 Promise를 가정하지 않고 새 `initialSnapshot` 수신 또는 5초 fallback으로 pending을 해제한다.

`security-review` 기준으로 내부 auth/session/channel diagnostic은 adapter callback과 lifecycle 테스트에 남겼지만 사용자 store와 UI에는 저장하지 않는다. 사용자-visible 문자열은 connection state 순수 함수만 제공하며 token, secret, error 객체, raw channel status, `Realtime`·`구독`·`인증` 용어를 포함하지 않는다.

## 검증 결과

실행 명령:

```bash
node --env-file-if-exists=.env --test tests/domain/room/room-sync-policy.test.ts tests/domain/room/room-realtime-lifecycle.test.ts tests/domain/room/room-polling-controller.test.ts tests/domain/room/room-live-model.test.ts tests/ui/room-access-ui.test.ts
pnpm exec biome check "src/app/r/[roomCode]/_live" "src/app/r/[roomCode]/_room/room-client.tsx" tests/domain/room/room-sync-policy.test.ts tests/domain/room/room-realtime-lifecycle.test.ts tests/domain/room/room-polling-controller.test.ts tests/domain/room/room-live-model.test.ts tests/ui/room-access-ui.test.ts
pnpm build
git diff --check
git status --short
```

결과:

- OK — targeted tests: 5 suites, 40 tests, 40 pass, 0 fail.
- OK — polling controller는 연결 상태 입력 없이 10초 주기를 반복하고 snapshot 수신 뒤 pending만 해제하며 다음 주기를 유지한다.
- OK — hidden 시작에는 timer가 없고 visible 복귀 시 즉시 refresh와 다음 polling timer를 예약한다. 다시 hidden이면 polling·pending timer를 정리한다.
- OK — pending refresh 중 visibility event와 polling tick은 coalescing되며 snapshot 수신 또는 5초 fallback 뒤 새 refresh가 가능하다.
- OK — synchronous refresh 오류도 pending lock을 남기지 않는다.
- OK — store의 초기 connection state는 `connecting`, adapter callback은 `retrying` 등 명시 상태만 저장하고 Realtime event가 상태를 임의로 지우지 않는다.
- OK — 같은·과거 revision 및 다른 realtime key의 polling snapshot은 pending optimistic state를 보존하고, 더 큰 revision만 full replacement한다.
- OK — 사용자 메시지는 `retrying`, `exhausted`에만 생성되고 개발 구현 용어와 raw status가 없다.
- OK — Biome: 14 files checked, 0 error.
- OK — `pnpm build`: Next.js 16.2.10 compile, TypeScript, page data, 6개 static page 생성 통과.
- OK — `git diff --check`: whitespace 오류 없음.
- OK — `git status --short`: Stage 3 대상 소스·테스트와 본 보고서 외 tracked 변경 없음.

## 잔여 위험

- `router.refresh()`의 실제 RSC 응답 시각과 polling 수렴은 unit test만으로 확인할 수 없다. Stage 4에서 local Supabase와 두 브라우저를 사용해 WebSocket 차단 중 HTTP polling 수렴을 확인해야 한다.
- browser가 background timer를 throttle하는 동안 10초 상한은 보장하지 않는다. visible 복귀 즉시 refresh 정책을 실제 browser에서 확인한다.
- 현재 controller는 refresh 호출 자체의 sync 오류만 직접 관찰한다. 비동기 서버 실패는 5초 fallback 뒤 다음 polling에서 재시도하며, 사용자에게 별도 기술 오류를 노출하지 않는다.

## 다음 단계 영향

- Stage 4는 포트 `10179`에서 정상 Realtime 즉시 반영, WebSocket 차단 중 retrying 안내와 polling 수렴, transport 복구 후 안내 제거와 즉시성 회복을 검증한다.
- 최종 자동 검증은 전체 `pnpm lint`, `pnpm test`, `pnpm build`를 다시 실행한다.
- 개발·production server와 local-final Compose 자원은 검증 종료 후 남기지 않는다.

## 승인 요청

- 작업지시자가 최종보고서까지 사전 승인했으므로 Stage 3 산출물과 검증 결과를 커밋한 뒤 Stage 4 두 브라우저와 통합 검증으로 진행한다.
