# Data Model: 개발 중인 행사·대회 기능 접근 차단

**Feature**: `specs/001-block-wip-features/spec.md`
**Date**: 2026-12-09

## 개요

이번 기능은 SQLite 스키마나 기존 저장 데이터를 변경하지 않는다(FR-008, SC-005). 모든 기존 `events`, `event_access_codes`, `competitions`, `competition_access_codes`, `competition_nodes`, `competition_entries`, `rooms` 레코드는 그대로 보존된다.

## 설정 엔티티

### FeatureFlag: `eventsAndCompetitionsEnabled`

- **위치**: `packages/protocol/src/feature-flags.ts`
- **타입**: `boolean`
- **기본값(차단 상태)**: `false`
- **의미**:
  - `false`: 행사·대회 기능 차단 상태
    - 웹 홈 입구 비활성 표시(조작 불가)
    - 웹 `/e/:eventCode`, `/c/:competitionCode` 및 서버 HTML 셸 메타 404 처리
    - 서버 공개 HTTP 행사·대회 생성·수정 경로 404 거부
    - 서버 공개 HTTP 행사·대회 조회 경로(`GET /api/events/:code`, `GET /api/competitions/:code`) 유지
    - 경기방 생성·조회·실시간 동기화·대회 소속 경기방 내부 진행 유지
  - `true`: 행사·대회 기능 개방 상태(변경 전 동작 전체 복원)

## 상태 전이

| 상태 | 홈 입구 | `/e/*`, `/c/*` 화면 & HTML 셸 | `GET /api/events/:code`, `GET /api/competitions/:code` | 행사·대회 쓰기 HTTP API (11개) | 경기방(단독·대회 소속) |
|------|---------|------------------------------|--------------------------------------------------------|-------------------------------|-----------------------|
| `false` (기본) | 비활성 버튼 표시(`개발 중`) | 404 ('찾을 수 없음', DB 미조회) | 정상 조회(200 / 미존재 404) | 404 (`not_found`) | 정상 동작 |
| `true` (재개방) | 펼침 생성 양식 활성 | 정상 렌더링 및 OG 메타 | 정상 조회(200 / 미존재 404) | 정상 생성·수정 | 정상 동작 |

## 데이터 보존 불변식

- 차단 중 기존 행사·대회 테이블에 대한 쓰기/삭제/마이그레이션 없음.
- 대회에 속한 기존 경기방(`rooms.ownerCompetitionId IS NOT NULL`)은 경기방 링크(`/r/:code`)와 내부 커맨드 경로(`/internal/rooms/:roomId/commands`)에서 정상 동작한다.
