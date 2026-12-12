# Implementation Plan: 운영자 관리 패널

**Branch**: `feat/add-admin-panel` | **Date**: 2026-12-12 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `/specs/003-admin-panel/spec.md`

## Summary

공개 도메인에 운영자 전용 관리 화면(`/admin`)과 관리 API(`/api/admin/*`)를 추가한다.

- **인증**: 비밀번호(scrypt 해시)와 TOTP 코드로 로그인한다. `ADMIN_TOKEN`은 자격 정보가 없을 때 관리 화면에서 첫 설정(비밀번호와 인증 앱 등록)을 여는 데만 쓰고, 토큰을 바꿔 배포하면 자격 정보를 초기화한다. api 메모리에 서버 측 세션을 두고 `__Host-` 쿠키(`HttpOnly`, `Secure`, `SameSite=Strict`)로 유지한다. 요청 출처별 실패 잠금, Origin 검사, `no-store`, `noindex`를 적용한다.
- **경기방 관리**: 목록(키셋 페이지 넘김, 이름·날짜 검색, 접근 코드, 쓰임 여부), 영구 삭제(감사 기록, 실시간 연결 4004 종료), 사용 현황(KST 일별 7개, 주별 8개, 실시간 숫자)을 제공한다.
- **확장 구조**: 관리 대상은 `kind`로 일반화한다. 경로 `/api/admin/resources/:kind`, api 어댑터 표, 감사 기록의 `resource_kind`가 이를 받친다. 이번에 등록하는 종류는 `room`뿐이다.
- **실시간 연동**: realtime에 내부 엔드포인트 `GET /internal/stats`와 `POST /internal/rooms/:roomId/evict`를 더한다.

## Technical Context

**Language/Version**: TypeScript 5.9.3 on Node.js 24+ (ESM, pnpm 11.7.0)

**Primary Dependencies**: Hono (api), `ws` + node:http (realtime), React Router v7 SPA + React 19 + Tailwind CSS + Radix (web), Drizzle ORM + better-sqlite3, Zod v4 (`@ttscore/protocol`), Biome 2.2.0. 새 의존성은 web의 `qrcode`(등록 QR을 화면 안에서 그림) 하나다. 비밀번호 해시, TOTP, 암호화는 Node 내장 `crypto`를 쓴다.

**Storage**: SQLite. 마이그레이션 `0003`으로 `admin_credentials`·`admin_audit_log` 테이블과 `rooms_admin_created` 인덱스를 추가한다. 세션, 로그인 실패 기록, 등록 대기 티켓은 api 프로세스 메모리에 둔다.

**Testing**: Node.js 내장 test runner(`node --test`)를 쓴다. api는 `app.request`, realtime은 실제 서버 listen 후 HTTP·WebSocket으로 검증한다. 최종 게이트는 `pnpm verify`다.

**Target Platform**: Linux 컨테이너(Coolify, Docker Compose) + 휴대폰·데스크톱 최신 브라우저

**Project Type**: TypeScript 모노레포 웹 서비스(`packages/domain`, `packages/protocol`, `apps/api`, `apps/realtime`, `apps/web`)

**Performance Goals**:
- 목록 한 페이지와 통계 응답은 수천 개 방 규모에서 체감 지연 없이(1초 이내) 끝난다.
- 실시간 질의는 2초 제한이고, 실패해도 나머지 응답을 막지 않는다.
- 비밀번호 검증(scrypt)은 동시에 2개까지만 계산한다.

**Constraints**:
- `AGENTS.md` 계층 경계를 지킨다. protocol은 프레임워크·저장소에 의존하지 않고, web은 api를 타입으로만 참조한다.
- api와 realtime은 단일 인스턴스를 전제한다.
- 관리 기능은 기존 공개 API·경기방 동작을 바꾸지 않는다(SC-009).
- UI는 회색조, 평면 레이아웃, 8px 그리드를 따른다.

**Scale/Scope**:
- 운영자 1명, 동시 세션 최대 16개.
- api 엔드포인트 11개, realtime 내부 엔드포인트 2개, 웹 라우트 1개, 마이그레이션 1개.

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

`.specify/memory/constitution.md`는 초기 템플릿 상태이므로 `AGENTS.md`를 게이트 기준으로 쓴다.

| Gate (`AGENTS.md`) | Pre-Design | Post-Design | Notes |
| --- | --- | --- | --- |
| 경기 규칙은 domain, 전송 계약은 protocol. 둘 다 프레임워크·저장소 비의존 | PASS | PASS | 관리 계약은 `packages/protocol/src/http/admin.ts`의 zod 스키마만 둔다. KST 구간 계산은 경기 규칙이 아니므로 api에 둔다 |
| SQLite는 api, WebSocket은 realtime, 화면 상태는 web 소유 | PASS | PASS | 삭제·조회·감사 기록은 api, 연결 종료·실시간 숫자는 realtime 내부 엔드포인트, 화면 상태는 `/admin` 라우트 로컬 상태 |
| 웹은 API 계약을 타입 전용 import로 참조 | PASS | PASS | web은 protocol 스키마만 값으로 import하고 api는 import하지 않는다 |
| UI/UX 원칙 | PASS | PASS | 한 화면, 카드 없음, 목록만 테두리, 로그인만 primary, 기존 dialog·copy 재사용 |
| `pnpm verify` 통과 | PASS | PASS | 새 테스트는 기존 `node --test` 경로에 둔다 |
| 안전 규칙(원격 push·PR·파괴적 작업 금지) | PASS | PASS | 로컬 워크트리 작업만 한다. 운영 데이터 삭제는 운영자가 패널에서 확인을 거쳐서만 한다 |
| 로컬 서버를 남기지 않음 | PASS | PASS | quickstart에서 검증 후 종료를 명시한다 |

## Project Structure

### Documentation (this feature)

```text
specs/003-admin-panel/
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/
│   ├── admin-http.md
│   └── realtime-internal.md
├── checklists/
│   └── requirements.md
└── tasks.md             # $speckit-tasks에서 생성
```

### Source Code (repository root)

```text
packages/protocol/
├── src/
│   ├── errors.ts                         # [MOD] unauthorized, forbidden 코드 추가
│   └── http/
│       ├── admin.ts                      # [NEW] 관리 API 요청·응답 스키마, AdminResourceKind
│       └── internal.ts                   # [MOD] realtime stats·evict 응답 스키마
└── test/http.test.ts                     # [MOD] 관리 계약 스키마 테스트

apps/api/
├── drizzle/0003_admin_panel.sql          # [NEW] admin_audit_log, rooms_admin_created (+ meta)
├── src/
│   ├── errors.ts                         # [MOD] 새 코드의 status·기본 문구
│   ├── db/schema.ts                      # [MOD] adminCredentials, adminAuditLog, rooms 인덱스
│   ├── config.ts                         # (변경 없음, adminToken 재사용)
│   ├── app.ts                            # [MOD] createAdminRoutes 연결, AppDeps.realtimeAdmin, /admin 셸 메타
│   ├── og/meta.ts                        # [MOD] /admin → 200 noindex
│   ├── index.ts                          # [MOD] realtime 관리 클라이언트 생성·주입
│   └── admin/
│       ├── routes.ts                     # [NEW] /api/admin/* Hono 라우트, 공통 헤더
│       ├── session.ts                    # [NEW] 메모리 세션 저장소, 쿠키 발급·검증
│       ├── credentials.ts                # [NEW] 자격 정보 읽기·쓰기, 시작 시 토큰 지문 비교와 초기화
│       ├── password.ts                   # [NEW] scrypt 해시·검증, 동시 계산 제한
│       ├── totp.ts                       # [NEW] base32, TOTP 생성·검증, otpauth URI
│       ├── secret-box.ts                 # [NEW] ADMIN_TOKEN 유도 키로 AES-256-GCM 암복호화
│       ├── enrollment.ts                 # [NEW] 등록 대기 티켓
│       ├── login-throttle.ts             # [NEW] 출처별 실패 잠금(최대 10,000개)
│       ├── origin-guard.ts               # [NEW] 상태 변경 요청 Origin 검사
│       ├── resources.ts                  # [NEW] AdminResourceAdapter 인터페이스와 종류별 표
│       ├── room-adapter.ts               # [NEW] 경기방 목록·삭제·집계 쿼리
│       ├── usage-buckets.ts              # [NEW] KST 날짜·주 구간 계산
│       ├── audit.ts                      # [NEW] 감사 기록 쓰기
│       └── realtime-client.ts            # [NEW] realtime /internal/stats·evict 호출(제한 시간, 재시도)
└── test/
    ├── admin-auth.test.ts                # [NEW]
    └── admin-resources.test.ts           # [NEW]

apps/realtime/
├── src/
│   ├── server.ts                         # [MOD] GET /internal/stats, POST /internal/rooms/:roomId/evict
│   └── room/registry.ts                  # [MOD] stats(), evict(roomId)
└── test/admin-internal.test.ts           # [NEW]

apps/web/
├── app/
│   ├── routes.ts                         # [MOD] route("admin", "routes/admin.tsx")
│   ├── routes/admin.tsx                  # [NEW] 관리 화면 라우트
│   ├── lib/
│   │   ├── admin-api-client.ts           # [NEW] /api/admin/* 호출, protocol 스키마로 검증
│   │   └── realtime-socket.ts            # [MOD] 4004를 종료 코드로 처리, close code 전달
│   └── features/
│       ├── admin/
│       │   ├── admin-page.tsx            # [NEW] 상태 확인 → 첫 설정/로그인/사용 불가/패널 분기
│       │   ├── admin-login-form.tsx      # [NEW] 비밀번호 + 인증 코드
│       │   ├── admin-setup-form.tsx      # [NEW] 토큰 → 비밀번호 두 번 + QR·직접 입력 키 + 확인 코드
│       │   ├── admin-enrollment.tsx      # [NEW] QR 이미지와 직접 입력 키(첫 설정·재등록 공용)
│       │   ├── admin-credentials.tsx     # [NEW] 비밀번호 변경, 인증 앱 재등록 대화상자
│       │   ├── admin-usage.tsx           # [NEW] 오늘·7일·8주 요약, 실시간 숫자
│       │   ├── admin-resource-list.tsx   # [NEW] 접힌 검색 양식, 목록, 더 보기
│       │   ├── admin-delete-dialog.tsx   # [NEW] 삭제 확인
│       │   └── admin-view-model.ts       # [NEW] 종류별 문구·링크, 날짜 표시, 순수 함수
│       └── room/sync/
│           ├── room-ws-client.ts         # [MOD] 4004 수신 시 removed 표시
│           └── room-sync-store.ts        # [MOD] removed 상태
│       (room 화면 컴포넌트)               # [MOD] removed면 기존 '찾을 수 없음' 화면
└── test/admin-view-model.test.ts         # [NEW]

docs/
├── deployment.md                         # [MOD] ADMIN_TOKEN은 첫 설정용, 바꾸면 관리자 설정 초기화
└── architecture.md                       # [MOD] 관리 경로와 realtime 내부 엔드포인트 한 줄씩
```

**Structure Decision**: 새 앱이나 패키지는 만들지 않는다. 기존 3계층(api, realtime, web)과 protocol에 관리 모듈을 더한다. api의 관리 코드는 `apps/api/src/admin/`에 모아 기존 공개·내부 라우트와 분리한다. 웹은 `features/admin/`과 `/admin` 라우트 하나로 구성한다.

## Phase 0: Research

[research.md](research.md)에 R1–R18로 정리했다. 남은 NEEDS CLARIFICATION은 없다. 핵심 결정은 다음과 같다.

- 비밀번호 + TOTP 로그인, 토큰은 첫 설정용(R1, R14–R18)
- 메모리 서버 세션과 `__Host-` Strict 쿠키(R2, R3), Origin 검사(R4), 출처별 실패 잠금(R5)
- `kind` 기반 관리 대상 일반화(R6), 키셋 커서(R7)
- 결과 확정 경기 존재를 "쓰인 방"으로 판정(R9)
- realtime 내부 stats·evict와 close code 4004(R10, R11)

## Phase 1: Design & Contracts

- [data-model.md](data-model.md): 자격 정보·감사 기록 테이블, 인덱스, 메모리 세션·잠금·등록 티켓, 계약 엔티티
- [contracts/admin-http.md](contracts/admin-http.md): `/api/admin/*` 11개 엔드포인트
- [contracts/realtime-internal.md](contracts/realtime-internal.md): realtime 내부 엔드포인트 2개와 close code
- [quickstart.md](quickstart.md): 자동·수동 검증 절차

### 구현 순서 메모

1. protocol 계약과 오류 코드
2. api 인증(세션, 잠금, Origin, 헤더, 첫 설정, 비밀번호 + TOTP, 토큰 교체 초기화)
3. api 경기방 어댑터(목록, 삭제, 감사 기록, 집계)
4. realtime 내부 엔드포인트와 api 클라이언트
5. web `/admin` 화면, 4004 처리
6. 문서와 `pnpm verify`

US1(인증)이 나머지 모든 스토리의 선행 조건이다. US2–US4는 인증 이후 서로 독립적으로 완성·검증할 수 있다.

### 위험과 대응

| 위험 | 대응 |
| --- | --- |
| 관리 경로가 공개 경로이므로 인증 누락 시 접근 코드 노출 | 라우트 그룹 진입부에서 세션 미들웨어를 한 번만 적용한다. 로그인 경로만 예외다. 테스트가 세션 없는 요청 전체를 순회하며 401과 데이터 미포함을 확인한다 |
| `X-Forwarded-For` 위조로 잠금 우회 | Traefik이 신뢰하지 않는 헤더를 다시 쓰는 전제를 research R5에 남긴다. 비밀번호와 TOTP를 함께 맞혀야 하는 것이 1차 방어선이다 |
| 로그인 요청 폭주로 scrypt가 CPU·메모리를 독점 | 동시 계산 2개, 대기 8개로 제한하고 넘치면 429 |
| `ADMIN_TOKEN`을 실수로 바꿔 설정이 초기화됨 | 배포 문서에 경고한다. 초기화는 감사 기록과 경고 로그에 남는다. 새 토큰으로 첫 설정을 다시 하면 복구된다 |
| 첫 설정 전에 토큰을 가진 다른 사람이 먼저 설정 | 토큰은 운영자만 안다는 전제(trust on first use). 초기화하려면 토큰을 바꿔 배포한다 |
| 삭제 후 realtime 통지 실패 | 응답에 `disconnected=false`를 돌려 웹이 알린다. 남은 연결은 다음 명령과 재연결에서 자연스럽게 거부된다 |
| 대회 소속 방 오삭제 | 목록·삭제 쿼리 모두 `owner_competition_id IS NULL` 조건을 쓰고, 테스트로 고정한다 |

## Complexity Tracking

게이트 위반이 없으므로 비워 둔다.
