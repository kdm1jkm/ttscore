# 단계 보고서 — Task #200 Stage 2

GitHub Issue: [#200](https://github.com/kdm1jkm/ttscore/issues/200)
수행계획서: [`task_200.md`](../plans/task_200.md)
구현계획서: [`task_200_impl.md`](../plans/task_200_impl.md)
Stage: 2 — bounded Broadcast와 구독 attempt

## 단계 목적

active Room HTTP Broadcast와 browser anonymous Auth/private channel 연결 단계가 응답하지 않을 때 DB 저장, Server Action 또는 Realtime 재시도가 무기한 대기하는 결함을 deterministic timer 기반 RED 테스트로 재현하고 bounded failure로 수정한다.

## RED 증거

### HTTP Broadcast request deadline

초기 direct import는 `server-only`가 의도대로 client test condition을 거부해 module load에서 실패했으며 행동 RED로 사용하지 않았다. Node module hook으로 `server-only` marker만 test environment에서 해석하고 active publisher 구현을 그대로 실행했다.

명령:

```bash
node --env-file-if-exists=.env --test tests/server/data/realtime/room-publisher.test.ts
```

관찰:

- 실패 테스트: `publisher aborts a Broadcast request at the configured deadline`
- assertion: fetch가 받은 `signal`이 없어 `undefined !== false`
- active publisher가 never-settling fetch를 종료할 방법이 없었다.

### 연결 attempt deadline

명령:

```bash
node --env-file-if-exists=.env --test tests/domain/room/room-realtime-lifecycle.test.ts
```

관찰:

- 실패 테스트: `pending session lookup enters retry after the attempt deadline`
- 실패 테스트: `silent channel subscription enters retry after the attempt deadline`
- 두 경우 모두 실제 state가 `["connecting"]`에 머물러 expected `["connecting", "retrying"]`와 달랐다.
- 결과: 8 pass / 2 fail

## 구현

### bounded HTTP publisher

`src/server/data/realtime/room-publisher.ts`:

- production 기본 request timeout `5_000ms`를 둔다.
- publish call마다 `AbortController`와 timeout을 생성한다.
- fetch에 `signal`을 전달한다.
- timeout abort는 `SupabaseRealtimeBroadcastError`의 비민감 `code: "timeout"`으로 변환한다.
- 정상 응답, HTTP 오류, timeout과 예외 모두에서 timer를 clear한다.
- test에는 timeout/timer/fetch/environment dependency만 선택 주입하며 production API는 유지한다.

application service의 기존 delivery 격리는 publisher rejection을 `failed`로 변환하므로 provisional timeout 뒤 DB CAS를 계속하고 authoritative timeout 뒤 저장 성공 결과와 `broadcast-delayed` warning을 반환한다.

### generation-scoped connection attempt watchdog

`src/app/r/[roomCode]/_live/room-sync-policy.ts`:

- `realtimeAttemptTimeoutMs: 10_000` 정책을 추가했다.

`src/app/r/[roomCode]/_live/supabase-room-realtime.ts`:

- connect generation마다 하나의 attempt watchdog을 시작한다.
- channel 생성 전 timeout은 `auth-session`, channel 생성 후 silent subscribe timeout은 `subscribe` diagnostic과 동일 retry lifecycle로 보낸다.
- 성공, 명시적 실패, retry, exhaustion과 dispose에서 watchdog을 clear한다.
- timeout 뒤 늦게 완료된 Promise/status callback은 기존 generation guard가 무시한다.
- 120초 retry budget과 10초 single-attempt deadline을 분리한다.

## 보안 경계

- Secret Key는 server-only publisher 안에서만 사용한다.
- timeout error와 diagnostic에 Authorization, JWT, room UUID, endpoint, payload와 response body를 포함하지 않는다.
- anonymous Auth, private receive-only channel과 RLS를 변경하지 않았다.

## 변경 파일

- `src/server/data/realtime/room-publisher.ts`
- `src/app/r/[roomCode]/_live/room-sync-policy.ts`
- `src/app/r/[roomCode]/_live/supabase-room-realtime.ts`
- `tests/server/data/realtime/room-publisher.test.ts`
- `tests/domain/room/room-realtime-lifecycle.test.ts`
- `mydocs/working/task_200_stage2.md`

## 검증 결과

```bash
node --env-file-if-exists=.env --test tests/server/data/realtime/room-publisher.test.ts
```

- 2 pass / 0 fail

```bash
node --env-file-if-exists=.env --test tests/domain/room/room-realtime-lifecycle.test.ts tests/domain/room/room-sync-policy.test.ts tests/domain/room/room-realtime-mutations.test.ts
```

- 22 pass / 0 fail

```bash
pnpm exec biome check src/server/data/realtime/room-publisher.ts tests/server/data/realtime/room-publisher.test.ts "src/app/r/[roomCode]/_live/supabase-room-realtime.ts" "src/app/r/[roomCode]/_live/room-sync-policy.ts" tests/domain/room/room-realtime-lifecycle.test.ts tests/domain/room/room-sync-policy.test.ts
git diff --check
```

- Biome formatting을 적용한 뒤 최종 재검증한다.
- `git diff --check` 통과.

## 범위 판단

- DB schema와 migration은 변경하지 않았다.
- Room event envelope, Stage 1 mutation settlement와 polling controller는 변경하지 않았다.
- `SUBSCRIBED` refresh와 malformed payload diagnostic은 Stage 3 승인 후 변경한다.
- 기존 미추적 `.omo/`는 수정하거나 커밋하지 않는다.

## 다음 단계 영향

Stage 3은 이 Stage의 bounded generation lifecycle을 유지하면서 모든 `SUBSCRIBED`를 existing polling coalescing boundary에 연결하고 malformed payload를 비민감 diagnostic으로 관측한다.

## 승인 요청

Stage 2 source·test·보고서 검증 결과를 승인하면 Stage 3의 구독 refresh와 payload diagnostic RED 테스트로 진행한다.
