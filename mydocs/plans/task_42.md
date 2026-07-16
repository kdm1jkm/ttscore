# 수행계획서 — Task #42

GitHub Issue: [#42](https://github.com/kdm1jkm/ttscore/issues/42)

## 목적

여러 사용자가 같은 경기방을 열어 둔 상태에서 공유 데이터 변경을 Supabase 기반으로 일관되게 전달한다. 세부점수는 정상 연결 상태에서 별도 새로고침 없이 즉시 화면에 반영하고, 참가자·경기 설정·대진·경기 완료 등 나머지 공유 데이터는 Realtime 알림 뒤 최신 스냅샷을 재검증해 허용 가능한 지연 안에 일치시킨다.

정상 연결 상태의 잠정 수용 목표는 세부점수 1초 이내, 그 외 공유 데이터 3초 이내로 둔다. 네트워크 복구 뒤에는 구독 재성립 시점부터 5초 이내에 최신 스냅샷과 일치시키며, Stage 1에서 측정 방법과 환경을 명시해 구현계획서에 확정한다.

## 배경

현재 코드는 Supabase private Broadcast, 익명 인증, 서버의 변경 후 발행, 클라이언트의 방 단위 구독, `revision` 기반 중복·과거 이벤트 거부, 재연결 시 `router.refresh()`의 기초 경로를 이미 갖고 있다. 이 구조는 Task #32에서 계층 경계와 로컬 Supabase 통합 검증 대상으로 정리되었지만, Task #42의 수용 기준인 다중 브라우저 세션의 실제 화면 동기화, 모든 공유 변경의 발행 누락 여부, 구독 수명주기, 연결 복구, 서로 다른 종류 이벤트의 순서 역전까지는 독립된 기능 단위로 검증되지 않았다.

특히 세부점수 이벤트가 전체 스냅샷을 갱신하지 않은 채 전역 `revision`을 전진시키는 현재 모델은, 일반 문서 변경 이벤트와 점수 이벤트가 순서가 바뀌어 도착할 때 일반 변경의 재검증을 놓치지 않는지 확인이 필요하다. 이 task는 기존 경로를 재사용하되 요구사항별 지연과 일관성 기준을 먼저 고정하고, 확인된 공백만 보완한다. JSONB 저장 구조 변경은 별도 이슈 #41의 범위로 유지한다.

## 범위

### 포함

- 참가자, 경기방 설정, 대진, 경기 진행·완료, 세부점수 등 공유 데이터의 변경 진입점과 동기화 방식·지연 등급 분류
- 세부점수 커밋 결과를 Supabase Realtime 이벤트로 전달하고 현황 화면과 경기 입력 화면에 즉시 반영하는 경로의 보완
- 세부점수 외 변경을 Realtime 알림과 최신 서버 스냅샷 재검증으로 반영하는 경로의 보완
- 구독 시작, 익명 세션 준비, 해제, 화면 이탈, 재구독과 네트워크 복구 처리
- 커밋된 `revision`을 기준으로 동시 변경, 중복 이벤트, 과거 이벤트와 서로 다른 이벤트 종류의 순서 역전 처리
- private 채널의 수신 전용 권한, 서비스 역할 비밀값 경계와 이벤트 payload 노출 범위 검토
- 단위·통합 테스트와 두 개 이상 브라우저 세션의 수동 시나리오 검증

### 제외

- Supabase 이외의 실시간 서비스 또는 별도 메시지 브로커 도입
- 실시간 채팅, 알림과 사용자 온라인 상태 기능
- JSONB 키 제거, 저장 구조 단순화와 데이터 마이그레이션(#41)
- 오프라인 우선 저장, 로컬 변경 큐와 충돌 병합 UI
- 경기 규칙, 화면 디자인과 공개 사용자 흐름 변경
- 필요성이 확인되지 않은 새 상태 관리·이벤트 버스·테스트 프레임워크 도입

## 설계 방향

- 기존의 `Server Action -> 애플리케이션 서비스/CAS 저장 -> 커밋된 revision 발행` 순서를 유지하고, 저장 성공 전 이벤트를 발행하지 않는다.
- 세부점수는 현재의 작은 Broadcast payload를 빠른 경로로 사용해 해당 경기 draft를 직접 갱신한다. 그 외 공유 변경은 문서 변경 알림을 무효화 신호로 사용하고 서버 스냅샷을 다시 읽어 최종 일관성을 확보한다.
- 점수 빠른 경로의 revision과 전체 스냅샷의 최신성 판단을 구분하거나, revision 공백·이벤트 종류 순서 역전 시 재검증을 강제해 점수 이벤트 때문에 일반 변경이 누락되지 않게 한다. 정확한 상태 모델은 Stage 1의 이벤트 순서표와 재현 테스트로 확정한다.
- 같은 방의 중복·과거 이벤트는 멱등적으로 무시하되, revision 공백과 연결 복구는 최신 스냅샷 조회로 수렴시킨다. 낙관적 동시성 충돌은 기존 CAS를 유지하고 실패한 입력 화면은 최신 상태를 다시 읽는다.
- 브라우저 어댑터는 private 방 채널과 익명 세션을 최소 범위로 사용한다. 클라이언트에는 publish 권한이나 `SUPABASE_SECRET_KEY`를 노출하지 않고, 인증된 익명 사용자는 허용된 방 Broadcast를 수신만 하게 한다.
- 비동기 인증·구독 도중 unmount된 경우 채널을 남기지 않고, 재구독 시 동일 핸들러가 중복 등록되지 않도록 수명주기를 명시적인 상태와 테스트 가능한 경계로 관리한다.
- 구현 단계에서는 설치된 Next.js 16.2.10의 `node_modules/next/dist/docs/` 관련 문서와 현재 Supabase Realtime 공식 문서를 확인한다. 기존 계층 경계와 테스트 방식을 우선 사용하고 새 의존성은 추가하지 않는다.

## 문서 위치 판단

이번 task는 기존 공식 아키텍처 문서의 Supabase Realtime 책임과 검증 방법을 보강한다. 기여자·유지보수자가 구현과 함께 따라야 하는 기준은 이미 선택된 공식 문서 루트의 `docs/architecture.md`에 두고, 동기화 대상 분류·이벤트 순서표·대안 비교와 측정 근거는 내부 기술 조사인 `mydocs/tech/task_42_realtime.md`에 분리한다. 사용자용 새 문서 루트는 만들지 않는다.

| 파일 | 분류 | 대상 독자 | 선택 위치 | 대안 위치 | 선택 이유 |
|---|---|---|---|---|---|
| `docs/architecture.md` | 공식 아키텍처 문서 | 기여자와 유지보수자 | `docs/architecture.md` | `README.md` | 기존 계층·Supabase 경계의 공식 진실 원천에 Realtime 일관성·수명주기 기준을 함께 유지하기 위해 선택 |
| `mydocs/tech/task_42_realtime.md` | 기술 조사 | 내부 작업자와 에이전트 | `mydocs/tech/` | `docs/architecture.md` | 공유 데이터 분류, 공식 문서 조사, 이벤트 순서와 측정 결과를 공식 규칙과 분리하기 위해 선택 |
| `mydocs/orders/20260716.md`, `mydocs/plans/task_42.md` | 작업 산출물 | 작업지시자와 내부 작업자 | `mydocs/orders/`, `mydocs/plans/` | 해당 없음 | Hyper-Waterfall의 당일 상태와 이슈 기반 계획서 표준 위치 |

## 예상 변경 파일

신규:

- `mydocs/tech/task_42_realtime.md`
- 구독 수명주기 또는 이벤트 순서 회귀를 검증하는 `tests/*realtime*.test.ts` 1개 내외

수정:

- `src/domain/room-events.ts`
- `src/server/room-mutation-publisher.ts`, `src/server/data/realtime.ts`
- `src/app/actions/room-action-mutators.ts`
- `src/app/r/[roomCode]/room-realtime-port.ts`, `src/app/r/[roomCode]/supabase-room-realtime.ts`
- `src/app/r/[roomCode]/room-live-model.ts`, `room-live-store.ts`, `room-live-state.ts`
- `src/app/r/[roomCode]/m/[matchIndex]/use-match-score-sync.ts`와 직접 연결된 동기화 모델·어댑터
- `supabase/schema.sql`, `scripts/verify-local-supabase.mjs` 중 권한·통합 검증 보완이 필요한 파일
- `tests/room-live-model.test.ts`, `tests/room-mutation-publisher.test.ts`, `tests/realtime-publish.test.ts`, `tests/supabase-schema.test.ts` 중 변경 계약과 연결된 테스트
- `docs/architecture.md`

Stage 1에서 현재 변경 진입점과 재현 결과를 확인한 뒤 실제 수정 파일을 위 후보의 최소 부분집합으로 확정한다.

이번 task 산출물:

- `mydocs/orders/20260716.md`
- `mydocs/plans/task_42.md`
- `mydocs/plans/task_42_impl.md`
- `mydocs/working/task_42_stage{N}.md`
- `mydocs/report/task_42_report.md`

## 잠정 단계

- **Stage 1 — 동기화 요구사항과 현행 공백 확정**
  - 모든 공유 변경 진입점을 세부점수 빠른 경로와 스냅샷 재검증 경로로 분류하고 지연 목표·측정 환경을 확정한다.
  - 현재 Supabase·Next.js 공식 기준, 이벤트 순서표, 구독 수명주기와 재현된 공백을 `mydocs/tech/task_42_realtime.md`에 기록한다.
- **Stage 2 — revision 일관성과 세부점수 빠른 경로 보완**
  - 저장 후 발행 계약과 세부점수 직접 반영을 보완한다.
  - 동시 변경, 중복·과거 이벤트, revision 공백과 이벤트 종류 순서 역전을 단위 테스트로 고정한다.
- **Stage 3 — 일반 변경·구독 수명주기·복구 보완**
  - 세부점수 외 변경의 재검증, 인증 후 구독, 해제, 중복 방지와 재연결 수렴을 보완한다.
  - private 채널의 수신 전용 RLS 정책, 비밀값 경계와 실제 Supabase 송수신을 검증한다.
- **Stage 4 — 다중 세션 수용 검증과 공식 문서 반영**
  - 두 개 이상 브라우저 세션에서 지연 목표, 동시 입력, 연결 끊김·복구, 화면 이탈 시나리오를 검증한다.
  - 최종 동기화 계약과 유지보수 검증 방법을 `docs/architecture.md`에 반영하고 전체 회귀를 수행한다.

## 검증 계획

### 단계별 검증

- Stage 1
  - `rg`로 모든 경기방 변경 Server Action, 발행 지점, 구독 소비자와 revision 비교 지점 추적
  - 설치된 Next.js 로컬 문서와 Supabase Realtime 공식 문서에서 Server Action 재검증, private Broadcast, 인증·RLS, 채널 상태와 제거 계약 확인
  - 정상·중복·역전·누락·재연결 이벤트 순서표와 지연 측정 방법 기록
- Stage 2
  - `node --env-file-if-exists=.env --test tests/room-live-model.test.ts tests/room-mutation-publisher.test.ts tests/match-score-sync-model.test.ts`
  - 추가한 revision·순서 역전 회귀 테스트 실행
  - `pnpm lint`
- Stage 3
  - 구독 준비 중 unmount, 반복 subscribe/unsubscribe, 재연결과 인증 실패를 다루는 관련 테스트 실행
  - `node --env-file-if-exists=.env --test tests/realtime-publish.test.ts tests/supabase-schema.test.ts tests/csp.test.ts`
  - `pnpm env:local`, `pnpm supabase:up`, `pnpm supabase:verify`, `pnpm supabase:down`
- Stage 4
  - 두 개 이상 브라우저 세션에서 세부점수 1초 이내, 그 외 공유 변경 3초 이내 반영 여부 측정
  - 동시 점수 입력, 중복·순서 역전 조건, 네트워크 단절·복구, 새로고침과 화면 이탈 후 구독 정리 확인
  - `pnpm verify`

### 통합 검증

- 한 세션의 세부점수 변경이 다른 세션의 현황·입력 화면에 별도 새로고침 없이 잠정 목표 1초 이내 반영된다.
- 세부점수 외 모든 공유 변경이 누락 없이 최신 스냅샷으로 재검증되고 잠정 목표 3초 이내 반영된다.
- 화면 재접속과 네트워크 복구 뒤 구독 재성립 시점부터 잠정 목표 5초 이내 최신 상태와 일치한다.
- 저장 실패 전 이벤트가 발행되지 않고, 동시 변경은 CAS revision을 기준으로 처리된 뒤 모든 화면이 최신 커밋 상태로 수렴한다.
- 중복·과거 이벤트는 중복 적용되지 않으며, revision 공백이나 이벤트 종류 순서 역전 때문에 일반 공유 변경이 누락되지 않는다.
- 구독 해제 누락, 중복 핸들러와 인증 준비 중 생성된 고아 채널이 없다.
- 인증된 익명 클라이언트는 private 방 Broadcast를 수신만 하고 발행할 수 없으며, 서버 비밀값이 클라이언트에 노출되지 않는다.
- `pnpm verify`와 `git diff --check`가 통과하고, 로컬 Supabase와 개발 서버는 검증 후 종료한다.
- `git status --short`가 PR 준비 전 빈 출력이다.

## 리스크

- **기존 구현과 이슈 범위 중복**: 기반 경로가 이미 있어 불필요한 재작성으로 번질 수 있다. Stage 1에서 수용 기준 대비 공백을 재현하고 확인된 부분만 수정한다.
- **전역 revision의 부분 상태 문제**: 점수 이벤트가 전체 스냅샷보다 먼저 revision을 전진시키면 일반 변경을 놓칠 수 있다. 빠른 경로와 스냅샷 최신성 기준을 분리하거나 공백 시 재검증하는 모델을 테스트로 고정한다.
- **구독 경쟁과 누수**: 인증 Promise와 화면 unmount가 경쟁하면 구독 또는 핸들러가 남을 수 있다. 취소 상태, 채널 소유권과 cleanup 완료를 명시하고 반복 수명주기 테스트를 추가한다.
- **권한 과다 허용**: room topic 정책이 발행까지 허용되거나 payload가 불필요한 데이터를 포함할 수 있다. authenticated 수신 전용·service-role 발행 경계를 검증하고 비밀값·멤버 인증 정보는 이벤트에 포함하지 않는다.
- **측정 환경 편차**: 로컬 Compose와 운영 Supabase의 지연이 다를 수 있다. 환경·시작 시점·완료 조건을 기록하고 자동 계약 검증과 다중 세션 수동 측정을 함께 사용한다.
- **#41과 충돌**: JSONB 구조 변경을 함께 수행하면 이벤트 계약과 마이그레이션 범위가 섞인다. 이 task는 현재 문서 구조를 유지하고 #41 변경은 별도 브랜치와 승인 절차로 남긴다.

## 승인 요청 사항

- 기존 Supabase private Broadcast와 revision 기반 경로를 재사용하고 수용 기준 대비 확인된 공백만 보완하는 방향
- 세부점수는 직접 반영, 그 외 공유 데이터는 Realtime 무효화 신호 뒤 서버 스냅샷 재검증으로 수렴시키는 두 등급 동기화 전략
- 잠정 지연 목표를 세부점수 1초, 그 외 공유 데이터 3초, 재구독 후 복구 5초로 두고 Stage 1에서 측정 기준을 확정하는 범위
- `docs/architecture.md`에 공식 동기화 계약을 보강하고 조사·측정 근거는 `mydocs/tech/task_42_realtime.md`에 분리하는 문서 위치 판단
- 익명 인증 private 채널을 수신 전용으로 유지하고 서비스 역할 비밀값·불필요한 payload를 브라우저에 노출하지 않는 보안 경계
- 잠정 4개 Stage와 JSONB 구조 단순화(#41), 오프라인 우선, UI 개편, 새 서비스·의존성 도입을 제외하는 범위

승인되면 `task_42_impl.md`에서 단계별 산출물, 검증 명령과 커밋 메시지를 구체화한다.
