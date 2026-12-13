# Implementation Plan: 고를 수 없는 경기 순서 후보 숨김

**Branch**: `fix/hide-empty-order-candidates` | **Date**: 2026-12-12 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `/specs/002-hide-empty-order-candidates/spec.md`

## Summary

방 만들기 화면(`apps/web/app/features/create/create-room-setup.tsx`)의 대진 설정에서 경기 순서 후보가 둘 이상일 때만 `RoundRobinSchedulePicker`를 렌더링한다. 후보가 하나 이하이면 안내 문장 없이 비우고 2열 배치를 풀어 참가자 셔플 선택이 전체 폭을 쓰게 한다. 이는 방 안의 설정 화면(`room-controls.tsx`)과 같은 조건이다.

함께 기존 결함을 고친다. 지금은 화면 선택(`useRoomScheduleVariant` 내부 상태)과 제출 초안(`draft.scheduleVariant`)이 따로 있다. 참가자 수가 바뀌면 화면 선택만 0으로 돌아가고 초안에는 사라진 후보가 남아, 서버 검증(`createRoomDraftSchema`)이 방 만들기를 거부한다. 초안을 유일한 선택 원천으로 삼고, 참가자 목록을 바꿀 때 후보에 없는 선택을 0으로 되돌리는 순수 함수를 `create-room-draft.ts`에 둔다.

## Technical Context

**Language/Version**: TypeScript 5.9.3 on Node.js 24+ (ESM, pnpm 11.7.0)

**Primary Dependencies**: React Router v7 SPA + React 19 + Tailwind CSS (Web), `@ttscore/domain` 경기 순서 후보 생성(`generateRoundRobinVariants`)

**Storage**: N/A (클라이언트 화면 상태만 변경)

**Testing**: Node.js built-in test runner (`node --test`), `pnpm verify`

**Target Platform**: Modern Web Browsers

**Project Type**: TypeScript monorepo, 이번 변경은 `apps/web`만 해당

**Performance Goals**: N/A (후보 계산은 참가자 수가 바뀔 때만 수행하는 기존 수준 유지)

**Constraints**: `AGENTS.md` UI/UX 원칙(기능적 가치 없는 요소 제거), 계층 경계 유지, 서버 계약(`createRoomDraftSchema`) 변경 없음

**Scale/Scope**: 웹 화면 파일 1개, 초안 모델 파일 1개, 웹 테스트 1개 갱신

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

`.specify/memory/constitution.md`가 초기 템플릿 상태이므로 저장소 운영 규칙인 `AGENTS.md`를 게이트 기준으로 적용한다.

| Gate (`AGENTS.md`) | Pre-Design | Post-Design | Notes |
|--------------------|------------|-------------|-------|
| 계층 경계 (경기 규칙은 `packages/domain`, 화면 상태는 `apps/web`) | PASS | PASS | 후보 생성 규칙은 기존 domain 함수를 그대로 쓰고, 선택 상태 보정만 `apps/web` 초안 모델에 둔다 |
| UI/UX 원칙 (기능적 가치 없는 요소 제거, 요소 추가보다 제거 우선) | PASS | PASS | 안내 문장을 없애고 새 요소를 추가하지 않는다 |
| 검증 게이트 (`pnpm verify` 통과) | PASS | PASS | lint, typecheck, 테스트, 빌드 |
| 안전 규칙 (원격 push·PR·파괴적 작업 금지) | PASS | PASS | 로컬 워크트리 작업만 수행 |

## Project Structure

### Documentation (this feature)

```text
specs/002-hide-empty-order-candidates/
├── plan.md              # This file ($speckit-plan command output)
├── research.md          # Phase 0 output ($speckit-plan command)
├── data-model.md        # Phase 1 output ($speckit-plan command)
├── quickstart.md        # Phase 1 output ($speckit-plan command)
├── checklists/
│   └── requirements.md  # Spec quality checklist
└── tasks.md             # Phase 2 output ($speckit-tasks command)
```

외부 계약(HTTP, WebSocket, 라우트)은 바뀌지 않으므로 `contracts/`는 만들지 않는다.

### Source Code (repository root)

```text
apps/web/
├── app/features/create/
│   ├── create-room-setup.tsx     # [UPDATE] 후보 2개 이상일 때만 선택 영역 렌더링, 안내 문장 제거, 초안을 선택 원천으로 사용
│   └── create-room-draft.ts      # [UPDATE] 참가자 변경 시 사라진 경기 순서 선택을 0으로 되돌리는 순수 함수
└── test/
    └── create-room-draft.test.ts # [UPDATE] 선택 보정 동작 검증
```

**Structure Decision**: 변경은 `apps/web`의 방 만들기 기능 폴더에 한정한다. 방 안의 설정 화면(`apps/web/app/features/room/_controls/room-controls.tsx`)과 `use-schedule-variant.ts`는 이미 요구 동작을 따르므로 바꾸지 않는다.
