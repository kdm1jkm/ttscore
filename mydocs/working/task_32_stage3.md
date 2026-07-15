# Task #32 Stage 3 공식 문서와 통합 회귀 검증 완료 보고서

GitHub Issue: [#32](https://github.com/kdm1jkm/ttscore/issues/32)
구현계획서: [`task_32_impl.md`](../plans/task_32_impl.md)
Stage: 3

## 단계 목적

Stage 1에서 선정하고 Stage 2에서 적용한 아키텍처를 기여자가 따를 수 있는 공식 기준으로 문서화한다. lint, 전체 테스트, TypeScript와 Next.js production build를 통합 검증하고 가능한 로컬 사용자 흐름을 확인한다. 최초 Stage 3 커밋 뒤 작업지시자의 지시에 따라 로컬 Supabase Compose를 추가하고 실제 Database, Auth, RPC와 private Realtime 회귀를 보완한다.

## 산출물

| 파일 | 변경 요약 |
|---|---|
| `docs/architecture.md` | 158줄의 책임, 의존 방향, Next.js 런타임 경계, 파일 배치 순서, 실제 예시와 로컬 Supabase 검증 기준 작성 |
| `docker-compose.yml` | Database, Auth, REST, Realtime, 스키마 적용과 Kong만 포함한 180줄의 최소 로컬 Supabase 스택 추가 |
| `supabase/docker/*` | 공식 Supabase 이미지에 필요한 DB 역할·JWT·Realtime 초기화와 최소 Kong 라우팅 추가 |
| `.env.example`, `scripts/create-local-env.mjs` | 실제 비밀값을 커밋하지 않고 `.env.local`에 무작위 로컬 키를 생성하는 흐름 추가 |
| `scripts/verify-local-supabase.mjs` | DB 저장, CAS RPC, 요청 제한 RPC, 익명 Auth와 private Realtime 통합 검증 및 데이터 정리 추가 |
| `src/server/csp.ts`, `next.config.ts` | HTTP Supabase는 루프백에서만 허용하고 Next 개발 서버의 `127.0.0.1` 출처 허용 |
| `src/server/data/realtime.ts` | private Realtime 채널 구독 완료 뒤 broadcast를 발행하도록 수정 |
| `README.md`, `package.json` | 로컬 환경 생성·기동·통합 검증·종료 명령 문서화 |
| `tests/*` | Compose, 환경 템플릿, 루프백 CSP, Next 개발 출처와 Realtime 발행 순서 회귀 테스트 추가 |
| `mydocs/orders/20260715.md` | #32를 Stage 3 완료 후 승인 대기로 갱신 |
| `mydocs/working/task_32_stage3.md` | Stage 3 문서와 통합·수동 검증 결과 기록 |

## 본문 변경 정도 / 본문 무손실 여부

최초 Stage 3에서는 제품 코드를 수정하지 않았다. 이후 작업지시자가 로컬 Supabase Compose 생성과 검증을 지시해 실행 환경, 루프백 CSP, Next 개발 출처와 Realtime 발행 순서를 최소 범위로 보완했다. 경기 규칙, 공개 UI 계약과 저장 스키마의 데이터 구조는 유지했으며 `supabase/schema.sql`은 Compose 재기동 시 다시 적용할 수 있도록 생성문과 정책만 멱등화했다.

공식 문서에는 실제 Stage 2 코드 경계만 압축해 다음 내용을 기록했다.

- `src/app`, `src/components`, `src/domain`, `src/lib`, `src/server`, `src/server/data`의 책임
- 계층별 허용 의존 방향과 `RoomDocumentStore` 조합 방식
- App Router 공존 배치, `use client`, Server Component, Server Action과 `server-only` 규칙
- 새 파일 배치 판단 순서와 현재 코드의 실제 경로 예시
- 경계 테스트와 PR 전 통합 검증 명령
- 의도적으로 도입하지 않은 과도한 추상화

## 검증 결과

실행 명령:

```powershell
pnpm env:local
docker compose --env-file .env.local config --quiet
pnpm supabase:up
pnpm supabase:verify
pnpm verify
git diff --check
git status --short
pnpm supabase:down
```

결과:

- OK: `.env.example`을 바탕으로 Git에서 제외되는 `.env.local`에 무작위 PostgreSQL, JWT, 서버 액션 키 생성
- OK: Compose 해석 통과, DB·Auth·REST·Realtime·Kong 5개 장기 서비스 healthy, 스키마 적용 서비스 exit 0
- OK: `pnpm supabase:verify`가 room insert, revision CAS 교체, 요청 제한 RPC, 익명 Auth와 private Realtime broadcast를 실제 컨테이너에서 통과하고 검증 데이터를 정리
- OK: `pnpm lint`가 193개 파일을 오류 없이 검사
- OK: `pnpm test` 전체 160개 통과, 실패·취소·건너뜀 0개
- OK: 경계 테스트 4개가 의존 방향, type-only 포함 순환 0건, 클라이언트 값 그래프의 서버 진입 0건과 `server-only` 표시를 재확인
- OK: Next.js 16.2.10 production build와 TypeScript 검사 통과
- OK: 정적 `/`, 동적 `/r/[roomCode]`, `/r/[roomCode]/[tab]`, `/r/[roomCode]/m/[matchIndex]` 등 App Router 경로 생성 확인
- OK: `git diff --check`가 경고 없이 통과
- OK: `git status --short`에는 Stage 3 산출물만 존재
- OK: 브라우저에서 `Task 32 Compose 검증` 방 생성, `김탁구`·`이핑퐁` 참가자 추가, 경기 시작, 경기 입력 화면 진입과 새로고침 후 상태 유지 확인
- OK: 개발 서버 로그에서 `127.0.0.1` 개발 리소스 차단과 구독 전 Realtime broadcast 실패를 발견해 각각 `allowedDevOrigins`와 구독 대기로 수정
- OK: 검증용 경기방 UUID 한 행 삭제, Next 개발 서버 종료, Compose 컨테이너 종료. `.env.local`과 DB 볼륨은 다음 검증을 위해 보존

### 수동 회귀 한계

- 브라우저 보안 정책이 로컬 경기 입력 노드의 추가 조작을 차단해 점수 입력과 경기 종료 UI 자동 회귀는 완료하지 못했다. 다른 브라우저 제어 방식으로 우회하지 않았다.
- 점수 저장에 쓰이는 CAS RPC와 private Realtime 송수신은 `pnpm supabase:verify`로 실제 스택에서 별도 통합 검증했다.

## 잔여 위험

- 점수 입력·경기 종료 UI의 브라우저 자동 회귀는 위 보안 정책 제한으로 남았다.
- 공식 문서는 현재 코드 경로와 경계 테스트에 맞춰 작성됐다. 이후 경계 변경 시 코드, 문서와 `tests/architecture-boundaries.test.ts`를 함께 갱신해야 한다.
- 로컬 Compose는 TTScore가 사용하지 않는 Studio, Storage, Functions와 Analytics를 의도적으로 제외했다. 해당 기능 도입 시 공식 이미지 구성을 다시 검토해야 한다.

## 다음 단계 영향

- Stage 3 승인 후 `task-final-report` 절차로 최종 결과 보고서, 최종 검증 요약과 PR 게시 준비를 수행한다.
- 최종 보고서에는 로컬 Supabase 통합 검증 성공과 브라우저 점수 입력·경기 종료 UI 자동 회귀 제한을 분리해 기록한다.

## 승인 요청

- Stage 3 공식 문서, 로컬 Supabase 보완 구성·검증 결과와 명시한 브라우저 회귀 한계를 승인하면 최종 보고 단계로 진행한다.
