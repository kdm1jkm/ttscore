# Implementation Plan: 경기 원본과 집계의 분리

**Branch**: `refactor/null-vs-empty-state` | **Date**: 2026-12-13 | **Spec**: [명세](spec.md)

## Summary

순수한 원본 값에 규칙을 적용해 집계본을 만든다. 기존 방 문서와 실시간 표현은 경계에서 변환한다. 완료 이후 입력도 남기되 집계에는 사용하지 않는다.

## Technical Context

TypeScript, Node.js 24 이상, pnpm 11.7.0. Zod, SQLite, WebSocket, React와 기존 Node 테스트 러너를 사용한다. 경기당 최대 7세트를 선형 순회한다. 외부 의존성 추가 없이 이전 방과 연산 중복 방지 계약을 유지한다.

## Constitution Check

프로젝트 헌법은 미작성 템플릿이다. AGENTS.md 기준으로 설계 전후 확인: 도메인은 저장소와 프레임워크에 의존하지 않으며 계약은 protocol, DB는 API, 연결은 realtime, 화면 상태는 web이 소유한다. UI 요소 추가 없음. 루트에서 `pnpm verify`를 실행한다.

## Project Structure

### Documentation (this feature)

[조사](research.md), [모델](data-model.md), [계약](contracts/snapshot.md), [검증](quickstart.md), [작업](tasks.md).

### Source Code (repository root)

- `packages/domain/src/match`: 값, 변경, 동등성, 투영, 서브, 집계. `packages/domain/src/room`: 방 어댑터와 확정·정정 처리.
- `packages/protocol/src/ws`, `apps/api/src/rooms`, `apps/realtime/src/room`: 종료 후 원본 보존, 서브 정정과 동기화.
- `apps/web/app/features/room`: 세트 편집, 상세 입력은 원본 사용. 집계와 읽기 전용 표시는 투영 사용.
- 각 워크스페이스의 `test`에서 계약과 회귀 검증.
