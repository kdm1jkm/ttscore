# TTScore Refactor Handoff

## Active Goal

`[$ponytail](C:\Users\kdm1j\.agents\skills\ponytail\SKILL.md) 전체 코드베이스를, SOLID에 맞춰서 리팩터링해.`

Status: active, not complete. Stop work here per user request.

## Current State

- Working tree was clean before this file was added.
- Latest commit before this handoff: `c4c67370 Inline room sort switcher state`.
- Recent pattern: reduce unnecessary public APIs, one-off helper files, and tests that only verify implementation details. Prefer private helpers colocated with their single caller.
- Do not mark the goal complete yet. There has not been a full completion audit of the whole codebase.

## Standing Instructions

- Read `C:\Users\kdm1j\.agents\skills\ponytail\SKILL.md` before continuing.
- Keep changes small and verified.
- Use `apply_patch` for edits.
- Use `rg` for search.
- Do not revert user changes.
- After meaningful edits, run:
  - `pnpm lint`
  - `pnpm test`
  - `pnpm build`
- In this environment, `pnpm build` inside the sandbox usually fails with:
  `EPERM: operation not permitted, open ... @swc\helpers\cjs\_interop_require_default.cjs`
  Run the same command with escalation to get the real build result.
- Commit appropriately after verified changes.

## Recent Completed Commits

- `c4c67370 Inline room sort switcher state`
- `e77fefa8 Inline run control state`
- `1728cab7 Inline participant control state`
- `d43b1d27 Inline match input swap key`
- `28733058 Hide room view preference helpers`
- `7f1f2ef8 Hide scheduled matches helper`
- `9ba887ae Hide display name message helper`
- `a2cf3442 Hide room name fallback helper`
- `aca066f0 Hide zero based index helper`
- `8f4e655a Hide member move swap helper`
- `b4683aea Inline room settings form data`
- `4b814350 Clarify standings record ordering`

## Good Next Candidates

Inspect before editing. Only change if the helper is truly single-caller or implementation-only.

- `src/app/r/[roomCode]/room-matrix-layout.ts`
  - Candidate: inline `matrixTableSize` into `room-matrix-view-data.ts` and `matrixTableStyle` into `room-matrix.tsx`.
  - `tests/room-matrix-view-data.test.ts` already verifies table size for one case.
  - If doing this, delete `tests/room-matrix-layout.test.ts`.
  - A previous patch attempt failed only because the target anchor in `room-matrix.tsx` did not match; no files were changed.
- `src/app/r/[roomCode]/room-phase.ts`
  - Used by `room-client.tsx` and `room-controls.tsx`; may or may not be worth keeping.
- `src/server/room-match-draft-snapshot.ts`
  - `createPersistedMatchDraftSnapshot` looks internal, but it protects malformed persisted rows. Be careful before hiding/removing direct tests.

## Likely Keep

These look like real boundaries or useful shared pure domain code:

- `src/server/origin.ts`
- `src/server/realtime-auth.ts`
- `src/server/database-path.ts`
- `src/server/csp.ts`
- `src/server/rate-limit-key.ts`
- `src/server/ids.ts`
- tournament scoring/window/standings helpers
- room action form readers
- room match display/matrix aggregate helpers used by multiple UI pieces

## Data Consistency Rule

Preserve the repo invariant from `AGENTS.md`:

- Room UI must render from `RoomSnapshot` plus persisted live match drafts.
- Any user-visible match state update must persist to SQLite first, then broadcast, then refresh must reload the same state from SQLite.
- Derived values must come from the same effective match data displayed in the UI.

## Stop Point

User requested: "네가 진행 주인 목표/체크리스트 등 생각을 모두 별도 파일로 정리하고, 작업을 멈춰. 새 세션에서 돌릴 수 있도록."

No further refactor work should be done in this session unless the user explicitly resumes.
