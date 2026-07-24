# Task #171 수행계획서

GitHub Issue: [#171](https://github.com/kdm1jkm/ttscore/issues/171)

## 목적

경기방 Realtime 경계를 common/domain, FE receive/state/UI, BE persistence/publish로 더 명확히 정리한다. 현재 구조는 큰 방향은 맞지만 FE match score sync가 `@/server/rooms` 타입에 결합되어 있고, FE Realtime diagnostic이 adapter에서 UI 상태까지 전달되지 않으며, BE Broadcast 실패가 mutation 결과 이후 사용자 회복 경로로 충분히 드러나지 않는다.

이 task는 기존 Supabase Realtime 기반 동작을 유지하면서 계층 의존 방향과 실패 관찰 가능성을 개선한다. 로컬 Realtime adapter는 제품 경계로 필요한지 먼저 판단하고, 필요성이 입증되지 않으면 불필요한 no-op 구현을 만들지 않고 근거를 남긴다.

## 배경

layered architecture 점검 결과 현재 저장소는 `src/domain/**`이 도메인 자료구조와 pure 계산을 담당하고, `src/app/r/[roomCode]/_live/**`가 FE Realtime 수신과 optimistic state를 담당하며, `src/server/**`와 `src/server/data/**`가 영속화와 Realtime publish를 담당한다.

확인된 개선 후보는 다음과 같다.

- `src/app/r/[roomCode]/m/[matchIndex]/match-score-port.ts`, `match-score-sync-model.ts`가 `@/server/rooms`의 type-only contract를 참조한다.
- `RoomRealtimeDiagnostic`은 `room-realtime-port.ts`와 `supabase-room-realtime.ts`에 있으나 `RoomRealtimeProvider`는 `onDiagnostic`을 연결하지 않는다.
- `RoomApplicationService`는 provisional, authoritative, rejected publish status를 구분하지만 서버 액션/UX에서 Broadcast 실패를 사용자가 구분해 인지하는 경로가 약하다.
- `local-realtime-db` 같은 concrete local adapter는 현재 제품 경계에 없다. 테스트는 port/mock으로 대체한다.

관련 닫힌 이슈: #32, #42, #128, #145. 관련 열린 이슈 #163, #169는 Event·Competition Realtime 범위라 이 task에서 제외한다.

## 범위

### 포함

- `src/domain/room-events.ts`, `src/domain/room-types.ts` 또는 필요한 common contract 위치 검토와 타입 이동.
- `src/app/r/[roomCode]/m/[matchIndex]/match-score-port.ts`와 `match-score-sync-model.ts`의 `@/server/rooms` type-only 의존 제거 또는 명확한 common contract로 대체.
- `src/app/r/[roomCode]/_live/room-realtime-port.ts`, `room-live-model.ts`, `room-live-store.ts`, `room-live-provider.tsx`의 diagnostic 전달 경로 설계 및 구현.
- `src/app/r/[roomCode]/_room/**` 또는 관련 UI에서 Realtime diagnostic을 관찰 가능한 상태/메시지로 노출하는 최소 UX.
- `src/server/room-application-service.ts`, `src/server/data/realtime*.ts`, `src/app/actions/rooms.ts`의 Realtime delivery/error 전달 정책 점검 및 필요한 최소 보강.
- architecture/realtime 관련 기존 테스트 보강.
- local adapter 필요성 판단과 결과 기록.

### 제외

- Event·Competition Realtime subscription, stale fallback polling, snapshot refresh 구현. 해당 범위는 #163, #169에서 다룬다.
- Supabase schema, migration, 운영 인프라 대규모 변경.
- 인증/권한 정책 변경.
- UI 전체 리디자인 또는 디자인 시스템 개편.
- 수행계획서 승인 전 소스 구현.

## 설계 방향

- common contract는 FE와 BE가 함께 쓰는 타입/스키마만 둔다. 서버 use-case result 타입을 FE가 직접 가져오지 않도록 도메인 또는 별도 common contract로 내린다.
- FE Realtime receive는 기존 `RoomRealtimePort`를 유지한다. Supabase adapter는 외부 transport만 담당하고, 수신 이벤트 검증/diagnostic 코드는 비민감 정보만 전달한다.
- FE optimistic/rebase 로직은 순수 상태 전이에 가깝게 유지한다. UI 표시는 Provider/store에서 받은 상태를 읽는 방향으로 둔다.
- BE persistence와 Broadcast publish 분리는 유지한다. DB 저장 성공 여부와 Broadcast 실패 여부를 한 오류로 합치지 않는다.
- local adapter는 실제 제품 흐름이나 local verification에서 필요한 경우에만 구현한다. 단순 테스트 double이면 테스트 내부 mock으로 유지하고 산출물에 제외 근거를 남긴다.
- Next.js 검증 서버가 필요하면 Task 번호 기준 포트 `10171`을 사용한다. `pnpm dev -p 10171` 또는 `pnpm start -p 10171`만 사용하고 포트가 점유 중이면 임의 대체하지 않는다.

## 문서 위치 판단

이번 task는 제품/사용자/기여자/외부 통합/API/아키텍처/로드맵 공식 문서 변경을 기본 범위에 포함하지 않는다. 필요한 문서 산출물은 Hyper-Waterfall 작업 산출물이므로 `mydocs/` 하위에 둔다.

| 파일 | 분류 | 대상 독자 | 선택 위치 | 대안 위치 | 선택 이유 |
|---|---|---|---|---|---|
| `mydocs/plans/task_171.md` | 작업 수행계획서 | 내부 작업자/에이전트 | `mydocs/plans/` | 해당 없음 | 구현 전 범위와 설계 방향 승인을 위한 Hyper-Waterfall 산출물 |
| `mydocs/plans/task_171_impl.md` | 구현 계획서 | 내부 작업자/에이전트 | `mydocs/plans/` | 해당 없음 | 수행계획서 승인 후 단계별 산출물과 검증 명령을 고정 |
| `mydocs/working/task_171_stage{N}.md` | 단계 보고서 | 내부 작업자/에이전트 | `mydocs/working/` | 해당 없음 | 단계 종료 보고와 승인 요청 |
| `mydocs/report/task_171_report.md` | 최종 보고서 | 내부 작업자/에이전트 | `mydocs/report/` | 해당 없음 | PR 전 최종 결과와 검증 기록 |

## 예상 변경 파일

신규:

- `mydocs/plans/task_171.md`
- `mydocs/plans/task_171_impl.md`
- 필요 시 common contract 파일 1개. 위치와 이름은 구현 계획서에서 확정한다.

수정:

- `src/app/r/[roomCode]/m/[matchIndex]/match-score-port.ts`
- `src/app/r/[roomCode]/m/[matchIndex]/match-score-sync-model.ts`
- `src/app/r/[roomCode]/_live/room-realtime-port.ts`
- `src/app/r/[roomCode]/_live/room-live-model.ts`
- `src/app/r/[roomCode]/_live/room-live-store.ts`
- `src/app/r/[roomCode]/_live/room-live-provider.tsx`
- `src/app/r/[roomCode]/_room/room-client.tsx` 또는 관련 room UI 파일
- `src/app/actions/rooms.ts` 또는 관련 action/mutator 파일
- `src/server/room-application-service.ts` 또는 관련 Realtime publisher 파일
- `tests/architecture/architecture-boundaries.test.ts`
- `tests/architecture/client-component-boundaries.test.ts`
- `tests/domain/room/room-realtime-lifecycle.test.ts`
- `tests/domain/room/room-realtime-mutations.test.ts`
- 필요 시 관련 match score sync 테스트

이번 task 산출물:

- `mydocs/plans/task_171.md`
- `mydocs/plans/task_171_impl.md`
- `mydocs/working/task_171_stage{N}.md`
- `mydocs/report/task_171_report.md`

## 잠정 단계

- **Stage 1 — 경계 계약 정리**
  - FE가 `@/server/rooms` 타입을 참조하는 지점을 common contract로 이동하거나 제거한다.
  - local adapter 필요성을 기존 port/test/local verification 관점에서 판단한다.
  - architecture boundary 테스트로 runtime server graph 차단이 유지되는지 확인한다.
- **Stage 2 — FE Realtime diagnostic 연결**
  - `RoomRealtimeDiagnostic`을 Provider/store/UI까지 전달한다.
  - 구독/auth/subscribe 실패를 비민감 메시지 또는 상태로 노출한다.
  - lifecycle 테스트로 diagnostic 전달과 cleanup을 검증한다.
- **Stage 3 — BE Realtime delivery 정책 보강**
  - persistence 성공과 Broadcast 실패가 분리되는 정책을 유지한다.
  - 서버 액션/UX가 필요한 경우 delivery status를 관찰 가능한 형태로 전달한다.
  - mutation/realtime publish 테스트를 보강한다.
- **Stage 4 — 통합 검증과 보고**
  - architecture, realtime, 관련 UI/동기화 테스트를 통합 실행한다.
  - 단계 보고서와 최종 보고서에 local adapter 판단, 포트 `10171` 사용 여부, 서버 종료 여부를 기록한다.

## 검증 계획

### 단계별 검증

- Stage 1
  - `node --env-file-if-exists=.env --test tests/architecture/architecture-boundaries.test.ts tests/architecture/client-component-boundaries.test.ts`
  - FE client/runtime graph에 server module이 포함되지 않는지 확인.
- Stage 2
  - `node --env-file-if-exists=.env --test tests/domain/room/room-realtime-lifecycle.test.ts`
  - 필요 시 diagnostic UI/state 테스트 단독 실행.
- Stage 3
  - `node --env-file-if-exists=.env --test tests/domain/room/room-realtime-mutations.test.ts tests/integration/supabase/realtime-publish.test.ts`
  - 필요 시 action result 테스트 단독 실행.
- Stage 4
  - Stage 1~3 검증 명령 재실행.
  - UI smoke가 필요하면 `pnpm dev -p 10171` 또는 `pnpm start -p 10171`로 실행하고 종료 결과를 기록.

### 통합 검증

- `node --env-file-if-exists=.env --test tests/architecture/architecture-boundaries.test.ts tests/architecture/client-component-boundaries.test.ts tests/domain/room/room-realtime-lifecycle.test.ts tests/domain/room/room-realtime-mutations.test.ts tests/integration/supabase/realtime-publish.test.ts`
- `git status --short`가 PR 준비 전 빈 출력이다.
- `git diff --check`가 경고 없이 통과한다.

## 리스크

- **타입 이동 범위 확산**: server result 타입을 common으로 옮기면 도메인 모델이 server use-case 세부사항을 흡수할 수 있다. 공통 contract는 FE/BE 양쪽에서 실제로 필요한 shape로만 제한한다.
- **Realtime 오류 UX 과잉 표시**: 일시적 subscribe 상태를 사용자에게 과하게 노출하면 정상 회복 흐름도 오류처럼 보일 수 있다. 비민감하고 회복 가능한 메시지로 제한한다.
- **Broadcast 실패 의미 혼동**: DB 저장 성공과 Broadcast 실패를 같은 실패로 처리하면 사용자가 저장 실패로 오해할 수 있다. 저장 성공과 실시간 반영 지연을 구분한다.
- **불필요한 local adapter**: 제품 흐름이 없는 adapter를 만들면 유지보수 비용만 늘어난다. Stage 1에서 필요성을 판단하고 없으면 구현하지 않는다.

## 승인 요청 사항

- FE/BE/common contract 경계 정리 방향 승인.
- FE Realtime diagnostic을 Provider/store/UI까지 전달하는 범위 승인.
- BE persistence 성공과 Broadcast 실패를 분리해서 유지하는 정책 승인.
- Event·Competition Realtime, Supabase 인프라 대규모 변경, UI 전체 리디자인 제외 승인.
- local adapter는 필요성 판단 후 구현 또는 명시적 제외로 처리하는 방향 승인.

승인되면 `task_171_impl.md`에서 단계별 산출물, 검증 명령, 커밋 메시지를 구체화한다.
