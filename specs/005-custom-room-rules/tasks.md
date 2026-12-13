# Tasks: 새 시합 규칙

## 1. 준비
- [X] T001 pnpm-lock.yaml 기준 설치 및 고정 판수 조사

## 2. 공통 기반
- [X] T002 packages/domain/src/room/document.ts 검증 확장 (data-model.md: 방.matchFormat, 방.handicap.enabled, 방.handicap.formula, 세트.index)
- [X] T003 apps/api/src/db/schema.ts 및 apps/api/drizzle 제약 이전

## 3. US1 선승 수 (9판째 결과 저장 확인)
- [X] T004 [P] [US1] packages/domain/src/match/rules.ts와 set-window.ts에서 동적 판수와 점진적 입력 적용
- [X] T005 [P] [US1] packages/protocol/src/ws/client.ts 및 응답과 내부 계약의 세트 제한 변경
- [X] T006 [US1] apps/web/app/components/ttscore/room-setup/match-format-control.tsx 팝오버 입력 및 점수 화면 연동

## 4. US2 핸디 (3+1과 최대 점수 확인)
- [X] T007 [P] [US2] packages/domain/src/room/handicap.ts 첫 점수 계산 적용
- [X] T008 [P] [US2] apps/web/app/components/ttscore/handicap-formula-picker.tsx 팝오버 입력 연결

## 5. US3 평탄화 (두 폭의 항목명 유지 확인)
- [X] T009 [US3] apps/web/app/features/create/create-room-setup.tsx 중복 분류 제거

## 6. 종합 검증
- [X] T010 package.json의 pnpm verify 및 quickstart.md의 경기 규칙·저장 경로 자동 검증 (화면은 소스 검토, 모바일 기본 화면과 PC 팝오버 브라우저 확인)

## 의존성과 전달 순서
준비 → 공통 → US1(MVP) → US2 → US3 → 검증. US1 계산과 전송, US2 계산과 입력은 각자 병행 가능하다. US3 레이아웃은 계산과 독립적이나 공유 화면 통합은 마지막에 한다.
