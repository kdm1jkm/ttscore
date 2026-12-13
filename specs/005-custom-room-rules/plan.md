# Implementation Plan: 새 시합 직접 설정

257-258-custom-room-rules · [명세](spec.md)

## Summary
기본 선택지는 보존하고 양의 정수를 정규 문자열로 저장한다. 판수에 비례하는 선할당 없이 점수 입력을 확장한다.

## Technical Context
Node 24+, pnpm 11.7, TypeScript, React, Zod, Drizzle SQLite. 기존 단위·통합 테스트와 pnpm verify로 확인한다.

## Constitution Check
헌법은 미작성 템플릿이다. 설계 전후 AGENTS.md 기준으로 도메인 규칙과 전송, DB, 화면 상태 소유권을 분리하며 추가 의존성은 없다.

## Project Structure
- packages/domain: 형식, 계산, 문서, 세트 창. packages/protocol: 동적 인덱스와 결과 전송.
- apps/api: 제약 이전. apps/realtime: 방별 판수 검증. apps/web: 선택·입력·레이아웃.
- 같은 폴더의 research.md, data-model.md, contracts/rules.md, quickstart.md 참고.
