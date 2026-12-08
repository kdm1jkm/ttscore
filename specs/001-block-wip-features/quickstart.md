# Quickstart & Validation Guide: 개발 중인 행사·대회 기능 접근 차단

**Feature**: `specs/001-block-wip-features/spec.md`
**Contracts**: [contracts/http-and-routes.md](contracts/http-and-routes.md)

## 사전 조건

- Node.js 24+, pnpm 11.7.0
- 루트에서 의존성 설치 완료 (`pnpm install --frozen-lockfile`)

## 1. 자동화 검증 실행

```bash
# 1) API 차단 게이트 테스트 (차단 상태 기본값 + 조회 유지 + OG 404 + 대회 소속 경기방 정상 + 재개방 복원)
node --test apps/api/test/wip-feature-gate.test.ts

# 2) 기존 API 전체 테스트 (재개방 상태 회귀 검증 포함)
pnpm test:api

# 3) 계층 경계 검증 (@ttscore/protocol/feature-flags 공유 규칙)
node --test tests/architecture/architecture-boundaries.test.ts

# 4) 저장소 전체 검증 (lint, typecheck, test, build)
pnpm verify
```

## 2. 검증 시나리오 체크리스트

1. **홈 입구 차단 (US1, FR-001~003, SC-001)**:
   - 홈 화면(`/`)에서 `행사·대회 만들기 · 개발 중` 버튼이 비활성(`disabled`) 상태로 표시되며 클릭·키보드 입력으로 생성 양식이 열리지 않는다.
2. **직접 주소 접근 차단 (US2, FR-004~005, SC-002)**:
   - 존재하는 코드와 존재하지 않는 코드로 `/e/:code`, `/c/:code`에 접속하면 서버 HTML 응답이 모두 HTTP 404 + `notFoundMeta`를 반환하고, 웹 라우트도 API를 호출하지 않고 '찾을 수 없음' 화면을 표시한다.
3. **서버 쓰기 차단 및 조회 유지 (FR-009, SC-005~006)**:
   - 차단 대상 11개 엔드포인트(`POST/PATCH/PUT /api/events*`, `/api/competitions*`)가 모두 HTTP 404(`error.code === "not_found"`)를 반환한다.
   - 사전에 저장된 행사·대회 데이터는 `GET /api/events/:code`, `GET /api/competitions/:code`로 정상(HTTP 200) 조회된다.
4. **경기방 무영향 (US3, FR-006, SC-003)**:
   - 단독 경기방 생성·조회 및 대회 소속 경기방의 내부 커맨드 처리가 차단 상태에서도 정상 완료된다.
5. **단일 설정 재개방 (US4, FR-007~008, SC-004)**:
   - `packages/protocol/src/feature-flags.ts`의 `eventsAndCompetitionsEnabled`를 `true`로 바꾸면 홈 입구, `/e/*`, `/c/*`, OG 메타, 서버 11개 쓰기 엔드포인트가 모두 변경 전 동작으로 복원된다.
