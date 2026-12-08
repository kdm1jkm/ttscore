# Interface Contracts: 개발 중인 행사·대회 기능 접근 차단

**Feature**: `specs/001-block-wip-features/spec.md`
**Date**: 2026-12-09

## 1. 공유 설정 계약 (`@ttscore/protocol/feature-flags`)

```ts
export const eventsAndCompetitionsEnabled: boolean = false;
```

- `apps/web`과 `apps/api`가 동일한 상수를 참조한다.
- `apps/api`의 `createApp(deps)`는 테스트·재개방 검증을 위해 `deps.eventsAndCompetitionsEnabled?: boolean`(기본값 `eventsAndCompetitionsEnabled`)을 수용한다.

## 2. 웹 UI 및 라우트 계약 (`apps/web`)

| 대상 | `eventsAndCompetitionsEnabled === false` | `eventsAndCompetitionsEnabled === true` |
|------|------------------------------------------|-----------------------------------------|
| 홈 `ResourceLauncher` | `<button type="button" disabled>`로 `행사·대회 만들기` + `개발 중` 표시. 생성 양식 DOM 미렌더링. | `<details>` 펼침 양식(`행사 만들기`, `대회 만들기`) 렌더링. |
| `/e/:eventCode` (`clientLoader`) | API 미호출, 즉시 `Response(null, { status: 404 })` → `RouteErrorView(notFound)` | `getEvent` 호출 후 `EventConsole` 렌더링 |
| `/c/:competitionCode` (`clientLoader`) | API 미호출, 즉시 `Response(null, { status: 404 })` → `RouteErrorView(notFound)` | `getCompetition` 호출 후 `CompetitionConsole` 렌더링 |
| `/`, `/create`, `/r/:roomCode/*` | 변경 없음 | 변경 없음 |

## 3. 서버 HTML 셸 메타 계약 (`apps/api/src/og/meta.ts`)

| 경로 | `eventsAndCompetitionsEnabled === false` | `eventsAndCompetitionsEnabled === true` |
|------|------------------------------------------|-----------------------------------------|
| `GET /e/:code` (존재/미존재 모두) | HTTP `404`, `notFoundMeta(pathname)`, DB 미조회, `noindex,nofollow` | 존재 시 HTTP `200` + 행사 메타, 미존재 시 `404` |
| `GET /c/:code` (존재/미존재 모두) | HTTP `404`, `notFoundMeta(pathname)`, DB 미조회, `noindex,nofollow` | 존재 시 HTTP `200` + 대회 메타, 미존재 시 `404` |
| `GET /`, `GET /create`, `GET /r/:code*` | 변경 없음 | 변경 없음 |

## 4. 서버 공개 HTTP API 계약 (`apps/api/src/app.ts`)

### 차단 대상 쓰기 엔드포인트 (총 11개)

`eventsAndCompetitionsEnabled === false`일 때 rate-limit 및 본문 검증 이전에 아래 응답으로 거부한다.

- **HTTP Status**: `404`
- **Response Body** (`ApiError`):
  ```json
  {
    "error": {
      "code": "not_found",
      "message": "API 경로를 찾을 수 없습니다."
    }
  }
  ```

대상 경로 목록:
1. `POST /api/events`
2. `PATCH /api/events/:code`
3. `POST /api/events/:code/competitions`
4. `POST /api/events/:code/competitions/reorder`
5. `POST /api/competitions`
6. `PATCH /api/competitions/:code`
7. `PUT /api/competitions/:code/dsl`
8. `POST /api/competitions/:code/dsl/compile`
9. `PUT /api/competitions/:code/entries`
10. `POST /api/competitions/:code/start`
11. `POST /api/competitions/:code/nodes/:nodeKey/advance`

### 유지 대상 엔드포인트

- `GET /api/events/:code` — 기존 행사 조회 유지
- `GET /api/competitions/:code` — 기존 대회 조회 유지
- `POST /api/rooms`, `GET /api/rooms/:code` — 경기방 생성·조회 유지
- `/internal/*` — 실시간 서버 연동 및 대회 소속 경기방 커맨드 실행 유지
- `GET /health` — 헬스체크 유지
