# Tasks: 변경 이력

## 1. 준비
- [X] T001 apps/web/package.json에 react-markdown 추가

## 2. 기반
- [X] T002 CHANGELOG.md의 버전 제목과 목록 구조 확인

## 3. US1: 하단 링크와 직접 방문 (P1)
두 주소의 정상 응답과 하단 링크 목적지를 확인한다.
- [X] T003 [US1] apps/api/test/og-shell.test.ts에 직접 방문 테스트 추가
- [X] T004 [P] [US1] apps/api/src/og/meta.ts에 공개 경로 등록
- [X] T005 [P] [US1] apps/web/app/root.tsx와 apps/web/app/routes.ts에 링크 및 경로 등록

## 4. US2: 원본 한 곳에서 관리 (P1)
빌드된 문서와 원본의 버전 순서 및 항목을 대조한다.
- [X] T006 [P] [US2] apps/web/app/routes/changelog.tsx에서 원문을 읽어 제목과 목록 표시
- [X] T007 [P] [US2] Dockerfile.api의 웹 빌드에 CHANGELOG.md 포함

## 5. 검증
- [X] T008 package.json의 pnpm verify 실행 및 apps/web/build/client 문서 검증

## 순서와 병렬 작업
준비 → 기반 → US1과 US2 → 검증. T004와 T005, T006과 T007은 각각 병렬 가능하다. 최소 배포 단위는 원본이 연결된 페이지와 하단 링크다.
