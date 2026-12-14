# Tasks: 경기방 흐름 통일

## Phase 1: Setup

- [X] T001 pnpm-lock.yaml 기준 의존성 설치

## Phase 2: Foundational

- [X] T002 apps/web/app/features/room/duel.css 공통 규칙과 apps/api/src/rooms/service.ts 초안 경계 확인

## Phase 3: US1 일반 방 생성 (P1, MVP)

검증: 홈에 만들기만 남고 일반 두 명 방은 생성되며 폐기 요청은 거부된다.

- [X] T003 [P] [US1] packages/protocol/src/http/rooms.ts 및 apps/api/src/rooms/service.ts에서 프리셋 삭제, apps/api/test 및 apps/realtime/test/helpers.ts의 생성 요청과 packages/protocol/test/http.test.ts 수정
- [X] T004 [P] [US1] apps/web/app/features/home/new-room-form.tsx와 apps/web/app/lib/form-actions.ts의 빠른 생성 제거

## Phase 4: US2 일반 방 화면 (P1)

검증: 두 명 방도 현황에서 시작하고 상세 점수와 승패 입력 모두 일반 복귀 동작을 사용한다.

- [X] T005 [P] [US2] apps/web/app/features/room/_room 및 apps/web/app/features/room/m/[matchIndex] 전용 분기와 apps/web/test/single-match.test.ts 제거
- [X] T006 [P] [US2] apps/web/app/features/room/duel.css에서 공통 규칙만 남기고 apps/web/app/app.css 참조 변경

## Phase 5: Polish

- [X] T007 package.json의 pnpm verify 및 잔여 참조 확인

## Dependencies & Execution Order

T001 → T002 → US1과 US2 → T007

## Parallel examples & implementation strategy

US1의 T003과 T004, US2의 T005와 T006은 각각 독립 작업이다. 생성 계약부터 정리한 후 화면을 통일하고 함께 검증한다.
