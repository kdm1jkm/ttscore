# 수행계획서 — 경기방 폴링·Realtime 재시도와 사용자 안내 개선

GitHub Issue: [#179](https://github.com/kdm1jkm/ttscore/issues/179)

## 목적

경기방의 저장 결과는 DB snapshot을 진실 원천으로 유지하고, Realtime은 정상 연결 시 변경을 즉시 전달하는 가속 경로로 유지한다. Realtime 연결 상태와 무관하게 주기적으로 DB snapshot을 다시 받아 누락된 이벤트가 있어도 화면이 저장된 최신 결과로 수렴하게 한다.

Realtime 연결이 끊기면 제한된 지수 백오프와 jitter로 재구독하고, 사용자에게는 구현 용어 대신 업데이트 지연 가능성과 필요한 조치만 짧게 알린다. 정상 연결 중에는 연결 관련 안내를 표시하지 않는다.

## 배경

Issue #179는 현재 경기방 Realtime 실패 안내가 `Realtime`, `구독`, `인증` 등 개발자 중심 용어를 직접 노출하고, 실패 뒤 자동 재구독과 DB 기반 수렴 경로가 없는 문제를 다룬다. 선행 Task #136은 private Realtime 인증·구독 실패를 비민감 diagnostic code로 구분하고 저장 성공과 Broadcast delivery 실패를 분리했지만, 현재 `src/app/r/[roomCode]/_live/supabase-room-realtime.ts`는 `CHANNEL_ERROR`, `TIMED_OUT`, `CLOSED`를 한 번 보고한 뒤 채널을 재생성하지 않는다.

경기방 서버 레이아웃은 `loadRoomSnapshot`으로 DB snapshot을 읽고 `RoomRealtimeProvider`에 전달한다. provider는 새 `initialSnapshot`을 store의 full snapshot replacement 경계로 반영하므로, Next.js App Router refresh를 폴링 트리거로 사용할 수 있다. 다만 현재 full replacement는 revision 비교 없이 pending mutation을 비우므로, 폴링 snapshot이 같은 revision이거나 오래된 경우 로컬 optimistic 상태를 지우지 않도록 수렴 규칙을 먼저 보강해야 한다.

Event·Competition의 Task #169에는 10초 foreground polling, capped backoff, ±20% jitter, visibility 복귀 refresh 선례가 있다. 이번 task는 그 코드를 경기방에 단순 복사하지 않고, 경기방의 direct Realtime event projection과 optimistic mutation 계약을 보존하면서 DB 폴링과 Realtime 재구독을 서로 독립된 생명주기로 설계한다.

## 범위

### 포함

- Realtime 상태와 독립적으로 동작하는 경기방 DB snapshot 폴링
- foreground 기본 10초 폴링, ±20% jitter, hidden 상태 pause, visible 복귀 즉시 1회 refresh, 중복 refresh 억제
- 폴링으로 받은 동일·과거 revision 무시와 최신 revision 반영을 통한 DB 수렴
- Realtime auth·channel 실패 후 base retry time 기반 지수 백오프, 최대 간격, jitter, 총 재시도 시간 제한을 적용한 재구독
- 초기 연결 중·정상 연결·재시도 중·재시도 한도 초과 상태 전이와 채널·timer cleanup
- 정상 연결 중 메시지 없음, 재시도 중 짧은 지연 안내, 한도 초과 후 같은 안내와 새로고침 유도
- 사용자 화면에서 `Realtime`, `구독`, `인증` 등 개발 구현 중심 연결 문구 제거
- 정책 계산, 상태 전이, lifecycle, snapshot 수렴, 사용자 문구의 자동 테스트
- 두 브라우저에서 정상 연결·중단·복구와 Realtime 미수신 중 폴링 수렴 검증

### 제외

- DB 진실 원천 구조, 점수 규칙, 저장 모델, 권한 모델 재설계
- Event·Competition Realtime·polling 정책 변경
- Supabase server publisher, Broadcast event schema, private channel 정책 변경
- 개발자용 비민감 diagnostic code와 내부 진단 정보 자체의 제거
- 운영 telemetry·관리자 관측 화면의 대규모 도입
- 운영 secret 원문 기록 또는 Supabase destructive operation

## 설계 방향

- 소스 변경 전 설치된 현재 Next.js 16.2.10 문서의 App Router `router.refresh()` 계약을 확인한다. 현재 worktree에는 `node_modules/next/dist/docs/`가 없으므로 구현 Stage에서 의존성 경로를 준비한 뒤 저장소에 설치된 문서를 기준으로 판단한다.
- DB polling은 `RoomRealtimeProvider` 또는 그 주변 전용 controller/hook에서 `router.refresh()`를 호출해 서버 레이아웃의 `loadRoomSnapshot` 경계를 재사용한다. 별도 공개 snapshot API를 우선 추가하지 않는다.
- 폴링은 Realtime 연결·재시도·실패 상태와 무관하게 foreground에서 계속 예약한다. 기본 간격은 `10_000ms`, tick jitter는 ±20%로 시작하며, hidden 상태에서는 timer를 중지하고 visible 복귀 시 즉시 한 번 refresh한 뒤 기본 주기를 다시 시작한다.
- 동시에 여러 refresh가 누적되지 않도록 in-flight/coalescing 경계를 둔다. provider가 새 `initialSnapshot`을 받으면 현재 revision보다 큰 DB snapshot만 authoritative replacement로 반영한다. 같은 revision 또는 과거 revision은 무시해 pending optimistic mutation과 최신 화면을 지킨다.
- Realtime 재구독은 연결이 끊긴 시점부터 별도 retry budget을 시작한다. 승인 반영 정책은 base `1_000ms`, 지수 배수 `2`, 개별 대기 최대 `30_000ms`, 각 대기 ±20% jitter, 총 retry window `120_000ms`다. 계산식과 한도는 순수 함수/상수로 분리해 deterministic random과 clock으로 테스트한다.
- auth session 준비, Realtime auth, channel subscribe 실패는 내부 diagnostic 원인을 유지하되 같은 재구독 lifecycle로 복구한다. 각 실패 attempt의 기존 channel을 제거한 뒤 하나의 timer만 예약하고, unmount·room 변경·성공 재연결 시 channel과 timer를 정리한다.
- `SUBSCRIBED`는 연결 성공으로 판정해 attempt와 retry budget을 reset하고 사용자 안내를 지운다. `CHANNEL_ERROR`, `TIMED_OUT`, `CLOSED` 또는 auth 단계 실패는 재시도 중 상태로 전환한다. 총 retry window를 넘으면 추가 Realtime 재시도를 멈추고 한도 초과 상태로 전환하지만 DB polling은 계속한다.
- 사용자 표시 상태는 구현 diagnostic과 분리한다. 초기 연결 중과 연결 성공 상태는 메시지를 표시하지 않는다. 재시도 중에는 `연결이 불안정해 업데이트가 늦을 수 있습니다.`처럼 짧게 표시하고, 한도 초과 후에는 같은 의미에 `새로고침해 주세요.`를 덧붙인다. 최종 문구에는 `Realtime`, `구독`, `인증`과 raw status를 노출하지 않는다.
- 정상 Realtime event의 즉시 projection 경로와 provisional·authoritative·rejected 처리, edit/view access 보존은 유지한다. 폴링은 이벤트 누락 복구와 최종 DB 수렴만 담당한다.
- 수동 서버 검증은 Issue 번호 `179`에서 계산한 포트 `10000 + 179 = 10179`를 사용한다. `pnpm dev -p 10179`와 `pnpm start -p 10179` 모두 같은 포트를 사용하고, 검증 후 서버와 관련 로컬 자원을 종료한다.

## 문서 위치 판단

이번 task는 사용자 기능 코드와 Hyper-Waterfall 작업 산출물을 변경한다. 사용자에게 보이는 연결 안내 문구는 경기방 UI 코드의 제품 동작이며, 별도 제품·사용자·기여자·외부 통합·API·아키텍처·로드맵 문서를 생성하거나 이동하지 않는다. 설계 결정과 검증 결과는 `mydocs/plans/`, `mydocs/working/`, `mydocs/report/`의 작업 산출물에 기록한다.

| 파일 | 분류 | 대상 독자 | 선택 위치 | 대안 위치 | 선택 이유 |
|---|---|---|---|---|---|
| `mydocs/plans/task_179.md` | 작업 산출물 | 내부 작업자 | `mydocs/plans/` | 해당 없음 | Hyper-Waterfall 수행계획서 위치 규칙과 일치한다. |
| `mydocs/plans/task_179_impl.md` | 작업 산출물 | 내부 작업자 | `mydocs/plans/` | 해당 없음 | 승인 후 단계별 구현·검증 계획을 고정하는 위치다. |
| `mydocs/working/task_179_stage{N}.md` | 작업 산출물 | 내부 작업자 | `mydocs/working/` | 해당 없음 | 단계별 변경과 검증 결과를 기록하는 위치다. |
| `mydocs/report/task_179_report.md` | 작업 산출물 | 내부 작업자 | `mydocs/report/` | 해당 없음 | 최종 수용 기준, 브라우저 검증, 잔여 위험을 기록하는 위치다. |
| 공식 제품 문서 | 공식 문서 | 사용자·기여자 | 해당 없음 | `docs/` 또는 `README.md` | 사용자 안내와 내부 복구 동작 변경이며 별도 사용법·공개 계약 문서가 필요하지 않다. |

## 예상 변경 파일

신규 가능:

- `src/app/r/[roomCode]/_live/room-sync-policy.ts`
- `tests/domain/room/room-sync-policy.test.ts`
- `mydocs/plans/task_179.md`
- `mydocs/plans/task_179_impl.md`
- `mydocs/working/task_179_stage{N}.md`
- `mydocs/report/task_179_report.md`

수정 가능:

- `src/app/r/[roomCode]/_live/room-realtime-port.ts`
- `src/app/r/[roomCode]/_live/supabase-room-realtime.ts`
- `src/app/r/[roomCode]/_live/room-live-provider.tsx`
- `src/app/r/[roomCode]/_live/room-live-model.ts`
- `src/app/r/[roomCode]/_live/room-live-store.ts`
- `src/app/r/[roomCode]/_room/room-client.tsx`
- `tests/domain/room/room-realtime-lifecycle.test.ts`
- `tests/domain/room/room-live-model.test.ts`
- `tests/ui/room-access-ui.test.ts`
- 필요 시 두 브라우저 검증을 방어하는 기존 또는 신규 경기방 targeted test 파일

이번 task 산출물:

- `mydocs/plans/task_179.md`
- `mydocs/plans/task_179_impl.md`
- `mydocs/working/task_179_stage{N}.md`
- `mydocs/report/task_179_report.md`

## 잠정 단계

- **Stage 1 — 동기화 정책과 상태 전이 계약 확정**
  - 현재 Next.js 16 refresh 문서, 경기방 snapshot replacement, optimistic mutation, Realtime lifecycle 경계를 확인한다.
  - polling·retry 상수, delay 계산, retry window, 사용자 표시 상태와 내부 diagnostic 분리 계약을 순수 정책과 RED 테스트로 고정한다.
  - 검증 관점: DB 수렴과 Realtime 복구가 독립된 lifecycle이며 같은·과거 revision이 최신 상태를 덮지 않는 기준이 명확하다.
- **Stage 2 — Realtime 제한 재구독 구현**
  - auth와 channel 실패를 하나의 제한된 재구독 lifecycle로 묶고, 지수 백오프·jitter·최대 간격·총 재시도 시간을 적용한다.
  - 성공 reset, 실패 상태 전환, 중복 channel/timer 방지, unmount·room 변경 cleanup을 구현한다.
  - 검증 관점: base retry time부터 대기가 증가하고 2분 한도 뒤 재시도가 멈추며, 성공 후 새 실패는 초기 attempt부터 다시 시작한다.
- **Stage 3 — DB polling 수렴과 사용자 안내 구현**
  - Realtime 상태와 독립된 10초 foreground polling, jitter, visibility pause/resume, refresh coalescing을 provider 경계에 구현한다.
  - 새 DB revision만 반영하도록 snapshot reducer/store 계약을 보강하고 사용자 중심 안내 문구를 연결한다.
  - 검증 관점: Realtime 미수신에서도 DB 변경이 반영되고, 정상 연결에는 메시지가 없으며 재시도·한도 초과 문구에 개발 용어가 없다.
- **Stage 4 — 회귀·두 브라우저·통합 검증**
  - 정상 연결, Realtime 중단, 자동 복구, 최대 재시도 초과, Realtime 차단 중 polling 수렴을 자동 테스트와 두 브라우저 smoke로 검증한다.
  - 포트 `10179`의 dev와 production start 경로, 전체 lint·test·build, 서버·로컬 자원 종료를 확인한다.
  - 검증 관점: Issue #179 수용 기준과 기존 provisional·authoritative·rejected 즉시 반영 계약이 함께 통과한다.

## 검증 계획

### 단계별 검증

- Stage 1
  - 설치된 Next.js 16.2.10 App Router refresh 문서 확인 기록
  - polling interval·jitter, retry base·지수 증가·cap·총 window의 deterministic 정책 테스트
  - 연결 상태와 사용자 메시지 매핑 테스트
  - `git diff --check`
- Stage 2
  - `node --env-file-if-exists=.env --test tests/domain/room/room-realtime-lifecycle.test.ts tests/domain/room/room-sync-policy.test.ts`
  - auth 실패·channel 실패·성공 reset·최대 시간 초과·중복 timer/channel·dispose cleanup 테스트
  - `git diff --check`
- Stage 3
  - `node --env-file-if-exists=.env --test tests/domain/room/room-live-model.test.ts tests/domain/room/room-sync-policy.test.ts tests/ui/room-access-ui.test.ts`
  - Realtime 상태와 무관한 polling 예약, visibility 복귀, refresh coalescing, revision 수렴 테스트
  - 정상·재시도·한도 초과 메시지와 개발 용어 비노출 테스트
  - `git diff --check`
- Stage 4
  - 포트 `10179`에서 두 브라우저 정상 Realtime 즉시 반영 확인
  - Realtime transport 차단 상태에서 한 브라우저 저장 결과가 다른 브라우저에 polling으로 수렴하는지 확인
  - Realtime 중단·복구 후 안내가 사라지고 즉시 반영 경로가 복원되는지 확인
  - `pnpm lint`
  - `pnpm test`
  - `pnpm build`
  - `pnpm dev -p 10179` 또는 `pnpm start -p 10179`의 HTTP 응답과 종료 결과 기록
  - `git diff --check`
  - `git status --short`

### 통합 검증

- Realtime 정상 연결 중에는 연결 관련 사용자 메시지가 없다.
- Realtime 재시도 중에는 업데이트 지연 가능성만 짧게 안내하고 개발 구현 용어와 raw status를 노출하지 않는다.
- 총 재시도 시간 2분 초과 뒤에는 추가 Realtime 재시도를 멈추고 같은 지연 안내와 새로고침 유도를 표시한다.
- Realtime 연결·재시도·한도 초과 상태와 무관하게 foreground DB polling이 계속되고 최신 저장 revision으로 수렴한다.
- 재구독 대기가 base `1_000ms` 기준 지수 백오프, 개별 최대 `30_000ms`, ±20% jitter를 따르며 성공 시 reset된다.
- polling snapshot은 동일·과거 revision으로 상태를 후퇴시키거나 pending optimistic mutation을 지우지 않는다.
- 기존 private channel, provisional·authoritative·rejected event, edit/view access, 저장 모델 계약이 유지된다.
- 포트 `10179` 검증 뒤 Next.js 서버와 관련 로컬 자원이 남아 있지 않다.
- PR 준비 전 `git status --short`가 비어 있고 `git diff --check`가 경고 없이 통과한다.

## 리스크

- **polling 부하**: 모든 foreground 경기방이 10초마다 서버 snapshot을 요청하면 DB·RSC 부하가 증가한다. jitter, hidden pause, refresh coalescing으로 동시 요청을 분산하고 두 브라우저 검증에서 중복 요청 여부를 확인한다.
- **optimistic 상태 손실**: 같은 revision snapshot을 full replacement하면 저장 중 점수 draft가 사라질 수 있다. 현재 revision보다 큰 DB snapshot만 반영하는 reducer 테스트로 방어한다.
- **refresh 완료 판정**: `router.refresh()`는 Promise 기반 완료 신호가 아니므로 in-flight release를 호출 반환만으로 성공 처리하면 중복 또는 영구 잠금 위험이 있다. 새 `initialSnapshot` 수신과 제한된 release fallback을 분리하고 timer 동작을 테스트한다.
- **재구독 중복**: Supabase channel 자체 상태 전이와 custom retry timer가 겹치면 중복 channel이 생길 수 있다. attempt별 owned channel cleanup과 단일 timer invariant를 lifecycle 테스트로 고정한다.
- **auth 장애 반복**: anonymous session 또는 Realtime auth 실패도 계속 재시도하면 불필요한 요청이 늘 수 있다. 모든 실패를 동일한 2분 retry budget과 최대 간격으로 제한한다.
- **브라우저 timer throttling**: background tab에서는 10초 stale 상한을 보장할 수 없다. hidden 상태에서는 폴링을 멈추고 visible 복귀 즉시 DB refresh를 수행하는 사용자-visible 계약으로 둔다.
- **Realtime 복구와 DB 수렴 경쟁**: Realtime authoritative event와 polling snapshot이 비슷한 시점에 도착할 수 있다. revision 단조 증가와 기존 event deduplication을 유지해 오래된 입력이 최신 상태를 덮지 않게 한다.
- **수동 최대 시간 검증 비용**: 2분 한도 전체를 브라우저에서 반복 검증하면 느리고 불안정할 수 있다. 한도와 상태 전이는 fake clock 자동 테스트를 주 근거로 하고, 브라우저에서는 재시도·복구·polling 수렴을 중심으로 확인한다.

## 승인 요청 사항

- 경기방 DB polling을 Realtime 상태와 독립된 foreground 기본 `10_000ms`, ±20% jitter, hidden pause, visible 복귀 즉시 refresh 정책으로 구현하는 방향
- polling은 기존 서버 레이아웃의 `loadRoomSnapshot`과 App Router refresh 경계를 재사용하고 별도 공개 snapshot API를 우선 추가하지 않는 방향
- polling snapshot은 현재보다 큰 revision만 반영해 동일·과거 snapshot과 optimistic 상태 손실을 방지하는 방향
- Realtime 재구독을 base `1_000ms`, 지수 배수 `2`, 개별 최대 `30_000ms`, ±20% jitter, 총 `120_000ms`로 제한하는 방향
- 초기 연결·정상 연결에는 메시지를 표시하지 않고, 재시도 중에는 지연 가능성, 한도 초과 후에는 지연 가능성과 새로고침 유도만 표시하는 방향
- 사용자 문구에서 `Realtime`, `구독`, `인증`, raw channel status를 제거하되 내부 비민감 diagnostic은 유지하는 방향
- Event·Competition, DB·점수·권한 모델, Supabase publisher·event schema·private policy, 운영 telemetry를 제외하는 범위
- 공식 제품 문서 변경 없이 Hyper-Waterfall 산출물에만 계획·검증 결과를 기록하는 문서 위치 판단
- 에이전트용 Next.js 검증 포트를 `10179`로 사용하는 계획

승인되면 `task_179_impl.md`에서 단계별 산출물, 검증 명령, 커밋 메시지를 구체화한다.
