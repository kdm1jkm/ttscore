# Tasks: 개발 중인 행사·대회 기능 접근 차단

**Input**: Design documents from `/specs/001-block-wip-features/`
**Prerequisites**: plan.md (required), spec.md (required for user stories), research.md, data-model.md, contracts/http-and-routes.md, quickstart.md

**Organization**: Tasks are grouped by user story to enable independent implementation and testing of each story.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependencies)
- **[Story]**: Which user story this task belongs to (e.g., US1, US2, US3, US4)
- Include exact file paths in descriptions

---

## Phase 1: Foundational (Shared Feature Flag)

**Purpose**: Establish the single source of truth for `FeatureFlag.eventsAndCompetitionsEnabled` (per `data-model.md`) shared by both `apps/web` and `apps/api`.

- [X] T001 Create shared feature flag module exporting `eventsAndCompetitionsEnabled = false` (`FeatureFlag.eventsAndCompetitionsEnabled` in `data-model.md`) in `packages/protocol/src/feature-flags.ts`
- [X] T002 Remove web-only duplicate feature flag file `apps/web/app/lib/feature-flags.ts` so only one flag definition exists (`FeatureFlag.eventsAndCompetitionsEnabled` in `data-model.md`)

---

## Phase 2: User Story 1 - 홈에서 미완성 기능에 들어가지 못한다 (Priority: P1)

**Goal**: Show the disabled "행사·대회 만들기 · 개발 중" entry on the home screen so mouse, touch, keyboard, and assistive tech users cannot open the creation forms and receive disabled status.

**Independent Test**: Render/inspect the home screen `ResourceLauncher`; the entry is a native disabled button displaying "행사·대회 만들기" and "개발 중" with no creation form rendered.

- [X] T003 [US1] Update `apps/web/app/features/home/resource-launcher.tsx` to import `eventsAndCompetitionsEnabled` (`FeatureFlag.eventsAndCompetitionsEnabled` in `data-model.md`) from `@ttscore/protocol/feature-flags` and render `DisabledResourceLauncher` as a native `<button type="button" disabled>` for proper keyboard and assistive-tech disabled semantics

---

## Phase 3: User Story 2 - 주소로 직접 들어와도 행사·대회 화면이 열리지 않고 서버 쓰기가 차단된다 (Priority: P2)

**Goal**: Block direct `/e/:code` and `/c/:code` navigation (both client SPA loader and server HTML/OG shell) with uniform 404 responses without exposing data, and block all 11 server event/competition create/modify HTTP endpoints with `404` (`not_found`) while keeping `GET /api/events/:code` and `GET /api/competitions/:code` open.

**Independent Test**: Request existing and missing `/e/:code` and `/c/:code` routes (identical 404 HTML, no title leak), call all 11 event/competition mutation endpoints (all 404 `not_found`), and call `GET /api/events/:code` and `GET /api/competitions/:code` on pre-existing records (200 OK).

- [X] T004 [P] [US2] Update `apps/web/app/routes/event.tsx` to import `eventsAndCompetitionsEnabled` (`FeatureFlag.eventsAndCompetitionsEnabled` in `data-model.md`) from `@ttscore/protocol/feature-flags`
- [X] T005 [P] [US2] Update `apps/web/app/routes/competition.tsx` to import `eventsAndCompetitionsEnabled` (`FeatureFlag.eventsAndCompetitionsEnabled` in `data-model.md`) from `@ttscore/protocol/feature-flags`
- [X] T006 [P] [US2] Update `apps/api/src/og/meta.ts` so `resolveRouteMeta` accepts optional `{ eventsAndCompetitionsEnabled?: boolean }` defaulting to `@ttscore/protocol/feature-flags` (`FeatureFlag.eventsAndCompetitionsEnabled` in `data-model.md`) and returns `notFoundMeta(pathname)` without DB queries for `/e/*` and `/c/*` when disabled
- [X] T007 [US2] Update `apps/api/src/og/shell.ts` so `createShellRenderer` accepts `eventsAndCompetitionsEnabled?: boolean` and passes it to `resolveRouteMeta`
- [X] T008 [US2] Update `apps/api/src/app.ts` to accept `eventsAndCompetitionsEnabled?: boolean` in `AppDeps` (defaulting to `@ttscore/protocol/feature-flags`, `FeatureFlag.eventsAndCompetitionsEnabled` in `data-model.md`), forward it to `createShellRenderer`, and add a pre-validation/pre-rate-limit middleware guard returning `ApiFailure("not_found", "API 경로를 찾을 수 없습니다.")` on all 11 event/competition write routes listed in `contracts/http-and-routes.md` while keeping `GET /api/events/:code` and `GET /api/competitions/:code` unguarded

---

## Phase 4: User Story 3 - 경기방은 그대로 쓴다 (Priority: P1) & User Story 4 - 기능 완성 후 한 번에 다시 연다 (Priority: P3)

**Goal**: Verify standalone and competition-owned rooms work unchanged while blocked, preserve existing event/competition regression coverage when re-enabled via the single setting, and verify full blocked vs enabled behavior automatically.

**Independent Test**: Run `node --test apps/api/test/wip-feature-gate.test.ts` and `pnpm test:api`.

- [X] T009 [P] [US4] Update `apps/api/test/competition-flow.test.ts` to pass `eventsAndCompetitionsEnabled: true` to `createTestContext` so existing end-to-end event/competition regression coverage verifies FR-008
- [X] T010 [P] [US4] Update `apps/api/test/public-api.test.ts` to pass `eventsAndCompetitionsEnabled: true` in event/competition write tests while keeping room tests on default configuration
- [X] T011 [P] [US4] Update `apps/api/test/middleware.test.ts` to pass `eventsAndCompetitionsEnabled: true` in the `PATCH /api/events/:code` rate-limit test
- [X] T012 [P] [US4] Update `apps/api/test/og-shell.test.ts` and `apps/realtime/test/{helpers,channels.test,presence-shutdown.test}.ts` to pass `eventsAndCompetitionsEnabled: true` in event/competition metadata and channel tests while keeping room-only tests on default configuration
- [X] T013 [US3] Create `apps/api/test/wip-feature-gate.test.ts` covering default blocked mode (all 11 write endpoints 404 `not_found` including invalid bodies, pre-existing `GET /api/events/:code` and `GET /api/competitions/:code` 200 OK, `/e/*` and `/c/*` existing vs missing identical 404 HTML without name leak, standalone room create/read and competition-owned room internal command execution working normally) and enabled-mode restoration (`eventsAndCompetitionsEnabled: true`)

---

## Phase 5: Polish & Cross-Cutting Verification

**Purpose**: Ensure formatting, architecture boundary tests, typechecking, full test suite, and production build all pass.

- [X] T014 Run Biome formatting check/fix if needed and run full repository verification (`pnpm verify`) confirming lint, typecheck, architecture boundaries, tests, and build pass with zero errors

## Dependencies & Execution Order

- **Phase 1 (T001–T002)** blocks all subsequent phases because `@ttscore/protocol/feature-flags` is imported by both `apps/web` and `apps/api`.
- **Phase 2 (T003)** and **Phase 3 (T004–T008)** can proceed in parallel after Phase 1; within Phase 3, T004/T005/T006 are parallelizable, then T007 depends on T006, and T008 depends on T007.
- **Phase 4 (T009–T013)** depends on T008 (`AppDeps.eventsAndCompetitionsEnabled`); T009–T012 are parallelizable across distinct test files.
- **Phase 5 (T014)** runs last after all edits are complete.
