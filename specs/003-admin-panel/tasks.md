# Tasks: 운영자 관리 패널

**Input**: Design documents from `/specs/003-admin-panel/`
**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/admin-http.md, contracts/realtime-internal.md, quickstart.md

**Tests**: 보안 기능이고 plan·quickstart에 테스트 파일을 명시했으므로 스토리별 테스트 작업을 포함한다.

**Organization**: Tasks are grouped by user story to enable independent implementation and testing of each story.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependencies)
- **[Story]**: Which user story this task belongs to (US1–US4)
- Include exact file paths in descriptions

---

## Phase 1: Setup (Shared Contracts)

**Purpose**: 모든 스토리가 공유하는 전송 계약과 오류 코드를 정한다.

- [X] T001 Add `unauthorized` and `forbidden` to `errorCodes` in `packages/protocol/src/errors.ts`, and map them to 401 and 403 with default Korean messages in `apps/api/src/errors.ts`
- [X] T002 [P] Create `packages/protocol/src/http/admin.ts` with `adminResourceKindSchema` (`AdminResourceKind` in `data-model.md`), login body (token 1–512), session response (`expiresAt`), list query (`q`, `from`, `to`, `cursor`, `limit` per `contracts/admin-http.md`), `adminResourceItemSchema` (`AdminResourceItem.kind`, `.id`, `.name`, `.createdAt`, `.editCode`, `.viewCode`, `.used` in `data-model.md`), list response, delete response, `adminUsageBucketSchema` (`AdminUsageBucket.start`, `.created`, `.used` in `data-model.md`; additionally refine `used <= created`), `adminRealtimeSnapshotSchema` (`AdminRealtimeSnapshot.openRooms`, `.connections` in `data-model.md`) and stats response
- [X] T003 [P] Add `internalStatsResponseSchema` (reusing `AdminRealtimeSnapshot` fields from `data-model.md`) and `internalEvictResponseSchema` (`{ evicted: int >= 0 }`) to `packages/protocol/src/http/internal.ts`
- [X] T004 Add admin contract schema tests (valid/invalid kind, date format, limit bounds, `used <= created`) to `packages/protocol/test/http.test.ts`

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: 저장소 스키마와 관리 라우트 골격. 모든 스토리의 선행 조건이다.

**⚠️ CRITICAL**: No user story work can begin until this phase is complete

- [X] T005 Add `adminAuditLog` table (`admin_audit_log.id`, `.occurred_at`, `.action`, `.resource_kind`, `.resource_id`, `.resource_name`, `.client_key` in `data-model.md`, index `admin_audit_log_occurred`) and `rooms_admin_created(created_at, id)` index to `apps/api/src/db/schema.ts`, and register the table in `schema`
- [X] T006 Generate migration `apps/api/drizzle/0003_admin_panel.sql` with `pnpm --filter @ttscore/api db:generate` and commit the updated `apps/api/drizzle/meta/` journal and snapshot
- [X] T007 Create `apps/api/src/admin/routes.ts` exporting `createAdminRoutes(ctx)` that sets `Cache-Control: no-store` and `X-Robots-Tag: noindex, nofollow` on every `/api/admin/*` response, and mount it from `createApp` in `apps/api/src/app.ts` before the `/api/*` not-found fallback
- [X] T008 Add `/admin` route meta (status 200, `noindex: true`, title `관리 · TTScore`) to `resolveRouteMeta` in `apps/api/src/og/meta.ts`

**Checkpoint**: Foundation ready - user story implementation can now begin

---

## Phase 3: User Story 1 - 운영자만 패널에 들어간다 (Priority: P1) 🎯 MVP

**Goal**: `ADMIN_TOKEN` 로그인, 서버 세션, 잠금, Origin 검사로 관리 경로를 보호하고, `/admin`에서 로그인·로그아웃할 수 있다.

**Independent Test**: 세션 없이 모든 `/api/admin/*`가 401이고 데이터가 없다. 올바른 토큰으로 로그인하면 `GET /api/admin/session`이 200이다. 5회 실패 후 잠기고, 로그아웃·만료 후 다시 401이다.

### Tests for User Story 1

- [X] T009 [US1] Write `apps/api/test/admin-auth.test.ts` covering:
  - login success and failure
  - missing `ADMIN_TOKEN` rejects every login, including `INTERNAL_TOKEN`
  - 5 failures then 429 with `Retry-After`, lock expires after 15 minutes via injected clock
  - idle 1h and absolute 12h expiry
  - logout invalidates the session
  - cross-origin or missing `Origin` on POST/DELETE returns 403
  - every `/api/admin/*` route returns 401 without leaking data when no session
  - `no-store` and `X-Robots-Tag` headers present
  - cookie attributes in production vs development

### Implementation for User Story 1

- [X] T010 [P] [US1] Implement in-memory session store in `apps/api/src/admin/session.ts`:
  - store `AdminSession.key`, `.createdAt`, `.lastSeenAt` per `data-model.md`
  - 1h idle, 12h absolute, max 16 sessions, oldest evicted
  - random 32-byte base64url session id; only its sha256 is stored
  - cookie builder: `__Host-ttscore-admin` with `HttpOnly; Secure; SameSite=Strict; Path=/; Max-Age=43200` in production, `ttscore-admin` without `Secure` otherwise
  - injectable `now`
- [X] T011 [P] [US1] Implement login throttle in `apps/api/src/admin/login-throttle.ts`:
  - track `LoginThrottleEntry.failures` and `.lockedUntil` per `data-model.md`
  - 5 failures within 15 minutes lock that origin key for 15 minutes
  - attempts during a lock are rejected without verifying and are not counted
  - a successful login clears the entry
  - periodic sweep of expired entries
  - injectable `now`
- [X] T012 [P] [US1] Implement Origin guard middleware in `apps/api/src/admin/origin-guard.ts`: non-GET/HEAD requests require an `Origin` equal to `requestOrigin(request, trustProxy)` from `apps/api/src/origin.ts`, else 403 `forbidden`
- [X] T013 [US1] Implement session routes in `apps/api/src/admin/routes.ts`:
  - `POST /api/admin/session`: throttle check, then `tokensMatch` against `config.adminToken` only, no `INTERNAL_TOKEN` fallback
  - `GET /api/admin/session`
  - `DELETE /api/admin/session`
  - session-required middleware for all other `/api/admin/*` paths, applied after the Origin guard
  - structured login success/failure/lock logs with the origin key and without the token
  - pass `now` and session/throttle instances through `AppDeps` for tests
- [X] T014 [P] [US1] Create `apps/web/app/lib/admin-api-client.ts`:
  - `getSession`, `login`, `logout` using `fetch` with `credentials: "same-origin"`
  - validate responses with `@ttscore/protocol/http/admin` schemas
  - throw `ApiClientError` with status, so 401 is detectable
- [X] T015 [US1] Create `apps/web/app/features/admin/admin-login-form.tsx`: a single password-type token input, a submit button (primary), and an error line that distinguishes wrong token from rate limit (shows minutes from `Retry-After`)
- [X] T016 [US1] Create `apps/web/app/features/admin/admin-page.tsx`: check the session on mount; render the login form or the panel shell with a logout button; any 401 from later calls returns to the login form
- [X] T017 [US1] Create route `apps/web/app/routes/admin.tsx` rendering `AdminPage` with a `noindex` meta, and register `route("admin", "routes/admin.tsx")` in `apps/web/app/routes.ts`

**Checkpoint**: 인증만으로 `/admin` 로그인·로그아웃이 동작하고 관리 API가 보호된다.

---

## Phase 4: User Story 2 - 최근 방을 훑어보고 찾아 접근 코드를 확인한다 (Priority: P1)

**Goal**: 최신순 20개 목록, '더 보기', 이름·날짜 검색, 편집·보기 코드 복사와 링크.

**Independent Test**: 방 25개를 만든 뒤 첫 페이지가 최신 20개이고, `nextCursor`로 나머지 5개가 중복 없이 온다. 이름·날짜 검색이 맞게 걸리고, 대회 소속 방은 나오지 않는다.

### Tests for User Story 2

- [X] T018 [US2] Write list tests in `apps/api/test/admin-resources.test.ts`:
  - ordering by `(createdAt desc, id desc)` including same-ms ties
  - cursor continuity while rooms are inserted and deleted between pages
  - `q` substring match with `%`, `_`, `\` treated literally
  - KST `from`/`to` boundaries
  - `from > to` and bad cursor return 400
  - competition-owned rooms excluded
  - `used` true only with a completed or corrected match
  - unknown `kind` returns 404

### Implementation for User Story 2

- [X] T019 [P] [US2] Create `apps/api/src/admin/resources.ts`:
  - `AdminResourceAdapter` interface (`list`, `remove`, `usage`)
  - adapter table keyed by `AdminResourceKind` (`data-model.md`), with only `room` registered
  - opaque cursor encode/decode (base64url JSON of `createdAt` and `id`, max 200 chars, 400 on malformed)
- [X] T020 [P] [US2] Create `apps/api/src/admin/usage-buckets.ts` with KST helpers: `YYYY-MM-DD` to `[start, end)` ms range, day start, Monday week start, and bucket formatting (`AdminUsageBucket.start` in `data-model.md`)
- [X] T021 [US2] Implement `list` in `apps/api/src/admin/room-adapter.ts`:
  - keyset query on `rooms` with `owner_competition_id IS NULL`
  - escaped `LIKE` for `q`
  - KST date range filter
  - left joins for edit and view codes (`AdminResourceItem.editCode`, `.viewCode` in `data-model.md`)
  - `EXISTS` on matches with status `completed` or `corrected` for `AdminResourceItem.used` in `data-model.md`
  - fetch `limit + 1` rows to compute `nextCursor`
- [X] T022 [US2] Add `GET /api/admin/resources/:kind` to `apps/api/src/admin/routes.ts`: validate `kind` and the query with protocol schemas, then dispatch to the adapter
- [X] T023 [P] [US2] Add `listResources(kind, query, cursor)` to `apps/web/app/lib/admin-api-client.ts`
- [X] T024 [P] [US2] Create `apps/web/app/features/admin/admin-view-model.ts` (pure functions):
  - per-kind labels and share-link builder (`room` → `/r/{code}`)
  - KST date-time display for `createdAt`
  - search form to query conversion with trimming and empty-value removal
- [X] T025 [US2] Create `apps/web/app/features/admin/admin-resource-list.tsx`:
  - search form (name, from date, to date, submit, reset)
  - bordered list rows with name, created time, used badge (grayscale), and edit/view code copy buttons via `apps/web/app/lib/copy-text.ts` with copied feedback
  - empty-result line
  - '더 보기' button appending the next page
  - no horizontal scroll at 360px width
- [X] T026 [US2] Render `AdminResourceList` for kind `room` inside the panel in `apps/web/app/features/admin/admin-page.tsx`
- [X] T027 [P] [US2] Write `apps/web/test/admin-view-model.test.ts` for link building, date display, and query conversion

**Checkpoint**: 로그인 후 방을 찾아 접근 코드를 복사할 수 있다.

---

## Phase 5: User Story 3 - 방을 영구 삭제한다 (Priority: P2)

**Goal**: 확인 후 영구 삭제, 감사 기록, 접속자 즉시 종료(4004), 방 화면의 '찾을 수 없음' 전환.

**Independent Test**: 접속자가 있는 방을 삭제하면 감사 기록 1건이 남고, 관련 행이 모두 사라지며, 접속자 소켓이 4004로 닫힌다. 두 번째 삭제는 404이고 기록이 늘지 않는다.

### Tests for User Story 3

- [X] T028 [US3] Add delete tests to `apps/api/test/admin-resources.test.ts`:
  - all cascaded rows removed (members, matches, sets, live, codes, command log, bracket)
  - one audit row with the fields of `admin_audit_log` in `data-model.md`
  - repeated delete returns 404 without a new audit row
  - competition-owned room returns 404 and stays intact
  - evict client called once after commit; `disconnected` reflects its result
  - Origin guard enforced
- [X] T029 [P] [US3] Write `apps/realtime/test/admin-internal.test.ts` evict cases:
  - 401 without the internal token
  - 400 for a non-uuid id
  - members of the room are closed with 4004 "room deleted", and the actor is removed from the registry
  - other rooms are untouched
  - unknown room returns `evicted: 0`

### Implementation for User Story 3

- [X] T030 [P] [US3] Implement `apps/api/src/admin/audit.ts` `recordDeletion(tx, entry)` writing `admin_audit_log.occurred_at`, `.action`, `.resource_kind`, `.resource_id`, `.resource_name`, `.client_key` per `data-model.md`
- [X] T031 [US3] Implement `remove(id, clientKey)` in `apps/api/src/admin/room-adapter.ts`: in one transaction, select the room with `owner_competition_id IS NULL` (404 when missing), record the audit entry, then delete the `rooms` row and rely on existing cascades
- [X] T032 [P] [US3] Create `apps/api/src/admin/realtime-client.ts`:
  - `evictRoom(roomId)` with a 2s timeout and retries after 100/400ms, returning a boolean
  - `stats()` with a 2s timeout and no retry, returning the parsed snapshot or `null`
  - both use `REALTIME_INTERNAL_URL` and `INTERNAL_TOKEN`
  - export a noop client for when either value is missing
- [X] T033 [US3] Wire the realtime admin client: add `realtimeAdmin` to `AppDeps` and the context in `apps/api/src/app.ts`, and construct it in `apps/api/src/index.ts`
- [X] T034 [US3] Add `DELETE /api/admin/resources/:kind/:id` to `apps/api/src/admin/routes.ts`: adapter `remove`, then `evictRoom` after commit, responding `{ kind, id, disconnected }`
- [X] T035 [US3] Add `evict(roomId)` to `RoomActorRegistry` in `apps/realtime/src/room/registry.ts`: `abortPending`, `closeAll(4004, "room deleted")`, `dispose`, delete from the map, and return the closed member count
- [X] T036 [US3] Add the `POST /internal/rooms/:roomId/evict` handler to `handleHttp` in `apps/realtime/src/server.ts`: internal token auth, uuid validation with `resourceIdSchema`, respond `{ evicted }`
- [X] T037 [US3] Treat close code 4004 as terminal and pass the close code to `closed` in `apps/web/app/lib/realtime-socket.ts`; update the callers' `closed` signatures
- [X] T038 [US3] Add a `removed` flag to the room sync store in `apps/web/app/features/room/sync/room-sync-store.ts`, set it on code 4004 in `apps/web/app/features/room/sync/room-ws-client.ts`, and render the existing not-found view from the room layout when `removed` is true
- [X] T039 [P] [US3] Add `deleteResource(kind, id)` to `apps/web/app/lib/admin-api-client.ts`
- [X] T040 [US3] Create `apps/web/app/features/admin/admin-delete-dialog.tsx` using `apps/web/app/components/ui/dialog.tsx`:
  - show the room name and an irreversible-action warning
  - cancel and confirm buttons
  - on success, remove the row from the list and show a notice when `disconnected` is false
  - on 404, show "이미 없는 항목" and remove the row
- [X] T041 [US3] Add a delete button per row in `apps/web/app/features/admin/admin-resource-list.tsx` that opens `AdminDeleteDialog`

**Checkpoint**: 삭제 요청을 패널에서 처리할 수 있고 접속자도 즉시 정리된다.

---

## Phase 6: User Story 4 - 서비스 사용 현황을 숫자로 본다 (Priority: P3)

**Goal**: KST 최근 7일·8주 생성 수와 쓰인 수, 현재 열린 방·연결 수.

**Independent Test**: 고정 시각과 날짜별 방 데이터로 `GET /api/admin/stats`가 정확한 7개, 8개 구간을 돌려준다. realtime 실패 시 `realtime: null`이다.

### Tests for User Story 4

- [X] T042 [US4] Add stats tests to `apps/api/test/admin-resources.test.ts`:
  - KST day and Monday-week boundaries, including 23:59/00:00 KST around UTC midnight
  - zero buckets included
  - used counts and competition rooms excluded
  - `realtime` passes through the fake client and becomes `null` on failure
- [X] T043 [P] [US4] Add `/internal/stats` cases to `apps/realtime/test/admin-internal.test.ts`: 401 without token; `openRooms` and `connections` match actual connected room sockets (`AdminRealtimeSnapshot` in `data-model.md`)

### Implementation for User Story 4

- [X] T044 [US4] Implement `usage(now)` in `apps/api/src/admin/room-adapter.ts`: one query for non-competition rooms created since the earliest bucket start, with a `used` flag, bucketed with `usage-buckets.ts` into 7 daily and 8 weekly `AdminUsageBucket` entries
- [X] T045 [US4] Add `GET /api/admin/stats` to `apps/api/src/admin/routes.ts`, combining adapter usage per registered kind with `realtimeAdmin.stats()`
- [X] T046 [US4] Add `stats()` to `RoomActorRegistry` in `apps/realtime/src/room/registry.ts` (count actors with members > 0 and sum members), and add the `GET /internal/stats` handler with internal token auth to `apps/realtime/src/server.ts`
- [X] T047 [P] [US4] Add `getStats()` to `apps/web/app/lib/admin-api-client.ts`
- [X] T048 [US4] Create `apps/web/app/features/admin/admin-usage.tsx`: the realtime line (open rooms, connections, or "확인할 수 없음") and two compact tables (daily, weekly) with columns 구간 / 생성 / 사용, using tabular numbers and no charts
- [X] T049 [US4] Render `AdminUsage` above the list in `apps/web/app/features/admin/admin-page.tsx`, and refresh it after a delete

**Checkpoint**: 모든 스토리가 독립적으로 동작한다.

---

## Phase 7: Polish & Cross-Cutting Concerns

- [X] T050 [P] Document in `docs/deployment.md` that `ADMIN_TOKEN` is the admin panel login secret at `/admin`, and that replacing it requires an api restart, which also ends existing sessions
- [X] T051 [P] Add the admin API path and the realtime internal `stats`/`evict` endpoints to `docs/architecture.md`
- [X] T052 Confirm `tests/architecture/architecture-boundaries.test.ts` still passes with the new files; `apps/web` must import only protocol schemas, not `apps/api`
- [X] T053 Run `pnpm verify` from the repository root and fix lint, type, test, and build failures
- [X] T054 Run the manual scenarios in `specs/003-admin-panel/quickstart.md` against `pnpm dev` with an `ADMIN_TOKEN`, including the 360px width check, then stop all dev servers

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: 의존 없음.
- **Foundational (Phase 2)**: Setup 이후. 모든 스토리를 막는다.
- **US1 (Phase 3)**: Foundational 이후. US2–US4의 API는 세션 미들웨어에 기대므로 US1이 먼저다.
- **US2–US4 (Phase 4–6)**: US1 이후 서로 독립이다.
  - US3의 목록 삭제 버튼(T041)은 US2의 목록 컴포넌트(T025)에 기대지만, API·realtime 부분은 독립이다.
  - US4의 패널 배치(T049)는 T016의 패널 셸에 기댄다.
- **Polish (Phase 7)**: 모든 스토리 이후.

### Within Each User Story

- 테스트를 먼저 쓰고 실패를 확인한 뒤 구현한다.
- api 모듈 → api 라우트 → 웹 클라이언트 → 웹 화면 순서다.

### Parallel Opportunities

- Phase 1: T002, T003은 서로 다른 파일이다.
- US1: T010, T011, T012, T014는 서로 다른 파일이라 병렬로 할 수 있다.
- US2: T019, T020, T023, T024, T027은 병렬로 할 수 있다.
- US3: T029, T030, T032, T039는 병렬로 할 수 있다. realtime 작업(T035, T036)은 api 작업과 병렬이다.
- US4: T043, T047은 병렬로 할 수 있다.

## Parallel Example: User Story 1

```text
T010 apps/api/src/admin/session.ts
T011 apps/api/src/admin/login-throttle.ts
T012 apps/api/src/admin/origin-guard.ts
T014 apps/web/app/lib/admin-api-client.ts
```

## Implementation Strategy

### MVP First

1. Phase 1–2를 마친다.
2. US1(인증)과 US2(목록·코드 확인)를 마친다. 가장 잦은 운영 요청인 "코드를 잃어버렸다"를 처리할 수 있다.
3. 이 시점에서 `pnpm verify`와 quickstart 1–5단계로 검증한다.

### Incremental Delivery

1. 다음 단계는 US3(삭제)다. 되돌릴 수 없는 동작이므로 감사 기록과 4004 종료를 함께 넣는다.
2. 마지막으로 US4(사용 현황)를 넣는다.
3. Polish 단계에서 문서와 전체 검증을 마친다.

## Phase 8: Convergence

- [X] T055 Verify the `/admin` screens in a browser (login, usage tables, search, link copy, delete dialog, logout) and confirm no horizontal scroll at 360px width per FR-026
- [X] T056 Record in `specs/003-admin-panel/research.md` and `specs/003-admin-panel/quickstart.md` why the dev proxy for `/api` in `scripts/dev.mjs` and `apps/web/vite.config.ts` keeps the Host header (`changeOrigin: false`), so the admin Origin check matches the browser origin as Caddy does in production per plan: R4 Origin check (unrequested)

## Phase 9: 비밀번호 + TOTP 인증으로 전환

**Goal**: `ADMIN_TOKEN`은 첫 설정에만 쓰고, 이후 로그인은 비밀번호(scrypt)와 TOTP로 한다. 토큰을 바꿔 배포하면 자격 정보를 초기화한다(US1, FR-001–FR-010, research R1, R14–R18).

**Independent Test**: 새 DB에서 토큰으로 첫 설정을 마치고, 로그아웃 후 비밀번호 + 코드로만 로그인되며, 토큰을 바꿔 api를 다시 만들면 첫 설정 상태로 돌아오면 통과다.

### Tests

- [X] T057 [P] [US1] Add `apps/api/test/admin-crypto.test.ts`: TOTP RFC 6238 SHA-1 test vectors, ±1 step window and replay rejection, base32 round trip, scrypt hash format and verify, wrong password, AES-GCM round trip and wrong-key failure, verification limiter rejecting overflow
- [X] T058 [US1] Rewrite `apps/api/test/admin-auth.test.ts` for setup start/complete, password + code login, generic 401, replayed code, token inert after setup, token change reset with audit row, missing `ADMIN_TOKEN` keeps credentials and reports `disabled`, password change revoking other sessions, TOTP re-enroll, lockout across auth failures, and the existing session/Origin/header checks
- [X] T059 [US1] Update `apps/api/test/admin-resources.test.ts` and `apps/api/test/db.test.ts` to log in through setup and to expect the `admin_credentials` table
- [X] T060 [P] [US1] Update `packages/protocol/test/http.test.ts` for the session state, setup, login, password change, and re-enroll schemas

### Implementation

- [X] T061 [US1] Replace the token login schema in `packages/protocol/src/http/admin.ts` with session state, enrollment, setup, login, password change, and re-enroll schemas
- [X] T062 [US1] Add `admin_credentials` and widen `admin_audit_log` actions with nullable resource fields in `apps/api/src/db/schema.ts`; regenerate `apps/api/drizzle/0003_admin_panel.sql` and its snapshot
- [X] T063 [P] [US1] Add `apps/api/src/admin/totp.ts`, `apps/api/src/admin/password.ts` (scrypt with a 2-concurrent, 8-queued limiter), and `apps/api/src/admin/secret-box.ts` (HKDF key from `ADMIN_TOKEN`, AES-256-GCM)
- [X] T064 [US1] Add `apps/api/src/admin/credentials.ts` (read, create, update, startup fingerprint check and reset) and `apps/api/src/admin/enrollment.ts` (10-minute tickets, max 8); extend `apps/api/src/admin/audit.ts` with credential events
- [X] T065 [US1] Rework `apps/api/src/admin/routes.ts` for the endpoints in `contracts/admin-http.md`; add `revokeAll` to `apps/api/src/admin/session.ts` and a 10,000-entry cap to `apps/api/src/admin/login-throttle.ts`
- [X] T066 [US1] Update `apps/web/app/lib/admin-api-client.ts` for the new endpoints
- [X] T067 [US1] Add `qrcode` to `apps/web`; build `admin-setup-form.tsx`, `admin-enrollment.tsx`, the password + code `admin-login-form.tsx`, and `admin-credentials.tsx`; branch `admin-page.tsx` on `setup`, `login`, `disabled`, and `authenticated`
- [X] T068 [P] [US1] Update `docs/deployment.md` and `docs/architecture.md`: the token only opens first setup and encrypts the TOTP secret, and changing it resets admin credentials, so it must not change by accident
- [X] T069 [US1] Run `pnpm verify` and fix failures

## Phase 10: 화면 다듬기와 비밀번호 규칙 제거

**Goal**: 운영자 피드백을 반영한다. 비밀번호는 유지하되 길이 규칙을 없애고, 휴대폰 정렬, 사용 현황 요약, 접힌 검색을 맞춘다(FR-001a, FR-014, FR-022, FR-026).

- [X] T070 [US1] Drop the 12-character minimum from `adminNewPasswordSchema` in `packages/protocol/src/http/admin.ts` and from the setup and password-change forms; keep the confirmation match and the 256-character cap
- [X] T071 [US1] Let the anonymous admin screens in `apps/web/app/features/admin/admin-page.tsx` use the full width below 620px like the home page, so the token form is not off-center on wide phones
- [X] T072 [US4] Summarize usage in `apps/web/app/features/admin/admin-usage.tsx` as three rows (today, last 7 days, last 8 weeks) via `summarizeUsage` in `admin-view-model.ts`
- [X] T073 [US2] Collapse the search form in `apps/web/app/features/admin/admin-resource-list.tsx` behind a toggle; closing it clears the filter and returns to the recent list
- [X] T074 Run `pnpm verify` and check the admin screens at phone widths in a browser

## Phase 11: 경기방 목록을 디자인 원칙에 맞추기

**Goal**: 행마다 테두리 단추 세 개가 반복되던 목록을 다른 화면의 평면 목록과 같게 줄인다. 방 이름이 곧 방으로 들어가는 링크라서 링크 복사 단추는 두지 않는다(FR-015, FR-026).

- [X] T075 [US2] In `apps/web/app/features/admin/admin-resource-list.tsx`, make the room name a link to its edit path (`adminResourcePath`) and keep only an icon delete button per row; drop the copy buttons
- [X] T076 [US2] Drop the rounded box around the list and use the top and bottom rules other screens use for lists
- [X] T077 Run `pnpm verify` and check the list at phone widths in a browser
