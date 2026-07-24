# 수행계획서 — Event·Competition Realtime stale fallback polling 추가

GitHub Issue: [#169](https://github.com/kdm1jkm/ttscore/issues/169)

## 목적

Event/Competition 화면에서 Realtime Broadcast 수신, subscription, auth/policy, 브라우저 연결 중 일부가 실패해도 remote 화면의 stale 시간이 기본 polling 간격을 넘지 않도록 snapshot polling fallback을 추가한다. 정상 Realtime 수신 경로는 유지하고, polling은 누락된 이벤트를 보완하는 fallback 경계로만 동작하게 한다.

이번 task는 Event/Competition snapshot refresh 경계를 대상으로 하며, Room Realtime 구조와 DSL schema는 변경하지 않는다.

## 배경

Issue #169는 Task #163의 Event/Competition private Realtime subscription과 snapshot refresh 구현 이후 남은 stale fallback 위험을 후속 범위로 분리한다. 이 작업 시작 시점의 `origin/main`에는 Issue 본문이 참조한 `mydocs/report/task_163_report.md` 파일이 없고, `src/app/event-console.tsx`, `src/app/competition-console.tsx`, `tests/event-competition-realtime.test.ts`는 Event/Competition client가 Room Realtime과 다른 별도 경계임을 검사하지만 아직 `realtime.subscribe` 경계가 없는 상태도 함께 확인된다. 따라서 Stage 1에서 현재 checkout의 Event/Competition refresh 경계를 다시 확정하고, #163 산출물이 별도 브랜치/PR에서 병합되어야 하는 의존 관계가 있으면 구현 착수 전에 보고한다.

현재 Event/Competition page는 `dynamic = "force-dynamic"` 서버 페이지에서 snapshot model을 로드하고 client console로 전달한다. Server Action 저장 성공 경로는 `revalidatePath`와 revision 반환으로 같은 탭의 UI revision을 갱신하며, stale revision conflict는 `StaleRevisionRecovery` UI로 수동 refresh/retry 경계를 제공한다. 이번 fallback은 이 기존 Server Action revision recovery와 분리해 remote snapshot stale만 제한해야 한다.

## 범위

### 포함

- Event/Competition client refresh provider 또는 주변 client 경계에 snapshot polling fallback 설계·구현
- 기본 polling interval, visibility/background 동작, in-flight coalescing, error 시 capped exponential backoff 증가, jitter, recent Realtime 수신 직후 중복 refresh 억제 정책 결정
- publish/subscribe/auth diagnostic과 polling refresh diagnostic을 분리하는 source/test 경계 보강
- Event/Competition targeted tests 추가 또는 보강
- Event/Competition two-browser smoke에서 Broadcast 미수신 또는 구독 실패 조건의 polling 갱신 확인
- Task #163 잔여 위험 문구와 연결되는 검증 기록

### 제외

- Room Realtime 재설계
- Supabase destructive operation
- production secret 원문 기록
- DSL schema 변경
- 운영 관측/telemetry 대규모 도입
- Event/Competition 기능의 대규모 UI 개편

## 설계 방향

- refresh 실행은 Next.js App Router의 client refresh 경계를 사용한다. 소스 변경 전 `node_modules/next/dist/docs/`에서 현재 Next.js 16의 client navigation/refresh 관련 문서를 확인한다.
- polling fallback은 Event/Competition 공용 client provider 또는 hook으로 분리해 두 화면이 같은 정책을 공유하게 한다. 단, Room의 `RoomRealtimeProvider`와 store/projection 계약은 건드리지 않는다.
- 기본 interval은 과도한 부하를 피하되 stale 상한을 짧게 유지하는 값으로 고정 상수화하고 테스트에서 확인한다. 승인 반영 정책은 foreground 기본 `10_000ms`, refresh error 시 `10_000ms → 20_000ms → 40_000ms → 80_000ms → 160_000ms → 240_000ms`처럼 capped exponential backoff로 증가, 성공 시 기본 interval로 reset, 각 tick에는 ±20% jitter를 적용해 다중 클라이언트 동시 refresh를 분산하는 방향으로 둔다. hidden/background에서는 polling 중지 또는 완화 후 visibility 복귀 시 즉시 1회 coalesced refresh를 수행한다.
- `router.refresh()` 또는 동등 refresh는 한 번에 하나만 진행되도록 in-flight coalescing을 둔다. 마지막 수신 성공 시각은 Realtime 이벤트 수신 성공, polling refresh 성공, visibility 복귀 즉시 refresh 성공처럼 어떤 경로든 동일하게 갱신하고 timer를 기본 interval부터 다시 시작한다.
- error backoff는 polling refresh 실패에만 적용한다. Realtime auth/subscribe/publish diagnostic은 실패 원인으로 기록하되 곧바로 polling interval을 공격적으로 줄이거나 늘리는 신호로 섞지 않는다.
- Realtime 성공 수신 경로는 fallback polling을 대체하지 않는다. 성공 이벤트는 기존 no-refresh/refresh trigger 경로를 유지하고, polling은 마지막 수신 성공 이후 기본 interval 경과 또는 Realtime diagnostic 발생 이후의 stale 제한 수단으로 둔다.
- diagnostic은 최소한 source/test에서 구분 가능하게 둔다. 예: `auth`, `subscribe`, `publish/direct broadcast`, `polling-refresh`, `polling-skipped-in-flight`, `polling-visibility-paused`를 같은 문자열 경계로 섞지 않는다.
- Browser smoke는 Issue 번호 포트 `10000 + 169 = 10169`를 사용한다. `pnpm dev -p 10169`와 `pnpm start -p 10169`를 사용할 때 같은 계산 포트를 기록하고, 검증 후 서버를 종료한다.

## 문서 위치 판단

이번 task는 사용자 기능 코드와 Hyper-Waterfall 작업 산출물을 변경한다. 제품/사용자/기여자/외부 통합/API/아키텍처/로드맵 공식 문서를 새로 만들거나 이동하지 않는다. polling fallback의 설계 결정과 검증 결과는 `mydocs/plans/`, `mydocs/working/`, `mydocs/report/`의 작업 산출물에 기록한다.

| 파일 | 분류 | 대상 독자 | 선택 위치 | 대안 위치 | 선택 이유 |
|---|---|---|---|---|---|
| `mydocs/plans/task_169.md` | 작업 산출물 | 내부 작업자 | `mydocs/plans/` | 해당 없음 | Hyper-Waterfall 수행계획서 위치 규칙과 일치한다. |
| `mydocs/plans/task_169_impl.md` | 작업 산출물 | 내부 작업자 | `mydocs/plans/` | 해당 없음 | 승인 후 단계별 구현·검증 계획을 고정하는 위치다. |
| `mydocs/working/task_169_stage{N}.md` | 작업 산출물 | 내부 작업자 | `mydocs/working/` | 해당 없음 | 단계별 변경·검증 결과 기록 위치다. |
| `mydocs/report/task_169_report.md` | 작업 산출물 | 내부 작업자 | `mydocs/report/` | 해당 없음 | 최종 수용 기준, smoke, 잔여 위험을 남기는 위치다. |
| 공식 제품 문서 | 공식 문서 | 사용자·기여자 | 해당 없음 | `docs/` 또는 `README.md` | 이번 변경은 내부 refresh fallback 동작이며 별도 사용자 문서 생성이 필요하지 않다. |

## 예상 변경 파일

신규:

- `mydocs/plans/task_169.md`
- `mydocs/plans/task_169_impl.md`
- `mydocs/working/task_169_stage{N}.md`
- `mydocs/report/task_169_report.md`
- 필요 시 Event/Competition refresh provider 또는 hook test 파일

수정 가능:

- `src/app/e/[eventCode]/page.tsx`
- `src/app/c/[competitionCode]/page.tsx`
- `src/app/event-console.tsx`
- `src/app/competition-console.tsx`
- 필요 시 Event/Competition client refresh provider/hook 파일
- 필요 시 Event/Competition Realtime port 또는 Supabase client adapter 파일
- `tests/event-competition-realtime.test.ts`
- `tests/event-competition-ui.test.ts`
- 필요 시 browser smoke를 방어하는 기존 또는 신규 targeted test 파일

## 잠정 단계

- **Stage 1 — 기존 Realtime refresh 경계 확정**
  - #163 산출물 유무, Event/Competition client refresh boundary, Next.js refresh 문서를 확인한다.
  - 현재 checkout에 #163 구현이 없으면 의존성/범위 보정 필요 여부를 단계 보고서 전에 보고한다.
  - 검증 관점: polling fallback을 붙일 정확한 client 경계와 Realtime 성공 경로가 확인된다.
- **Stage 2 — polling fallback 정책 구현**
  - Event/Competition 공용 polling fallback 경계를 구현한다.
  - interval, visibility/background, in-flight coalescing, error 시 capped exponential backoff 증가, jitter, 마지막 수신 성공 시 timer reset, recent Realtime 수신 직후 중복 억제 정책을 코드 상수와 상태 전이로 고정한다.
  - 검증 관점: Realtime 이벤트가 없어도 기본 10초 interval 내 snapshot refresh가 예약되고, refresh error 뒤 backoff가 증가하며, Realtime 또는 polling 수신 성공 뒤 timer와 backoff가 reset되고, 중복 refresh storm이 발생하지 않는다.
- **Stage 3 — diagnostic·targeted tests 보강**
  - publish/subscribe/auth 실패 경계와 polling refresh 동작을 서로 다른 테스트로 방어한다.
  - Event/Competition targeted tests로 `10_000ms` interval 상수, visibility 정책, in-flight coalescing, error backoff 증가/reset, jitter 범위, 어떤 경로든 마지막 수신 성공 시 timer reset, Realtime 수신 성공 시 중복 refresh 억제를 확인한다.
  - 검증 관점: 실패 원인이 Realtime delivery와 polling fallback 사이에서 분리된다.
- **Stage 4 — two-browser smoke와 통합 검증**
  - 포트 `10169`에서 Event/Competition 두 브라우저 smoke를 수행한다.
  - Broadcast 미수신 또는 구독 실패 조건에서 remote snapshot이 polling 간격 내 갱신되는지 확인한다.
  - 검증 관점: Issue #169 수용 기준, `pnpm test`, `pnpm build`, `git diff --check`, `git status --short`를 충족한다.

## 검증 계획

### 단계별 검증

- Stage 1
  - Next.js 16 client refresh 관련 문서 확인 기록
  - Event/Competition refresh boundary source 확인
  - `git diff --check`
- Stage 2
  - Event/Competition polling fallback targeted tests
  - 필요 시 fake timer 기반 hook/provider behavior test
  - error backoff 증가/reset과 jitter 범위 테스트
  - `git diff --check`
- Stage 3
  - `pnpm test -- tests/event-competition-realtime.test.ts`
  - 변경 범위에 맞춘 Event/Competition UI 또는 provider targeted test
  - `git diff --check`
- Stage 4
  - Event/Competition two-browser smoke at port `10169`
  - `pnpm test`
  - `pnpm build`
  - `git diff --check`
  - `git status --short`

### 통합 검증

- Realtime 이벤트가 없어도 Event/Competition remote snapshot이 기본 10초 polling 간격 내 갱신된다.
- Realtime 이벤트 수신 시 기존 refresh 경로가 유지되고 마지막 수신 성공 기준으로 timer가 reset되며 polling과 중복 refresh storm이 발생하지 않는다.
- polling interval `10_000ms`, error backoff 증가/reset, jitter 범위, 실패 diagnostic이 source/test/browser smoke에서 확인된다.
- Room Realtime, Supabase destructive operation, production secret 원문 기록, DSL schema는 변경하지 않는다.
- PR 준비 전 `git status --short`가 비어 있고 `git diff --check`가 통과한다.

## 리스크

- **#163 산출물 부재**: 현재 checkout에는 `mydocs/report/task_163_report.md`와 Event/Competition client `realtime.subscribe` 구현이 보이지 않는다. #169가 #163 구현 위에 쌓이는 작업이라면 구현 착수 전 병합 기준 확인이 필요하다.
- **polling 부하**: interval이 짧거나 hidden tab에서 계속 동작하면 Event/Competition page load가 늘 수 있다. foreground 중심 interval과 visibility pause/coalescing으로 제한한다.
- **refresh storm**: Realtime 이벤트와 interval tick이 동시에 발생하면 중복 `router.refresh()`가 누적될 수 있다. in-flight flag와 최근 refresh timestamp로 방어한다.
- **브라우저 timer throttling**: hidden/background tab에서는 timer가 지연될 수 있다. hidden 상태에서는 stale 제한을 보장하지 않고, visibility 복귀 시 즉시 coalesced refresh하는 정책으로 명확히 한다.
- **error backoff 과소/과대 적용**: refresh 실패 시 즉시 기본 interval로 재시도하면 장애 중 부하가 커지고, 너무 길게 늘리면 stale 시간이 길어진다. capped exponential backoff와 성공 reset을 테스트로 고정한다.
- **source-text test 한계**: 기존 Event/Competition realtime test 일부는 source matching이다. 가능한 동작 단위 provider/hook test로 보강하고, source matching은 경계 회귀 확인에만 둔다.
- **Next.js 버전 차이**: App Router refresh 동작이 버전별로 다를 수 있으므로 구현 전 저장소의 Next.js 문서를 확인한다.

## 승인 요청 사항

- Event/Competition 화면에 공용 polling fallback provider 또는 hook을 두는 방향
- 기본 foreground interval을 `10_000ms`로 시작하고 hidden/background에서는 pause 또는 완화 후 visibility 복귀 시 즉시 1회 refresh하는 방향
- polling refresh error에는 capped exponential backoff 증가를 적용하고, 성공 시 기본 interval로 reset하며, 각 tick에 ±20% jitter를 적용하는 방향
- Realtime, polling, visibility 복귀 refresh 등 어떤 방법이든 마지막 수신 성공 시 timer를 reset하고 기본 interval부터 다시 계산하는 방향
- diagnostic을 Realtime delivery 실패와 polling refresh 동작으로 분리해 source/test/browser smoke에서 확인하는 방향
- Room Realtime, Supabase destructive operation, production secret 원문 기록, DSL schema 변경을 제외하는 방향
- 공식 제품 문서 변경 없이 Hyper-Waterfall 산출물에만 계획·검증 결과를 기록하는 문서 위치 판단
- 에이전트용 Next.js 검증 포트를 `10169`로 사용하는 계획

수행계획 승인 후 `task_169_impl.md`에서 단계별 파일, 검증 명령, 커밋 메시지를 구체화한다.
