<!-- BEGIN:nextjs-agent-rules -->
# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` before writing any code. Heed deprecation notices.
<!-- END:nextjs-agent-rules -->

## TTScore data consistency rule

- Room UI must be rendered from `RoomSnapshot` plus persisted live match drafts. Do not keep match scores, aggregate totals, or standings in socket-only state that disappears on refresh.
- Any user-visible match state update must follow the same path: persist to SQLite first, then broadcast the updated room/match state through Socket.IO, then let refresh reload the same state from SQLite.
- Derived values such as the round-robin matrix, set totals, and point differential must be calculated from the same effective match data that the current UI displays.

## Refactor progress notes

- Current refactor direction: keep changes small, prefer private colocated helpers for one-off behavior, and remove tests that only lock implementation details.
- Recent completed work:
  - Inline match row tone.
  - Inline room phase checks.
  - Inline matrix layout helpers.
  - Inline room sort, run control, participant control, and match input swap state.
  - Hide implementation-only room helpers for view preferences, scheduled matches, display names, room names, indexing, and member swaps.
- Good next candidates to inspect before editing:
  - `src/server/room-match-draft-snapshot.ts`: `createPersistedMatchDraftSnapshot` looks internal, but it protects malformed persisted rows. Be careful before hiding or removing direct tests.
- Likely stable boundaries worth keeping:
  - `src/server/origin.ts`
  - `src/server/realtime-auth.ts`
  - `src/server/database-path.ts`
  - `src/server/csp.ts`
  - `src/server/rate-limit-key.ts`
  - `src/server/ids.ts`
  - tournament scoring, window, and standings helpers
  - room action form readers
  - room match display and matrix aggregate helpers used by multiple UI pieces
