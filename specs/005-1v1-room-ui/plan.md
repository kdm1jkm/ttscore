# Implementation Plan: 1:1 경기방
feat/1v1-room-ui · 2026-12-14 · [명세](spec.md)
## Summary
대진 확정 후 유일한 경기를 기존 입력 컴포넌트로 표시하고 공통 헤더와 결합한다.
## Technical Context
TypeScript, React Router, pnpm 11.7.0, Node 24 이상. 기존 동기화 상태만 사용. 모바일 및 데스크톱 지원, 추가 요청 없음. node:test와 실제 화면으로 검증한다.
## Constitution Check
헌법은 미작성 템플릿이다. 설계 전후 AGENTS.md 준수: 웹 전용, 회색조와 기존 조작 유지, 저장소 변경 없음.
## Project Structure
### Documentation (this feature)
specs/005-1v1-room-ui/ 아래 research.md, data-model.md, contracts/ui.md, quickstart.md, tasks.md
### Source Code (repository root)
apps/web/app/routes와 features/room에서 진입 및 레이아웃을 조합하고 apps/web/test에서 경계를 검사한다.
상세 입력은 390px 세로 패널 기준으로 조작 순서를 유지한다. 1:1 데스크톱에서는 점수판과 조작부의 크기를 독립적으로 조절한다. 리그는 비차단 패널을 사용한다.
## Complexity Tracking
예외 없음.
