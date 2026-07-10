<!-- BEGIN:nextjs-agent-rules -->
# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` before writing any code. Heed deprecation notices.
<!-- END:nextjs-agent-rules -->

## TTScore data consistency rule

- Room UI must be rendered from `RoomSnapshot` plus persisted live match drafts. Do not keep match scores, aggregate totals, or standings in socket-only state that disappears on refresh.
- Any user-visible match state update must follow the same path: persist to SQLite first, then broadcast the updated room/match state through Socket.IO, then let refresh reload the same state from SQLite.
- Derived values such as the round-robin matrix, set totals, and point differential must be calculated from the same effective match data that the current UI displays.

## Git workflow

- After completing future changes, commit them in appropriate, reviewable units.

## Local server workflow

- It is fine to start a local dev server while verifying work, but do not leave it running after the task is complete.
