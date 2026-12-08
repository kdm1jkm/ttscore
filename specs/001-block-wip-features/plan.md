# Implementation Plan: 개발 중인 행사·대회 기능 접근 차단

**Branch**: `fix/block-wip-access` | **Date**: 2026-12-09 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `/specs/001-block-wip-features/spec.md`

## Summary

개발 중인 행사(Event)·대회(Competition) 기능에 사용자가 진입하거나 서버 쓰기 요청을 보내지 못하도록 단일 공유 플래그(`@ttscore/protocol/feature-flags`의 `eventsAndCompetitionsEnabled = false`)로 일괄 차단한다. 웹에서는 홈 화면 입구를 비활성 버튼(`disabled`)으로 유지하고 `/e/:eventCode`·`/c/:competitionCode`를 404 처리하며, 서버(`apps/api`)에서는 `/e/*`·`/c/*` OG HTML 셸 메타를 DB 미조회 404로 맞추고 행사·대회 생성·수정 11개 공개 HTTP 엔드포인트를 404(`not_found`)로 거부한다. 기존 행사·대회 조회(`GET /api/events/:code`, `GET /api/competitions/:code`), 기존 데이터, 경기방(단독 및 대회 소속) 기능은 그대로 유지한다.

## Technical Context

**Language/Version**: TypeScript 5.9.3 on Node.js 24+ (ESM, pnpm 11.7.0)
**Primary Dependencies**: Hono (API), React Router v7 SPA + React 19 + Tailwind CSS (Web), Drizzle ORM + better-sqlite3 (SQLite), Zod v4 (`@ttscore/protocol`), Biome 2.2.0
**Storage**: SQLite (`apps/api`, 기존 스키마·데이터 변경 없음)
**Testing**: Node.js built-in test runner (`node --test`), `pnpm verify` (`pnpm lint && pnpm typecheck && pnpm test && pnpm build`)
**Target Platform**: Linux/Windows Node.js server + Modern Web Browsers
**Project Type**: TypeScript monorepo (`packages/domain`, `packages/protocol`, `apps/api`, `apps/realtime`, `apps/web`)
**Performance Goals**: 차단 상태의 거부 응답과 `/e/*`·`/c/*` 404 처리가 불필요한 DB 조회나 외부 요청 없이 즉시 완료됨
**Constraints**: `AGENTS.md` 계층 경계 준수(`packages/protocol` 프레임워크·저장소 비의존, `apps/web`에서 API 타입 전용 import만 허용), 단일 설정 변경으로 재개방 가능(SC-004), 기존 행사·대회 데이터 및 코드 보존(FR-008)
**Scale/Scope**: 공유 플래그 1개, 웹 컴포넌트·라우트 3개, API 공개 쓰기 엔드포인트 11개 및 OG 메타 해석기 1개, 자동화 테스트 1개 신규 + 기존 API 회귀 테스트 갱신

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

`.specify/memory/constitution.md`가 초기 템플릿 상태이므로 저장소 운영 규칙인 `AGENTS.md`를 게이트 기준으로 적용한다.

| Gate (`AGENTS.md`) | Pre-Design | Post-Design | Notes |
|--------------------|------------|-------------|-------|
| 계층 경계 (`packages/protocol`은 프레임워크·저장소 비의존) | PASS | PASS | `packages/protocol/src/feature-flags.ts`는 순수 `boolean` 상수만 export |
| 웹-API 경계 (`apps/web`은 API 계약을 타입 전용 import만 사용) | PASS | PASS | `apps/web`과 `apps/api` 모두 `@ttscore/protocol/feature-flags`만 import |
| UI/UX 원칙 (불필요한 장식·화면 추가 금지, 접근성 보장) | PASS | PASS | 기존 '찾을 수 없음' 화면 재사용, 홈 비활성 입구는 네이티브 `<button type="button" disabled>`로 접근성 보강 |
| 검증 게이트 (`pnpm verify` 통과) | PASS | PASS | lint, typecheck, 계층 경계 테스트, API/Web 테스트, 빌드 포함 |
| 안전 규칙 (원격 push·PR·파괴적 작업 금지) | PASS | PASS | 로컬 워크트리 작업만 수행 |

## Project Structure

### Documentation (this feature)

```text
specs/001-block-wip-features/
├── plan.md              # This file ($speckit-plan command output)
├── research.md          # Phase 0 output ($speckit-plan command)
├── data-model.md        # Phase 1 output ($speckit-plan command)
├── quickstart.md        # Phase 1 output ($speckit-plan command)
├── contracts/
│   └── http-and-routes.md  # Phase 1 output ($speckit-plan command)
├── checklists/
│   └── requirements.md  # Spec quality checklist
└── tasks.md             # Phase 2 output ($speckit-tasks command)
```

### Source Code (repository root)

```text
packages/protocol/
└── src/
    └── feature-flags.ts              # [NEW] 단일 공유 차단 플래그 (eventsAndCompetitionsEnabled = false)

apps/web/
├── app/
│   ├── lib/
│   │   └── feature-flags.ts          # [DELETE] packages/protocol로 통합 제거
│   ├── features/home/
│   │   └── resource-launcher.tsx     # [UPDATE] 공유 플래그 참조 + <button type="button" disabled> 접근성 보강
│   └── routes/
│       ├── event.tsx                 # [UPDATE] @ttscore/protocol/feature-flags 참조
│       └── competition.tsx           # [UPDATE] @ttscore/protocol/feature-flags 참조
└── test/
    └── wip-feature-gate.test.ts      # [NEW] 웹 공유 플래그 및 차단 동작 검증 (필요 시 순수 모델)

apps/api/
├── src/
│   ├── app.ts                        # [UPDATE] AppDeps 옵션 + 11개 행사·대회 쓰기 엔드포인트 404 가드
│   └── og/
│       ├── meta.ts                   # [UPDATE] 차단 시 /e/*, /c/* DB 미조회 404 메타 반환
│       └── shell.ts                  # [UPDATE] eventsAndCompetitionsEnabled 옵션 전달
└── test/
    ├── wip-feature-gate.test.ts      # [NEW] 기본 차단 상태(11개 쓰기 404, GET 200, OG 404, 경기방 정상, 재개방 복원) 검증
    ├── competition-flow.test.ts      # [UPDATE] 재개방 모드(eventsAndCompetitionsEnabled: true) 회귀 검증 명시
    ├── public-api.test.ts            # [UPDATE] 행사·대회 쓰기 테스트에 eventsAndCompetitionsEnabled: true 명시
    ├── middleware.test.ts            # [UPDATE] PATCH /api/events 레이트리밋 테스트에 eventsAndCompetitionsEnabled: true 명시
    └── og-shell.test.ts              # [UPDATE] /e/*, /c/* OG 메타 테스트에 eventsAndCompetitionsEnabled: true 명시
```

**Structure Decision**: 기존 TypeScript 모노레포 계층(`packages/protocol`, `apps/api`, `apps/web`)을 그대로 활용한다. 새 패키지나 새 라우트를 추가하지 않고 공유 상수 1개와 경계 가드만으로 모든 요구사항(FR-001~FR-009)을 충족한다.

## Complexity Tracking

Constitution Check 위반 없음. 해당 사항 없음.
