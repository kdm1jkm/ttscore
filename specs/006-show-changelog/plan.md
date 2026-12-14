# Implementation Plan: 변경 이력
## Summary
공통 푸터에서 독립 페이지를 열고 웹 빌드에 포함한 원문을 표시한다.
## Technical Context
Node 24 이상, pnpm 11.7.0, TypeScript, React Router 7, Vite, react-markdown. 별도 저장소나 통신 없이 경로 단위로 로드한다. Node 테스트와 pnpm verify로 확인한다.
## Constitution Check
설계 전후 모두 AGENTS.md 경계와 기존 UI 규칙 준수. 헌장에는 추가 제약이 없다.
## Project Structure
- apps/web: 공통 레이아웃, 라우트와 문서 렌더링
- apps/api: 직접 방문 시 공개 페이지 메타데이터와 응답 테스트
- Dockerfile.api: 웹 빌드 단계에 원본 복사
- specs/006-show-changelog: 연구, 모델, 화면 계약, 검증 절차
