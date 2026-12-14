# Tasks: 1:1 경기방
기준 경로: apps/web/app/features/room/
## Phase 1 Setup
- [X] T001 pnpm-lock.yaml 의존성과 기존 경로 확인
## Phase 2 Foundation
- [X] T002 _room/single-match.ts에 data-model.md의 RoomSnapshot.members, RoomSnapshot.matches, RoomSnapshot.room.phase 판정 구현
## Phase 3 US1 바로 기록 (MVP)
독립 확인: 생성 직후 목록 없이 기록한다.
- [X] T003 [US1] _room/room-page.tsx에서 경기 진입 연결
- [X] T004 [P] [US1] m/[matchIndex]/match-input-client.tsx에서 배경과 닫기 제외
- [X] T005 [P] [US1] m/[matchIndex]/winner-only-match-layout.tsx에서 목록 복귀 제외
## Phase 4 US2 공유와 관전
독립 확인: 공유 주소에서 방 정보와 읽기 전용 결과를 본다.
- [X] T006 [P] [US2] _room/room-page-header.tsx에서 방 정보와 공유·종료를 분리
- [X] T007 [P] [US2] m/[matchIndex]/match-read-only-screen.tsx에 관전 헤더 연결
## Phase 5 Polish
- [X] T008 package.json의 verify 실행 및 quickstart.md 화면 비교
## Dependencies and strategy
준비 → 기반 → US1 → US2 → 검증. US1 T004/T005, US2 T006/T007은 인터페이스 합의 후 병행 가능하다.

## Phase 6 US3 상세 입력 통일
- [X] T009 [US3] m/[matchIndex]/match-input-client.tsx 및 duel.css에서 공통 패널과 환경별 배치 적용
- [X] T010 [US3] quickstart.md의 여섯 화면 캡처, 배경 조작과 닫기 및 pnpm verify 확인
