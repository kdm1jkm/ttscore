# 단계 보고서 — Task #200 Stage 3

GitHub Issue: [#200](https://github.com/kdm1jkm/ttscore/issues/200)
수행계획서: [`task_200.md`](../plans/task_200.md)
구현계획서: [`task_200_impl.md`](../plans/task_200_impl.md)
Stage: 3 — 구독 복구와 payload 관측

## 단계 목적

Room의 initial/reconnect `SUBSCRIBED` 공백을 DB-backed refresh로 즉시 닫고, malformed Realtime payload가 연결은 정상처럼 보이는 상태에서 조용히 폐기되는 결함을 비민감 diagnostic으로 관측한다. 기존 foreground polling의 pending coalescing과 private receive-only channel은 유지한다.

## 사전 확인

설치된 Next.js 16.2.10 문서의 `useRouter` reference를 확인했다. `router.refresh()`는 현재 route에 새 Server Component request를 만들고 결과 payload를 client에 merge하며 unaffected client/browser state를 보존한다. 따라서 Room provider의 DB snapshot convergence boundary로 기존 사용을 유지한다.

## RED 증거

### 모든 `SUBSCRIBED`의 convergence refresh

명령:

```bash
node --env-file-if-exists=.env --test tests/domain/room/room-realtime-lifecycle.test.ts
```

관찰:

- 첫 channel `SUBSCRIBED` 뒤 expected convergence request 1, actual 0
- assertion: `0 !== 1`
- 기존 `markConnected()`는 connection state와 retry timer만 갱신하고 DB snapshot refresh를 요청하지 않았다.

### malformed payload diagnostic

구독 refresh 구현 뒤 diagnostic 호출만 잠시 제거해 회귀 assertion을 독립 실행했다.

명령:

```bash
node --env-file-if-exists=.env --test tests/domain/room/room-realtime-lifecycle.test.ts
```

관찰:

- malformed payload 뒤 expected `[{ code: "payload" }]`, actual `[]`
- 결과: 9 pass / 1 fail
- payload는 event dispatch 없이 폐기됐지만 failure 원인이 관측되지 않았다.

## 구현

### subscription convergence signal

`src/app/r/[roomCode]/_live/room-realtime-port.ts`:

- `onSnapshotConvergenceRequested` optional handler를 추가했다.

`src/app/r/[roomCode]/_live/supabase-room-realtime.ts`:

- every current-generation `SUBSCRIBED`에서 connection state 성공 뒤 convergence callback을 호출한다.
- initial subscription과 failure/retry 뒤 recovered subscription에 동일하게 적용한다.
- stale generation status callback은 기존 guard로 무시한다.

`src/app/r/[roomCode]/_live/room-polling-controller.ts`:

- public `refreshRequested()`를 existing internal `requestRefresh()`에 연결한다.
- polling, visibility와 subscription convergence가 동일 `refreshPending` boundary를 공유한다.
- snapshot 수신 또는 bounded pending release 전 중복 refresh는 한 번으로 coalesce된다.

`src/app/r/[roomCode]/_live/room-live-provider.tsx`:

- Realtime convergence callback을 현재 polling controller의 `refreshRequested()`로 연결한다.
- 별도 `router.refresh()` path나 timer를 추가하지 않았다.

### non-sensitive payload diagnostic

- `RoomRealtimeDiagnostic.code`에 `payload`를 추가했다.
- Zod parse 실패 시 fixed `{ code: "payload" }`만 보고하고 message를 폐기한다.
- raw payload, room key, JWT, endpoint와 parse issue detail은 전달하지 않는다.
- malformed message 다음 정상 provisional/rejected message가 계속 dispatch되는 테스트를 유지한다.

## 변경 파일

- `src/app/r/[roomCode]/_live/room-realtime-port.ts`
- `src/app/r/[roomCode]/_live/supabase-room-realtime.ts`
- `src/app/r/[roomCode]/_live/room-polling-controller.ts`
- `src/app/r/[roomCode]/_live/room-live-provider.tsx`
- `tests/domain/room/room-realtime-lifecycle.test.ts`
- `tests/domain/room/room-polling-controller.test.ts`
- `mydocs/working/task_200_stage3.md`

## 검증 결과

```bash
node --env-file-if-exists=.env --test tests/domain/room/room-realtime-lifecycle.test.ts tests/domain/room/room-polling-controller.test.ts tests/ui/room-access-ui.test.ts
```

- 24 pass / 0 fail
- initial/recovered subscription refresh, malformed diagnostic, valid payload continuation, polling coalescing과 provider boundary를 포함한다.

```bash
pnpm exec biome check "src/app/r/[roomCode]/_live/room-realtime-port.ts" "src/app/r/[roomCode]/_live/supabase-room-realtime.ts" "src/app/r/[roomCode]/_live/room-polling-controller.ts" "src/app/r/[roomCode]/_live/room-live-provider.tsx" tests/domain/room/room-realtime-lifecycle.test.ts tests/domain/room/room-polling-controller.test.ts tests/ui/room-access-ui.test.ts
git diff --check
```

- Biome 7개 파일 통과.
- `git diff --check` 통과.

## 범위 판단

- DB schema, migration, RLS와 Supabase Dashboard 설정을 변경하지 않았다.
- foreground polling, visibility refresh, retry exhaustion과 private receive-only channel을 유지했다.
- diagnostic에 민감 정보나 raw payload를 추가하지 않았다.
- UI의 canonical save result 반영은 Stage 4 승인 뒤 변경한다.
- 기존 미추적 `.omo/`는 수정하거나 커밋하지 않는다.

## 다음 단계 영향

Stage 4는 Stage 1의 revision-safe reducer와 이 Stage의 provider recovery를 재사용해 detailed score, winner-only와 set editor caller가 Server Action의 returned canonical result와 delivery warning을 즉시 소비하도록 한다.

## 승인 요청

Stage 3 source·test·보고서 검증 결과를 승인하면 Stage 4의 경기 입력 read-your-own-write RED 테스트로 진행한다.
