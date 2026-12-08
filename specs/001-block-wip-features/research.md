# Research: 개발 중인 행사·대회 기능 접근 차단

**Feature**: `specs/001-block-wip-features/spec.md`
**Date**: 2026-12-09

## 1. 단일 차단 설정 배치 위치 (FR-007, SC-004)

- **Decision**: `packages/protocol/src/feature-flags.ts`에 `export const eventsAndCompetitionsEnabled = false;`를 단일 진실 원천(Single Source of Truth)으로 정의하고, `apps/web`과 `apps/api`가 모두 `@ttscore/protocol/feature-flags`를 import해 사용한다. 기존 `apps/web/app/lib/feature-flags.ts`는 삭제한다.
- **Rationale**:
  - `AGENTS.md` 및 `tests/architecture/architecture-boundaries.test.ts`는 `apps/web`이 `apps/api`의 런타임 코드를 직접 import하는 것을 금지한다(`@ttscore/api/app-type` 타입 전용 import만 허용).
  - 반면 `packages/protocol`은 프레임워크·저장소 비의존 공유 패키지이며(`exports: { "./*": "./src/*.ts" }`), `apps/web`과 `apps/api` 모두 이미 `@ttscore/protocol/*` 런타임 모듈을 참조한다.
  - 상수 하나를 `packages/protocol/src/feature-flags.ts`에 두면 웹 화면(홈 입구, `/e/*`, `/c/*`)과 서버(공개 HTTP 쓰기 경로, OG HTML 셸 메타)가 단 1곳의 설정 변경으로 동시에 열리고 닫힌다(SC-004).
- **Alternatives considered**:
  - `apps/web`과 `apps/api`에 각자 플래그를 두는 방식: 재개방 시 2곳을 수정해야 하므로 FR-007·SC-004 위반.
  - `packages/domain`에 두는 방식: 기능 노출 제어는 탁구 경기 규칙(도메인 로직)이 아니라 앱 경계 계약에 가까워 `packages/protocol`이 더 적합하다.

## 2. 서버 행사·대회 생성·수정 요청 차단 방식 (FR-009, SC-006)

- **Decision**: `apps/api/src/app.ts`의 `AppDeps`에 선택적 `eventsAndCompetitionsEnabled?: boolean` 옵션(기본값: `@ttscore/protocol/feature-flags`의 `eventsAndCompetitionsEnabled`)을 추가하고, `createPublicRoutes(ctx)`의 행사·대회 생성·수정 11개 엔드포인트에 선행 미들웨어 가드를 적용해 차단 시 `new ApiFailure("not_found", "API 경로를 찾을 수 없습니다.")`(HTTP 404, `error.code === "not_found"`)를 던진다.
- **Rationale**:
  - `limiter.middleware(...)`와 `json(...)` 검증보다 앞에 가드를 두면 잘못된 요청 본문이 와도 rate-limit을 소모하거나 400 validation 오류를 내지 않고 없는 `/api/*` 경로(`app.all("/api/*", ...)`)와 동일한 404 `not_found` 응답을 반환한다.
  - `GET /api/events/:code`와 `GET /api/competitions/:code`에는 가드를 붙이지 않아 기존 조회 요청은 유지된다(FR-009).
  - `/internal/*` 및 `rooms` 서비스 내부의 `competitions.advanceCompetition` 호출 경로는 건드리지 않으므로, 대회 소속 경기방의 진행·결과 입력·자동 진출이 차단 때문에 깨지지 않는다(FR-006, Edge Case).
  - Hono `MiddlewareHandler`로 구현하면 `PublicApiType` RPC 타입 추론이 그대로 유지된다.
  - `AppDeps`에 선택적 주입 옵션을 두면 기본값(`false`)으로 차단 동작을 검증하는 동시에, 기존 행사·대회 통합 테스트는 `{ eventsAndCompetitionsEnabled: true }`로 유지해 FR-008(기존 기능 보존·재개방 시 복원)을 회귀 검증할 수 있다.
- **Alternatives considered**:
  - 서비스 계층(`events/service.ts`, `competitions/service.ts`)에서 차단하는 방식: 대회 소속 경기방의 내부 `advanceCompetition` 호출과 충돌 위험이 있고, HTTP 경계 밖으로 차단 책임이 번진다.
  - 라우트 등록 자체를 조건부 분기하는 방식: `createPublicRoutes`의 Hono 체인 반환 타입(`PublicApiType`)이 유니언으로 깨져 웹의 Hono RPC 타입이 손상된다.

## 3. 서버 HTML 셸(OG 메타데이터) 차단 일관성 (FR-004, FR-005, SC-002)

- **Decision**: `apps/api/src/og/meta.ts`의 `resolveRouteMeta`와 `apps/api/src/og/shell.ts`의 `createShellRenderer`에 `eventsAndCompetitionsEnabled` 옵션(기본값: `@ttscore/protocol/feature-flags`)을 전달해, 차단 상태에서는 `/e/:code`와 `/c/:code` 요청 시 DB를 조회하지 않고 즉시 `notFoundMeta(pathname)`(HTTP 404, `noindex,nofollow`)를 반환한다.
- **Rationale**:
  - 웹 SPA의 `clientLoader`만 404를 던지면, 서버가 초기 HTML을 내려줄 때 `resolveRouteMeta`가 DB에서 실제 행사·대회 이름을 조회해 `<title>`, `og:title`에 노출하고 HTTP 200을 응답하게 된다.
  - 이는 "행사·대회 정보를 불러오지 않고 기존 '찾을 수 없음' 화면을 보여야 한다"(FR-004) 및 "존재하는 주소와 존재하지 않는 주소에 같은 결과"(FR-005)를 위반한다.
  - `resolveRouteMeta`에서 차단 시 조기 반환하면 초기 문서 응답 상태 코드(404), 메타데이터, SPA 셸이 존재하는 코드와 존재하지 않는 코드 모두에서 완전히 동일해진다.
- **Alternatives considered**:
  - 웹 클라이언트 라우트에서만 차단: 서버 초기 응답에서 HTTP 200과 행사·대회 이름 메타데이터가 유출되므로 기각.

## 4. 홈 화면 비활성 입구 접근성 (FR-001, FR-002, FR-003)

- **Decision**: `apps/web/app/features/home/resource-launcher.tsx`의 `DisabledResourceLauncher`를 일반 `<div>`의 `aria-disabled="true"` 대신 네이티브 `<button type="button" disabled>`로 렌더링한다.
- **Rationale**:
  - WAI-ARIA 1.2에서 `generic` 역할(`<div>`)의 `aria-disabled`는 보조기기에 일관되게 전달되지 않거나 무시된다.
  - 네이티브 `<button type="button" disabled>`는 마우스·터치·키보드 활성화가 원천 차단되고(FR-002), 보조기기에 비활성 컨트롤 상태가 표준 방식으로 전달된다(FR-003).
- **Alternatives considered**:
  - `<div aria-disabled="true">`: 의미 역할이 없어 보조기기 전달이 불완전하므로 기각.
  - 홈 화면에서 항목 자체 제거: spec FR-001 및 Assumptions에서 '개발 중' 비활성 표시 유지를 명시했으므로 기각.
