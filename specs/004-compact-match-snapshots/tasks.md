# Tasks: 경기 원본과 집계의 분리

## Phase 1: Setup

- [X] T001 루트 package.json 도구와 specs/004-compact-match-snapshots/contracts/snapshot.md의 호환 경계 확인

## Phase 2: Foundational

- [X] T002 packages/domain/src/match/snapshot.ts에 data-model.md의 상세 원본.serveOffset, 상세 원본.점수, 승패 원본.승자, 규칙.목표·점수 차·최대 세트 수에 맞는 값, 동등성, 변경, 투영 구현

## Phase 3: US1 동일한 집계 (P1, MVP)

빈 세트 유무에 따른 집계 차이가 없어야 한다.

- [X] T003 [P] [US1] packages/domain/test/match/snapshot.test.ts에서 원본 비교와 표준 출력 검증
- [X] T004 [US1] packages/domain/src/match/set-window.ts와 packages/domain/src/room/scoring.ts의 판정 경로 통합
- [X] T005 [US1] apps/web/app/features/room/_matches/room-match-summary.ts와 apps/web/app/features/room/_matrix/room-matrix-cell-display.ts 등 집계·읽기 화면에 투영 적용

## Phase 4: US2 원본 보존 (P1)

공백 뒤 실제 입력이 편집과 재접속 뒤 유지되어야 한다.

- [X] T006 [P] [US2] apps/web/test/match-set-editing.test.ts에서 원본 위치와 편집 차이 검증
- [X] T007 [US2] apps/web/app/features/room/_matches/match-set-editing.ts와 apps/web/app/features/room/m/[matchIndex]/winner-only-match-input.tsx에서 원본 편집
- [X] T008 [US2] packages/domain/src/room/commands.ts, packages/protocol/src/ws/room-state.ts, apps/api/src/rooms/repository.ts, apps/realtime/src/room/actor.ts와 apps/web/app/features/room/sync/room-sync-store.ts에서 종료 후 입력과 정정·복원 보존

## Phase 5: US3 경기 서브 (P2)

세트 간 교대와 두 번 정정 후 복귀를 확인한다.

- [X] T009 [P] [US3] apps/realtime/test/corrections.test.ts에서 경기 단위 정정·중복 전송 검증
- [X] T010 [US3] packages/domain/src/room/live-score.ts, apps/realtime/src/room/actor.ts, apps/web/app/features/room/m/[matchIndex]/match-serve-display.ts의 단일 기준 적용

## Phase 6: Polish

- [X] T011 package.json의 pnpm verify 및 specs/004-compact-match-snapshots/quickstart.md 인수 조건 점검

## Dependencies & Execution Order

T001 → T002 → US1 → US2 → US3 → T011. 각 단계의 테스트는 구현과 별도 파일에서 병행할 수 있다(US1 T003/T004, US2 T006/T007, US3 T009/T010).

## Implementation Strategy

집계 계약을 먼저 검증하고 입력 보존과 서브 정정을 차례로 연결한다. 각 단계에서 관련 회귀 검증을 실행한다.

## Phase 7: Convergence

- [X] T012 apps/realtime/src/room/actor.ts와 apps/api/src/rooms/service.ts에서 경기 종료 후 마지막 득점 재전송의 중복 반영 방지 및 회귀 검증 per FR-006 (partial)
- [X] T013 apps/realtime/src/room/actor.ts 세트 확정과 후속 live 원본을 함께 저장하고 apps/realtime/test/durability.test.ts에서 복원 검증 per US2/AC1 (partial)
