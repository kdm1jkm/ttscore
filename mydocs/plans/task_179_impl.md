# 구현계획서 — 경기방 폴링·Realtime 재시도와 사용자 안내 개선

수행계획서: [`task_179.md`](task_179.md)
GitHub Issue: [#179](https://github.com/kdm1jkm/ttscore/issues/179)

## 단계 개요

| Stage | 제목 | 주요 산출 | 검증 |
|---|---|---|---|
| 1 | 동기화 정책과 상태 계약 구현 | `room-sync-policy.ts`, 정책 테스트 | polling·retry 계산, 상태·문구 매핑, revision 수렴 RED→GREEN |
| 2 | 제한된 Realtime 재구독 구현 | `supabase-room-realtime.ts`, lifecycle 테스트 | auth/channel 실패, backoff·jitter, 성공 reset, 한도·cleanup |
| 3 | DB polling과 사용자 안내 연결 | provider·store·model·room UI | Realtime 독립 polling, 최신 revision 반영, 사용자 문구·회귀 |
| 4 | 두 브라우저와 통합 검증 | Stage 4 보고서와 검증 기록 | 정상·중단·복구·polling 수렴, lint·test·build·서버 종료 |

## 문서 위치 확인

수행계획서의 문서 위치 판단과 실제 Stage 산출물 경로는 일치한다. 제품·사용자·기여자·외부 통합·API·아키텍처·로드맵 공식 문서는 생성·이동·수정하지 않는다.

| 파일 | 수행계획서상 선택 위치 | Stage 산출물 경로 | 일치 여부 | 비고 |
|---|---|---|---|---|
| `mydocs/plans/task_179_impl.md` | `mydocs/plans/` | `mydocs/plans/task_179_impl.md` | OK | 승인된 수행계획을 Stage 단위로 구체화한다. |
| `mydocs/working/task_179_stage1.md` | `mydocs/working/` | `mydocs/working/task_179_stage1.md` | OK | 정책·상태 계약과 검증 결과를 기록한다. |
| `mydocs/working/task_179_stage2.md` | `mydocs/working/` | `mydocs/working/task_179_stage2.md` | OK | 재구독 lifecycle 구현과 검증 결과를 기록한다. |
| `mydocs/working/task_179_stage3.md` | `mydocs/working/` | `mydocs/working/task_179_stage3.md` | OK | polling·수렴·사용자 안내 구현과 검증 결과를 기록한다. |
| `mydocs/working/task_179_stage4.md` | `mydocs/working/` | `mydocs/working/task_179_stage4.md` | OK | 두 브라우저와 통합 검증 결과를 기록한다. |
| `mydocs/report/task_179_report.md` | `mydocs/report/` | 최종 보고 단계의 `mydocs/report/task_179_report.md` | OK | 모든 Stage 승인 후 `task-final-report` 절차에서 작성한다. |
| 공식 제품 문서 | 해당 없음 | 해당 없음 | OK | 사용자 문구와 내부 복구 동작 변경만으로 별도 공개 문서가 필요하지 않다. |

## Stage 1 — 동기화 정책과 상태 계약 구현

### 산출물

신규:

- `src/app/r/[roomCode]/_live/room-sync-policy.ts`
- `tests/domain/room/room-sync-policy.test.ts`
- `mydocs/working/task_179_stage1.md`

수정:

- `src/app/r/[roomCode]/_live/room-realtime-port.ts`
- 필요 시 `tests/domain/room/room-live-model.test.ts`

### 변경 내용

- 소스 수정 전에 의존성을 준비하고 `node_modules/next/dist/docs/`의 현재 Next.js 16.2.10 App Router client refresh 문서를 읽는다. `router.refresh()`가 Promise 완료 신호를 제공하지 않는 점, Server Component payload 병합과 client/browser state 보존 경계를 Stage 보고서에 기록한다.
- `room-sync-policy.ts`에 DB polling과 Realtime retry 정책을 한 곳에서 확인할 수 있는 상수와 순수 계산 함수를 둔다.
  - polling 기본 간격 `10_000ms`
  - polling jitter ±20%
  - Realtime retry base `1_000ms`
  - 지수 배수 `2`
  - 개별 retry delay cap `30_000ms`
  - retry jitter ±20%
  - 총 retry window `120_000ms`
- random 입력은 `[0, 1]` 범위로 정규화하고 attempt는 0 이상의 정수로 정규화한다. delay 계산은 overflow 없이 cap을 적용하고, retry window 남은 시간보다 긴 timer를 예약하지 않도록 판정 함수를 분리한다.
- 사용자 표시 상태를 `connecting`, `connected`, `retrying`, `exhausted`처럼 명시적인 union으로 정의한다.
  - `connecting`, `connected`: 메시지 없음
  - `retrying`: `연결이 불안정해 업데이트가 늦을 수 있습니다.`
  - `exhausted`: 같은 지연 안내와 새로고침 유도
- `RoomRealtimeDiagnostic`은 auth/session/channel 원인을 구분하는 내부 비민감 계약으로 유지하고, 사용자 표시 상태·메시지와 타입 경계를 분리한다. raw channel status는 사용자 메시지 함수에 전달하지 않는다.
- polling snapshot 수렴 규칙을 테스트로 먼저 고정한다.
  - incoming revision이 현재보다 크면 authoritative snapshot으로 교체하고 해당 revision까지의 pending optimistic mutation을 정리한다.
  - 같은 revision 또는 과거 revision이면 현재 snapshot, pending mutation, match draft를 그대로 유지한다.
  - room realtime key가 다른 snapshot은 현재 provider key 경계에서 반영하지 않는다.
- 정책 테스트는 deterministic random과 clock 값을 사용해 최소·중간·최대 jitter, 지수 증가, cap, retry window 경계, 메시지 비노출 용어를 검증한다.
- Stage 1에서는 기존 adapter와 UI 동작을 바꾸지 않는다. 새 정책·타입과 수렴 기준을 이후 Stage가 소비할 수 있는 상태로 만든다.

### 검증

```bash
pnpm install --frozen-lockfile
rg --files node_modules/next/dist/docs | rg "router|refresh|linking-and-navigating"
node --env-file-if-exists=.env --test tests/domain/room/room-sync-policy.test.ts tests/domain/room/room-live-model.test.ts
pnpm exec biome check "src/app/r/[roomCode]/_live/room-sync-policy.ts" "src/app/r/[roomCode]/_live/room-realtime-port.ts" tests/domain/room/room-sync-policy.test.ts tests/domain/room/room-live-model.test.ts
git diff --check
```

### 커밋

```text
Task #179 Stage 1: 동기화 정책과 상태 계약 구현
```

## Stage 2 — 제한된 Realtime 재구독 구현

### 산출물

신규:

- `mydocs/working/task_179_stage2.md`

수정:

- `src/app/r/[roomCode]/_live/room-realtime-port.ts`
- `src/app/r/[roomCode]/_live/supabase-room-realtime.ts`
- `tests/domain/room/room-realtime-lifecycle.test.ts`
- 필요 시 `tests/domain/room/room-sync-policy.test.ts`

### 변경 내용

- `RoomRealtimePort.subscribe` handler에 사용자 표시용 connection state callback을 추가한다. 기존 internal diagnostic callback과 live event callback은 유지한다.
- `createSupabaseRoomRealtime`에 production 기본값을 보존하는 선택적 lifecycle dependency를 주입할 수 있게 한다.
  - `now`
  - `random`
  - `setTimeout`/`clearTimeout`
  - 필요한 경우 channel 제거 완료 관측
- 최초 구독은 `connecting` 상태로 시작하며 사용자 메시지는 표시하지 않는다. 기존 session 조회·anonymous sign-in·Realtime auth·private channel 생성 순서는 유지한다.
- `SUBSCRIBED` 수신 시 다음을 하나의 성공 전이로 처리한다.
  - connection state를 `connected`로 전환
  - attempt와 retry start time reset
  - 남은 retry timer 제거
  - 이후 정상 event callback 유지
- `auth-session`, `auth-anonymous`, `realtime-auth`, `CHANNEL_ERROR`, `TIMED_OUT`, `CLOSED`는 내부 diagnostic을 보존하면서 제한된 재구독 경로로 보낸다.
  - 현재 attempt의 owned channel을 한 번만 제거
  - connection state를 `retrying`으로 전환
  - `base * 2^attempt`에 cap과 jitter를 적용한 timer 하나만 예약
  - timer 실행 시 session/auth/channel을 새 attempt로 다시 준비
- 다음 delay가 총 `120_000ms` retry window를 넘거나 현재 시각이 window 끝에 도달하면 추가 채널 생성과 timer 예약을 중단하고 `exhausted` 상태를 한 번만 알린다.
- 연결 성공 뒤 다시 끊기면 새 retry window와 attempt 0부터 시작한다.
- subscribe callback이 같은 실패 status를 중복 전달하거나 auth Promise rejection과 dispose가 경합해도 중복 timer·channel을 만들지 않는다.
- unsubscribe, room 변경, React Strict Mode의 setup/cleanup 반복에서 active timer와 owned channel을 모두 정리하고, 늦게 끝난 auth Promise가 새 channel을 만들거나 상태 callback을 호출하지 않게 한다.
- 기존 private topic `room:{roomCode}`, `broadcast.self`, provisional·authoritative·rejected handler와 payload runtime parsing은 변경하지 않는다.
- lifecycle 테스트는 fake scheduler/clock으로 실제 2분을 기다리지 않고 다음을 검증한다.
  - 1초 base부터 지수 증가·30초 cap·jitter 적용
  - auth 단계별 실패 재시도
  - channel 실패 재시도와 이전 channel 제거
  - 성공 reset과 재단절 시 새 budget
  - 2분 한도 뒤 `exhausted`와 무한 재시도 방지
  - duplicate failure, pending auth dispose, repeated unsubscribe cleanup

### 검증

```bash
node --env-file-if-exists=.env --test tests/domain/room/room-sync-policy.test.ts tests/domain/room/room-realtime-lifecycle.test.ts
pnpm exec biome check "src/app/r/[roomCode]/_live/room-sync-policy.ts" "src/app/r/[roomCode]/_live/room-realtime-port.ts" "src/app/r/[roomCode]/_live/supabase-room-realtime.ts" tests/domain/room/room-sync-policy.test.ts tests/domain/room/room-realtime-lifecycle.test.ts
git diff --check
```

### 커밋

```text
Task #179 Stage 2: 제한된 Realtime 재구독 구현
```

## Stage 3 — DB polling과 사용자 안내 연결

### 산출물

신규:

- `mydocs/working/task_179_stage3.md`
- 필요 시 polling lifecycle을 분리한 `src/app/r/[roomCode]/_live/room-polling-controller.ts`
- 필요 시 대응하는 `tests/domain/room/room-polling-controller.test.ts`

수정:

- `src/app/r/[roomCode]/_live/room-live-provider.tsx`
- `src/app/r/[roomCode]/_live/room-live-model.ts`
- `src/app/r/[roomCode]/_live/room-live-store.ts`
- `src/app/r/[roomCode]/_room/room-client.tsx`
- `tests/domain/room/room-live-model.test.ts`
- `tests/ui/room-access-ui.test.ts`
- 필요 시 `tests/domain/room/room-sync-policy.test.ts`

### 변경 내용

- `RoomRealtimeProvider`가 App Router의 `router.refresh()`를 사용해 Realtime 상태와 독립된 DB polling을 시작한다.
- polling lifecycle은 다음 invariant를 지킨다.
  - foreground에서 10초 기본 간격과 ±20% jitter로 계속 예약
  - Realtime `connecting`, `connected`, `retrying`, `exhausted` 어느 상태에서도 동일하게 동작
  - hidden 전환 시 polling timer 제거
  - visible 복귀 시 즉시 coalesced refresh 1회 후 기본 주기 재개
  - 이미 refresh가 pending이면 추가 tick·visibility refresh를 합치고 timer storm 방지
  - unmount·room key 변경 시 polling timer, pending release timer, visibility listener 제거
- `router.refresh()`가 Promise를 반환하지 않으므로 pending 해제는 새 `initialSnapshot` 수신을 우선 신호로 사용한다. 서버 payload가 오지 않는 경우 영구 잠금되지 않도록 제한된 release fallback을 두고 fake timer 테스트로 cleanup을 검증한다.
- provider가 새 `initialSnapshot`을 받으면 store의 polling snapshot action으로 전달한다. reducer는 Stage 1에서 확정한 revision 단조 증가 규칙을 적용한다.
  - 더 큰 revision만 authoritative replacement
  - 같은·과거 revision은 no-op
  - 최신 DB snapshot 반영 시 settled/pending mutation과 match draft를 일관되게 재생성
- 기존 정상 Realtime event는 store에 즉시 적용하고 polling cadence를 끄거나 연결 상태에 종속시키지 않는다.
- store의 사용자 표시 필드를 internal diagnostic 대신 connection state로 전환한다. adapter의 internal diagnostic은 비민감 code/status callback과 lifecycle 테스트에 유지하되 사용자 UI 데이터로 저장하지 않는다.
- `RoomClient`는 connection state message 함수의 결과가 있을 때만 `Notice`를 표시한다.
  - 정상·초기 연결: Notice 없음
  - 재시도 중: 업데이트 지연 가능성 안내
  - retry 한도 초과: 같은 안내와 새로고침 유도
- 사용자-visible 문자열에 `Realtime`, `구독`, `인증`, `CHANNEL_ERROR`, `TIMED_OUT`, `CLOSED`가 없는지 자동 테스트로 확인한다.
- 기존 Room route가 하나의 provider subscription을 공유하고, setup/status/ranking/match 화면이 같은 store와 polling 경계를 사용하는 구조를 유지한다.
- 기존 provisional·authoritative·rejected projection, detailed score optimistic update/rollback, edit/view access, completed room Notice를 회귀 테스트한다.

### 검증

```bash
node --env-file-if-exists=.env --test tests/domain/room/room-sync-policy.test.ts tests/domain/room/room-realtime-lifecycle.test.ts tests/domain/room/room-live-model.test.ts tests/ui/room-access-ui.test.ts
pnpm exec biome check "src/app/r/[roomCode]/_live" "src/app/r/[roomCode]/_room/room-client.tsx" tests/domain/room/room-sync-policy.test.ts tests/domain/room/room-realtime-lifecycle.test.ts tests/domain/room/room-live-model.test.ts tests/ui/room-access-ui.test.ts
git diff --check
```

### 커밋

```text
Task #179 Stage 3: DB polling과 사용자 안내 연결
```

## Stage 4 — 두 브라우저와 통합 검증

### 산출물

신규:

- `mydocs/working/task_179_stage4.md`

수정 가능:

- Stage 4 검증에서 발견된 Issue #179 범위 내 최소 보정 파일
- 해당 회귀를 방어하는 targeted test 파일

### 변경 내용

- 자동 검증에서 다음 상태 전이와 후조건을 최종 확인한다.
  - 초기 연결 중 메시지 없음
  - `SUBSCRIBED` 후 메시지 없음
  - 실패 뒤 `retrying` 안내
  - fake clock의 2분 한도 뒤 `exhausted` 안내와 추가 attempt 없음
  - 성공 재연결 뒤 안내 제거와 attempt reset
  - Realtime 상태와 무관한 DB polling 지속
  - 같은·과거 revision no-op, 최신 revision 수렴
- 포트 `10179`에서 두 브라우저/두 세션 smoke를 수행한다.
  1. 브라우저 A와 B에서 같은 경기방을 열고 정상 Realtime 연결 중 연결 Notice가 없는지 확인한다.
  2. A가 상세 점수 또는 경기 결과를 저장할 때 B가 정상 Realtime 경로로 즉시 갱신되는지 확인한다.
  3. B의 WebSocket/Realtime transport만 차단하고 HTTP/RSC 요청은 유지한 상태에서 재시도 안내가 사용자 중심 문구로 표시되는지 확인한다.
  4. A가 다시 저장한 결과가 B에 polling 최대 jitter 범위의 다음 foreground tick 안에 반영되는지 확인한다.
  5. B의 Realtime transport를 복원한 뒤 자동 재구독 또는 새로고침으로 연결이 회복되고 안내가 사라지는지 확인한다.
  6. 복구 뒤 A의 다음 저장이 B에 다시 즉시 반영되는지 확인한다.
- 브라우저 smoke에서 raw token, Supabase secret, room 내부 UUID 원문을 보고서에 기록하지 않는다. room access code가 필요하면 검증 종료 후 보고서에는 마스킹하거나 합성 방임을 명시한다.
- 개발 확인이 필요하면 `pnpm dev -p 10179`를 사용하고 종료를 기록한다. 최종 production smoke는 `pnpm local:final -- 179`가 내부에서 `pnpm start -p 10179`를 사용하는 경로로 수행하며, 종료 시 Compose project·container·network·임시 환경값 정리를 확인한다.
- Stage 4에서 결함을 발견하면 Issue #179 범위의 최소 수정과 해당 회귀 테스트만 추가한다. 정책 값·문서 위치·Stage 범위 변경이 필요하면 먼저 구현계획서를 갱신하고 승인을 요청한다.
- 전체 검증 결과와 수동 smoke의 관찰 시간, polling 수렴 상한, Realtime 복구 여부, 서버·로컬 자원 종료 결과를 Stage 4 보고서에 기록한다.

### 검증

```bash
pnpm lint
pnpm test
pnpm build
pnpm dev -p 10179
# 두 브라우저 정상·중단·복구·polling 수렴 확인 후 dev 서버 종료
pnpm local:final -- 179
# production start 두 브라우저 smoke 후 종료와 local-final cleanup 확인
git diff --check
git status --short
```

### 커밋

```text
Task #179 Stage 4: 두 브라우저와 통합 검증 완료
```

## 검증

- 각 Stage 검증 명령은 해당 단계 보고서 작성 전에 실행한다.
- 자동 테스트는 실제 10초·2분을 기다리지 않고 deterministic random, fake clock, fake scheduler로 timer 정책을 검증한다.
- 수동 브라우저 검증은 실제 포트 `10179`에서 정상 Realtime 즉시성, 차단 중 polling 수렴, 복구 후 즉시성 회복을 확인한다.
- polling은 Realtime 상태와 독립적으로 실행되고, Realtime retry는 polling 성공 여부와 독립적으로 제한된 budget을 사용해야 한다.
- 실패한 검증, 실행 중인 Next.js 서버, 정리되지 않은 local-final Compose 자원이 있으면 Stage 완료로 처리하지 않는다.
- 계획 변경이 필요하면 구현계획서를 먼저 갱신하고 작업지시자 승인을 받는다.
- 문서 위치가 수행계획서 판단과 달라지면 구현 전에 수행계획서 또는 구현계획서를 갱신하고 작업지시자 승인을 받는다.
- Stage 4 승인 뒤에만 `task-final-report` 절차로 최종 보고서 작성·최종 검증·Open PR 게시를 진행한다.

## 커밋

- 단계 커밋은 단계 소스와 `mydocs/working/task_179_stage{N}.md`를 함께 묶는다.
- 커밋 메시지는 다음 형식으로 고정한다.
  - `Task #179 Stage 1: 동기화 정책과 상태 계약 구현`
  - `Task #179 Stage 2: 제한된 Realtime 재구독 구현`
  - `Task #179 Stage 3: DB polling과 사용자 안내 연결`
  - `Task #179 Stage 4: 두 브라우저와 통합 검증 완료`
- 각 단계 승인 전 다음 단계 파일을 수정하지 않는다.
- 최종 보고서 커밋과 PR 게시·merge 절차는 Stage 4 승인 후 `task-final-report` 스킬에서 별도로 처리한다.

## 단계 의존성

- Stage 1은 승인된 수행계획의 정책 값, 상태·문구, revision 수렴 계약을 코드와 테스트로 고정한다.
- Stage 2는 Stage 1 보고서 승인 후 정책 함수를 Supabase Realtime adapter lifecycle에 적용한다.
- Stage 3은 Stage 2 보고서 승인 후 connection state를 store/UI에 연결하고 독립 polling을 구현한다.
- Stage 4는 Stage 3 보고서 승인 후 전체 자동 검증과 두 브라우저 실제 동작을 확인한다.
- 각 Stage 완료 시 `task-stage-report` 스킬로 단계 보고서·검증·커밋을 완료하고 작업지시자 승인을 기다린다.

## 위험과 대응

- **Next.js 문서 부재**: 현재 worktree에 `node_modules`가 없다. Stage 1에서 lockfile을 바꾸지 않는 `pnpm install --frozen-lockfile`로 의존성을 준비하고 설치된 Next.js 16.2.10 문서를 읽은 뒤에만 provider 코드를 설계한다.
- **정책 함수와 lifecycle 불일치**: 순수 delay/window 함수는 맞아도 adapter가 attempt를 잘못 증가시킬 수 있다. Stage 2 fake scheduler 테스트에서 실제 예약 delay와 channel 생성 횟수를 함께 검증한다.
- **Supabase 자체 reconnect와 중복**: channel status callback이 반복되거나 늦게 도착할 수 있다. attempt generation, owned channel, retry timer를 하나의 lifecycle로 묶고 stale callback을 무시한다.
- **optimistic mutation 손실**: polling refresh의 같은 revision payload가 pending 상세 점수를 지울 수 있다. revision 비교를 reducer에 두고 store behavior test로 no-op을 검증한다.
- **refresh pending 영구화**: `router.refresh()`에 awaitable 완료가 없다. snapshot prop 수신을 주 해제 신호로 사용하고 제한된 fallback timer와 dispose cleanup으로 영구 잠금을 방지한다.
- **polling request storm**: 두 브라우저 이상의 timer가 정렬되거나 visibility 복귀와 tick이 겹칠 수 있다. ±20% jitter, 단일 timer, pending coalescing으로 제한한다.
- **사용자 문구 회귀**: 내부 diagnostic을 UI에 다시 연결하면 개발 용어가 노출될 수 있다. connection state message만 UI가 import하도록 하고 금지 용어 테스트를 둔다.
- **브라우저 차단 조건 오류**: 브라우저 전체 offline은 polling HTTP까지 막아 수용 기준을 검증하지 못한다. WebSocket/Realtime transport만 차단하고 HTTP/RSC가 계속 성공하는지 네트워크 관찰로 구분한다.
- **검증 자원 잔류**: dev/start 서버나 local Supabase가 남으면 다음 task와 포트 충돌이 생긴다. Stage 4 보고서에 포트 `10179` 응답과 종료, local-final cleanup 결과를 함께 기록한다.

## 승인 요청 사항

- 4개 Stage 분할과 각 단계 승인 게이트
- Stage 1에서 정책·상태·revision 계약을 먼저 구현하고, Stage 2 Realtime retry와 Stage 3 polling·UI를 분리하는 순서
- `room-sync-policy.ts`에 polling `10_000ms ±20%`, retry `1_000ms × 2^attempt`, `30_000ms` cap, `120_000ms` window를 고정하는 산출물 경계
- Realtime adapter에 clock·random·timer dependency를 선택 주입해 실제 대기 없이 lifecycle을 검증하는 방식
- polling에 기존 App Router refresh·server layout snapshot 경계를 재사용하고 더 큰 revision만 store에 반영하는 방식
- 내부 diagnostic과 사용자 connection state를 분리하고 UI에는 사용자 중심 두 문구만 연결하는 방식
- Stage 4에서 포트 `10179`의 두 브라우저 정상·차단·polling 수렴·복구 smoke와 전체 lint·test·build를 수행하는 검증 범위
- 각 Stage 소스와 `task_179_stage{N}.md`를 지정 커밋 메시지로 함께 커밋하는 계획
- Stage 4 승인 뒤에만 최종 보고서와 PR 게시 절차로 진행하는 승인 경계
