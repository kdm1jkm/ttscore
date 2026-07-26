# 단계 보고서 — Task #179 Stage 1 동기화 정책과 상태 계약 구현

GitHub Issue: [#179](https://github.com/kdm1jkm/ttscore/issues/179)
구현계획서: [`task_179_impl.md`](../plans/task_179_impl.md)
Stage: 1

## 단계 목적

DB polling과 Realtime 재구독을 실제 lifecycle에 연결하기 전에 timer 정책, 사용자 표시 상태, retry window, polling snapshot revision 수렴 규칙을 순수 함수와 자동 테스트로 고정한다. 현재 Next.js 16.2.10의 `router.refresh()` 계약을 저장소에 설치된 문서에서 확인해 Stage 3 provider 설계의 전제를 확정한다.

## 산출물

| 파일 | 변경 요약 |
|---|---|
| `src/app/r/[roomCode]/_live/room-sync-policy.ts` | polling 10초 ±20%, Realtime retry 1초 지수 증가·30초 cap·±20% jitter·2분 window, connection state와 사용자 문구 순수 계약 추가 |
| `src/app/r/[roomCode]/_live/room-realtime-port.ts` | 향후 adapter가 전달할 `onConnectionState` 선택 callback 계약 추가 |
| `src/app/r/[roomCode]/_live/room-live-model.ts` | 같은·과거 revision과 다른 realtime key의 full snapshot replacement를 no-op으로 처리 |
| `tests/domain/room/room-sync-policy.test.ts` | polling/retry delay, jitter 경계, retry window, 사용자 문구 금지 용어 테스트 추가 |
| `tests/domain/room/room-live-model.test.ts` | polling snapshot이 optimistic pending 상태와 최신 revision을 보존하는 회귀 테스트 추가 |
| `mydocs/working/task_179_stage1.md` | Stage 1 구현·검증·잔여 위험 기록 |

## 본문 변경 정도 / 본문 무손실 여부

코드 작업으로 문서 원문 보존 대상은 없다. 기존 private Realtime topic, auth/session 준비, channel 구독, provisional·authoritative·rejected event 적용 동작은 수정하지 않았다. `RoomRealtimePort`에는 optional callback만 추가해 기존 adapter와 호출부 호환성을 유지했다.

`security-review` 기준으로 정책과 사용자 메시지에는 token, session, secret, raw 오류 객체를 저장하지 않았다. 기존 내부 diagnostic code/status와 사용자 connection state를 타입 수준에서 분리했고, 신규 사용자 문구에는 `Realtime`, `구독`, `인증`, raw channel status가 포함되지 않음을 테스트했다.

## 검증 결과

실행 명령:

```bash
pnpm install --frozen-lockfile
rg --files node_modules/next/dist/docs | rg "router|refresh|linking-and-navigating"
node --env-file-if-exists=.env --test tests/domain/room/room-sync-policy.test.ts tests/domain/room/room-live-model.test.ts
pnpm exec biome check "src/app/r/[roomCode]/_live/room-sync-policy.ts" "src/app/r/[roomCode]/_live/room-realtime-port.ts" tests/domain/room/room-sync-policy.test.ts tests/domain/room/room-live-model.test.ts
git diff --check
git status --short
```

결과:

- OK — `pnpm install --frozen-lockfile`: lockfile 변경 없이 462개 package를 pnpm store에서 연결했다.
- OK — 설치된 Next.js 16.2.10 `useRouter` 문서에서 `router.refresh()`가 서버 요청과 Server Component 재렌더링을 수행하고 갱신 payload를 client tree에 병합하며 영향받지 않은 client/browser state를 보존함을 확인했다.
- OK — 같은 문서와 `refresh` 문서에서 client `router.refresh()`와 Server Action 전용 `next/cache`의 `refresh()`가 모두 반환값이 없는 계약임을 확인했다. Stage 3은 Promise 완료를 가정하지 않는다.
- OK — targeted tests: 2 suites, 19 tests, 19 pass, 0 fail.
- OK — Biome: 4 files checked, 0 error.
- OK — `git diff --check`: whitespace 오류 없음.
- OK — `git status --short`: Stage 1 대상 소스·테스트와 본 보고서 외 변경 없음. `pnpm-lock.yaml` 변경 없음.
- 환경 참고 — sandbox 실행은 pnpm store junction의 `zustand/vanilla` package export를 읽지 못해 기존 room model test가 시작 전에 실패했다. 동일 명령을 승인된 파일 접근 경로에서 재실행해 19/19 통과로 판정했다.

## 잔여 위험

- retry delay 최종값은 개별 최대 30초를 넘지 않도록 jitter 적용 뒤 hard cap한다. cap 구간에서는 양의 jitter가 잘리므로 분포가 비대칭이지만 승인된 최대 대기 계약을 우선한다.
- `router.refresh()`에는 완료 Promise가 없다. Stage 3에서 새 `initialSnapshot` 수신을 주 해제 신호로 사용하고 제한된 fallback timer를 별도로 구현해야 한다.
- 현재 사용자 UI는 아직 기존 internal diagnostic 문구를 표시한다. 사용자 connection state 연결과 개발 용어 제거는 Stage 3 범위다.

## 다음 단계 영향

- Stage 2는 `roomRealtimeRetrySchedule`과 `RoomRealtimeConnectionState`를 Supabase adapter lifecycle에 적용한다.
- adapter test는 clock, random, timer를 주입해 실제 2분 대기 없이 attempt 수, channel cleanup, 성공 reset, exhausted 전이를 검증한다.
- Stage 3 polling snapshot은 Stage 1의 revision 단조 증가 guard를 그대로 사용해야 한다.

## 승인 요청

- 작업지시자가 최종보고서까지 사전 승인했으므로 Stage 1 산출물과 검증 결과를 커밋한 뒤 Stage 2 제한된 Realtime 재구독 구현으로 진행한다.
