# 수행계획서 — Task #42

GitHub Issue: [#42](https://github.com/kdm1jkm/ttscore/issues/42)

## 목적

여러 사용자가 같은 경기방을 열어 둔 상태에서 모든 공유 데이터 변경을 Supabase Realtime으로 즉시 증분 배포한다. 세부점수뿐 아니라 참가자·경기 설정·대진·경기 진행과 완료 등도 변경된 내용만 이벤트로 전달하고, 정상 연결 상태의 클라이언트가 DB 재조회 없이 해당 변경을 바로 적용하게 한다.

DB를 유일한 Source of Truth(SOT)로 유지한다. Realtime 이벤트는 커밋된 DB 상태에서 파생되는 전달 수단이며 독립 상태가 아니다. 초기 진입, revision 누락, 구독 재연결과 이벤트 복구 불가능 상황에서만 DB의 최신 스냅샷을 읽어 다시 수렴한다.

세부점수에는 1초 단위의 허용 지연을 두지 않는다. 정상 연결 경로에서 인위적인 debounce·batch·polling·추가 fetch 없이 DB 커밋 직후 이벤트를 발행하고 수신 콜백의 다음 렌더 사이클에 반영한다. 통제된 로컬 다중 세션 검증의 잠정 성능 목표는 DB 커밋 완료부터 다른 화면 DOM 반영까지 p95 250ms 이하, 최대 500ms 이하로 두며 Stage 1에서 측정 지점과 도구를 확정한다.

## 배경

현재 코드는 Supabase private Broadcast, 익명 인증, 서버의 저장 후 발행, 클라이언트의 방 단위 구독과 `revision` 기반 중복·과거 이벤트 거부를 이미 갖고 있다. 다만 세부점수만 변경 payload를 직접 적용하고 나머지는 `room:document-changed` 알림 뒤 `router.refresh()`로 전체 스냅샷을 다시 읽는다. 이는 모든 변경을 증분 Realtime으로 배포한다는 이번 요구와 맞지 않는다.

현재 서버 발행기는 변경마다 채널을 새로 구독한 후 Broadcast하며, 일반 변경 결과에는 클라이언트가 적용할 커밋 후 delta가 없다. 클라이언트의 전역 `revision`도 세부점수 부분 상태와 전체 스냅샷 최신성을 함께 표현하므로, 서로 다른 변경 이벤트가 역전되거나 누락될 때 상태가 불완전해질 수 있다.

이 task는 기존 Realtime 기반을 재사용하되 모든 공유 mutation을 타입이 있는 증분 이벤트 계약으로 확장한다. 정상 경로는 이벤트만으로 갱신하고 DB 스냅샷 조회는 SOT 복구 경로로 제한한다. JSONB 저장 구조 변경은 별도 이슈 #41의 범위로 유지한다.

## 범위

### 포함

- 참가자 추가·삭제·이동·섞기·실력 변경, 경기방 설정, 대진 생성, 경기 draft·세부점수·결과, 경기방 완료 등 모든 공유 mutation 목록화
- 각 mutation의 커밋 후 변경분을 표현하는 타입이 있는 방 단위 증분 이벤트 계약
- DB 커밋과 단조 증가 `revision` 확정 뒤 이벤트를 즉시 발행하는 서버 경로
- 세부점수와 나머지 모든 공유 변경을 정상 연결 상태에서 추가 DB 조회 없이 클라이언트 상태에 증분 적용
- 구독 시작, 익명 세션 준비, 해제, 화면 이탈, 재구독과 네트워크 복구 처리
- 동시 변경, 중복·과거 이벤트, 순서 역전과 revision 누락 처리
- revision 공백·재연결 시 DB 최신 스냅샷으로 복구하고 이후 증분 스트림을 이어 가는 수렴 경로
- private 채널의 수신 전용 권한, 서비스 역할 비밀값 경계, 이벤트 payload 최소화와 런타임 검증
- 단위·통합 테스트, Realtime 지연 계측과 두 개 이상 브라우저 세션의 수동 시나리오 검증

### 제외

- Supabase 이외의 실시간 서비스 또는 별도 메시지 브로커 도입
- 실시간 채팅, 알림과 사용자 온라인 상태 기능
- JSONB 키 제거, 저장 구조 단순화와 데이터 마이그레이션(#41)
- 오프라인 우선 저장, 로컬 변경 큐와 사용자 선택형 충돌 병합 UI
- 이벤트를 DB와 별개의 영속 SOT로 운영하는 구조
- 경기 규칙, 화면 디자인과 공개 사용자 흐름 변경
- 필요성이 확인되지 않은 새 상태 관리·이벤트 버스·테스트 프레임워크 도입

## 설계 방향

- 권위 있는 순서는 `Server Action -> 애플리케이션 서비스/CAS 저장 -> 커밋된 revision과 delta 확정 -> Realtime 발행`으로 둔다. 저장 실패 전 이벤트와 요청 입력만 반영한 추정 이벤트는 발행하지 않는다.
- 모든 공유 변경은 `roomCode`, 커밋된 `revision`, 이벤트 종류와 해당 변경분을 가진 단일 방 이벤트 envelope로 통일한다. 세부점수·참가자·설정·대진·경기 상태별 payload는 필요한 필드만 담고 멤버 인증 정보나 전체 room 문서를 포함하지 않는다.
- 문자열 경로 기반 범용 JSON Patch보다 현재 도메인 mutation에 대응하는 판별 가능한 typed event를 우선한다. 정확한 이벤트 종류와 payload는 Stage 1의 mutation-event 매트릭스에서 확정한다.
- 이벤트 payload는 요청 입력이 아니라 저장 후 애플리케이션 결과 또는 DB가 확정한 값에서 만든다. application publisher와 DB-origin Broadcast 중 어떤 발행 방식이 커밋 후 전달 보장·지연·운영 환경에 적합한지는 현재 Supabase 공식 문서와 기준 측정으로 Stage 1에서 결정한다.
- 정상 연결 클라이언트는 연속된 다음 revision 이벤트를 즉시 reducer에 적용한다. `router.refresh()`나 전체 snapshot fetch는 일반 변경의 정상 처리 경로에 사용하지 않는다.
- 같은 방에서 `revision <= currentRevision`인 이벤트는 멱등적으로 무시한다. `revision > currentRevision + 1`이면 중간 이벤트가 누락된 것으로 간주하고 DB SOT에서 최신 snapshot을 즉시 복구한 뒤 스트림을 이어 간다. 순서 역전의 짧은 버퍼링 여부는 지연을 만들지 않는 범위에서 Stage 1에 확정한다.
- 쓰기 충돌은 기존 DB CAS가 판정한다. 실패한 로컬 입력은 성공한 것으로 Broadcast하지 않고 DB 최신 상태로 복구하며, 성공한 동시 변경은 revision 순서대로 모든 세션에 수렴시킨다.
- 비동기 인증·구독 도중 unmount된 경우 채널을 남기지 않고 재구독 시 동일 핸들러가 중복 등록되지 않게 한다. 재연결 직후에는 DB snapshot으로 누락을 복구한 다음 새 이벤트를 적용한다.
- 브라우저는 private 방 채널을 수신만 한다. publish 권한과 `SUPABASE_SECRET_KEY`는 서버 경계에 유지하고, 수신 payload는 런타임 schema 검증을 통과한 경우에만 적용한다.
- 구현 단계에서는 설치된 Next.js 16.2.10의 `node_modules/next/dist/docs/` 관련 문서와 현재 Supabase Realtime 공식 문서를 확인한다. 기존 계층 경계와 Zod·Node test 방식을 우선 사용하고 새 의존성은 추가하지 않는다.

## 문서 위치 판단

이번 task는 기존 공식 아키텍처 문서의 Supabase Realtime 책임과 검증 방법을 보강한다. 기여자·유지보수자가 구현과 함께 따라야 하는 DB SOT·증분 이벤트·복구 규칙은 이미 선택된 공식 문서 루트의 `docs/architecture.md`에 두고, mutation-event 매트릭스·발행 방식 비교·이벤트 순서표와 지연 측정 근거는 내부 기술 조사인 `mydocs/tech/task_42_realtime.md`에 분리한다. 사용자용 새 문서 루트는 만들지 않는다.

| 파일 | 분류 | 대상 독자 | 선택 위치 | 대안 위치 | 선택 이유 |
|---|---|---|---|---|---|
| `docs/architecture.md` | 공식 아키텍처 문서 | 기여자와 유지보수자 | `docs/architecture.md` | `README.md` | 기존 계층·Supabase 경계의 공식 진실 원천에 DB SOT와 증분 Realtime 계약을 함께 유지하기 위해 선택 |
| `mydocs/tech/task_42_realtime.md` | 기술 조사 | 내부 작업자와 에이전트 | `mydocs/tech/` | `docs/architecture.md` | mutation-event 매트릭스, 발행 방식 비교, 순서·복구와 성능 측정 근거를 공식 규칙과 분리하기 위해 선택 |
| `mydocs/orders/20260716.md`, `mydocs/plans/task_42.md` | 작업 산출물 | 작업지시자와 내부 작업자 | `mydocs/orders/`, `mydocs/plans/` | 해당 없음 | Hyper-Waterfall의 당일 상태와 이슈 기반 계획서 표준 위치 |

## 예상 변경 파일

신규:

- `mydocs/tech/task_42_realtime.md`
- 방 증분 이벤트 적용 모델과 구독 수명주기를 검증하는 `tests/*realtime*.test.ts` 1~2개
- 필요 시 Realtime 지연 계측용 검증 스크립트 1개

수정:

- `src/domain/room-events.ts`, `src/domain/room-document.ts` 중 증분 이벤트 계약과 런타임 검증에 필요한 파일
- `src/server/room-application-service.ts`, `src/server/room-mutation-publisher.ts`, `src/server/data/realtime.ts`
- `src/app/actions/room-action-mutators.ts`, `src/app/actions/rooms.ts`
- `src/app/r/[roomCode]/room-realtime-port.ts`, `src/app/r/[roomCode]/supabase-room-realtime.ts`
- `src/app/r/[roomCode]/room-live-model.ts`, `room-live-store.ts`, `room-live-state.ts`
- `src/app/r/[roomCode]/m/[matchIndex]/use-match-score-sync.ts`와 직접 연결된 동기화 모델·어댑터
- `supabase/schema.sql`, `scripts/verify-local-supabase.mjs` 중 선택한 발행 방식·권한·통합 검증에 필요한 파일
- `tests/room-application-service.test.ts`, `tests/room-live-model.test.ts`, `tests/room-mutation-publisher.test.ts`, `tests/realtime-publish.test.ts`, `tests/supabase-schema.test.ts` 중 변경 계약과 연결된 테스트
- `docs/architecture.md`

Stage 1에서 모든 mutation과 현재 Supabase 발행 방식의 기준 성능을 확인한 뒤 실제 수정 파일을 위 후보의 최소 부분집합으로 확정한다.

이번 task 산출물:

- `mydocs/orders/20260716.md`
- `mydocs/plans/task_42.md`
- `mydocs/plans/task_42_impl.md`
- `mydocs/working/task_42_stage{N}.md`
- `mydocs/report/task_42_report.md`

## 잠정 단계

- **Stage 1 — 전체 증분 이벤트 계약과 발행 방식 확정**
  - 모든 공유 mutation을 조사해 커밋 후 delta, 이벤트 종류와 클라이언트 적용 규칙을 mutation-event 매트릭스로 고정한다.
  - Supabase 공식 문서와 현재 경로의 지연·전달 특성을 검토하고 application publisher 또는 DB-origin 발행 방식을 결정한다.
  - DB SOT, revision 순서, 누락 복구와 성능 측정 기준을 `mydocs/tech/task_42_realtime.md`에 기록한다.
- **Stage 2 — 커밋 후 전체 증분 이벤트 발행**
  - 애플리케이션·저장 결과에서 권위 있는 delta를 만들고 모든 공유 mutation이 커밋 후 이벤트를 빠짐없이 발행하게 한다.
  - 이벤트 envelope·payload 검증, 발행 권한, 저장 실패·CAS 충돌과 발행 순서를 단위·Supabase 통합 테스트로 고정한다.
- **Stage 3 — 클라이언트 전체 증분 적용과 복구**
  - 세부점수와 나머지 모든 이벤트를 정상 경로에서 추가 fetch 없이 적용하는 reducer와 화면 연결을 구현한다.
  - 중복·과거·역전·누락 이벤트, 인증 중 unmount, 반복 구독·해제와 재연결 후 DB 복구를 검증한다.
- **Stage 4 — 다중 세션 성능·수용 검증과 공식 문서 반영**
  - 두 개 이상 브라우저 세션에서 모든 mutation의 증분 반영, 세부점수 지연, 동시 입력, 연결 끊김·복구와 화면 이탈을 검증한다.
  - 최종 DB SOT·증분 Realtime·복구 계약과 유지보수 검증 방법을 `docs/architecture.md`에 반영하고 전체 회귀를 수행한다.

## 검증 계획

### 단계별 검증

- Stage 1
  - `rg`로 모든 경기방 변경 Server Action, 애플리케이션 mutation, 발행 지점, 구독 소비자와 revision 비교 지점 추적
  - 설치된 Next.js 로컬 문서와 Supabase Realtime 공식 문서에서 커밋 후 Broadcast, private 채널 인증·RLS, 채널 상태·제거와 전달 실패 복구 계약 확인
  - 현재 세부점수 경로의 커밋 완료→수신 DOM 반영 지연 기준값 측정
  - 정상·동시·중복·역전·누락·재연결 이벤트 순서표와 mutation-event 매트릭스 기록
- Stage 2
  - `node --env-file-if-exists=.env --test tests/room-application-service.test.ts tests/room-mutation-publisher.test.ts tests/realtime-publish.test.ts`
  - 모든 공유 mutation의 커밋 후 delta와 연속 revision 발행을 검증하는 추가 테스트 실행
  - `pnpm lint`
- Stage 3
  - `node --env-file-if-exists=.env --test tests/room-live-model.test.ts tests/match-score-sync-model.test.ts`
  - 모든 이벤트 종류의 증분 reducer, runtime payload 거부, revision 누락 복구와 구독 수명주기 테스트 실행
  - `node --env-file-if-exists=.env --test tests/supabase-schema.test.ts tests/csp.test.ts`
  - `pnpm env:local`, `pnpm supabase:up`, `pnpm supabase:verify`, `pnpm supabase:down`
- Stage 4
  - 두 개 이상 브라우저 세션에서 모든 공유 mutation이 전체 refresh 없이 증분 반영되는지 확인
  - 세부점수의 DB 커밋 완료→다른 화면 DOM 반영 지연을 반복 측정해 p50·p95·최댓값 기록
  - 동시 입력, 이벤트 중복·역전·누락, 네트워크 단절·복구, 새로고침과 화면 이탈 후 구독 정리 확인
  - `pnpm verify`

### 통합 검증

- DB가 경기방 상태의 유일한 SOT이고 Realtime 이벤트는 커밋된 DB revision과 delta에서만 생성된다.
- 모든 공유 mutation이 정상 연결 상태에서 전체 스냅샷 재조회 없이 변경분만 Realtime으로 다른 세션에 반영된다.
- 세부점수 정상 경로에는 debounce·batch·polling·`router.refresh()`가 없고 수신 이벤트가 다음 렌더 사이클에 적용된다.
- 통제된 로컬 다중 세션에서 세부점수의 DB 커밋 완료→다른 화면 DOM 반영 지연이 잠정 목표 p95 250ms 이하, 최대 500ms 이하이다.
- 저장 실패와 CAS 충돌은 이벤트를 발행하지 않으며, 성공한 동시 변경은 연속 revision 순서로 모든 화면에 수렴한다.
- 중복·과거 이벤트는 중복 적용되지 않고, revision 공백·재연결은 즉시 DB SOT를 읽어 누락된 상태를 복구한다.
- 정상 경로의 일반 변경 때문에 전체 snapshot fetch를 수행하지 않으며, DB 재조회는 초기 진입·누락·재연결·복구에만 사용한다.
- 구독 해제 누락, 중복 핸들러와 인증 준비 중 생성된 고아 채널이 없다.
- 인증된 익명 클라이언트는 private 방 이벤트를 수신만 하고 발행할 수 없으며, 서버 비밀값과 불필요한 개인·인증 데이터가 payload에 노출되지 않는다.
- `pnpm verify`와 `git diff --check`가 통과하고, 로컬 Supabase와 개발 서버는 검증 후 종료한다.
- `git status --short`가 PR 준비 전 빈 출력이다.

## 리스크

- **발행 원자성 공백**: application process가 DB 커밋 뒤 Broadcast 전에 종료되면 이벤트가 누락될 수 있다. Stage 1에서 DB-origin 발행과 application publisher를 비교하고, 선택 방식의 실패 창을 문서화·검증하며 revision 공백·재연결은 DB SOT로 복구한다.
- **이벤트 계약 폭증**: mutation마다 과도하게 다른 payload를 만들면 유지보수가 어려워진다. 공통 envelope와 도메인 단위 판별 union을 사용하고 전체 문서·범용 JSON Patch 전송은 피한다.
- **부분 상태와 순서 문제**: 점수와 일반 이벤트의 도착 순서가 바뀌면 불완전한 상태가 생길 수 있다. 방 단위 단일 revision 스트림을 적용하고 공백은 DB snapshot으로 복구한다.
- **지연 측정 왜곡**: DB 처리 시간, 서버·브라우저 시계와 렌더 시간이 섞일 수 있다. 커밋 완료, 발행, 수신과 DOM 반영 시점을 분리 계측하고 동일 환경 반복값을 기록한다.
- **구독 경쟁과 누수**: 인증 Promise와 화면 unmount가 경쟁하면 구독 또는 핸들러가 남을 수 있다. 취소 상태, 채널 소유권과 cleanup 완료를 명시하고 반복 수명주기 테스트를 추가한다.
- **권한 과다 허용**: room topic 정책이 발행까지 허용되거나 payload가 불필요한 데이터를 포함할 수 있다. authenticated 수신 전용·server publish 경계를 검증하고 이벤트 payload를 runtime schema로 제한한다.
- **#41과 충돌**: JSONB 구조 변경을 함께 수행하면 이벤트 계약과 마이그레이션 범위가 섞인다. 이 task는 현재 저장 구조를 유지하고 #41 변경은 별도 브랜치와 승인 절차로 남긴다.

## 승인 요청 사항

- DB를 유일한 SOT로 두고 모든 Realtime 이벤트를 커밋된 revision과 변경분에서 생성하는 방향
- 세부점수뿐 아니라 참가자·설정·대진·경기 상태를 포함한 모든 공유 mutation을 정상 경로에서 typed delta로 즉시 배포·적용하는 방향
- 일반 변경의 `router.refresh()` 기반 정상 경로를 제거하고 DB snapshot 조회를 초기 진입·revision 누락·재연결·복구로 제한하는 범위
- 세부점수에 인위적 지연을 허용하지 않고 다음 렌더 사이클에 반영하며, 통제된 로컬 환경의 잠정 목표를 p95 250ms 이하·최대 500ms 이하로 두는 기준
- Stage 1에서 application publisher와 DB-origin Broadcast를 비교해 커밋 후 발행 방식과 정확한 typed event 계약을 확정하는 범위
- `docs/architecture.md`에 공식 DB SOT·증분 Realtime 계약을 보강하고 조사·측정 근거는 `mydocs/tech/task_42_realtime.md`에 분리하는 문서 위치 판단
- 익명 인증 private 채널을 수신 전용으로 유지하고 서비스 역할 비밀값·불필요한 payload를 브라우저에 노출하지 않는 보안 경계
- 잠정 4개 Stage와 JSONB 구조 단순화(#41), 오프라인 우선, UI 개편, 새 서비스·의존성 도입을 제외하는 범위

승인되면 `task_42_impl.md`에서 단계별 산출물, 검증 명령과 커밋 메시지를 구체화한다.
