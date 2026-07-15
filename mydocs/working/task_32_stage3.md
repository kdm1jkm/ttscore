# Task #32 Stage 3 공식 문서와 통합 회귀 검증 완료 보고서

GitHub Issue: [#32](https://github.com/kdm1jkm/ttscore/issues/32)
구현계획서: [`task_32_impl.md`](../plans/task_32_impl.md)
Stage: 3

## 단계 목적

Stage 1에서 선정하고 Stage 2에서 적용한 아키텍처를 기여자가 따를 수 있는 공식 기준으로 문서화한다. lint, 전체 테스트, TypeScript와 Next.js production build를 통합 검증하고 가능한 로컬 사용자 흐름을 확인한다.

## 산출물

| 파일 | 변경 요약 |
|---|---|
| `docs/architecture.md` | 148줄의 책임, 의존 방향, Next.js 런타임 경계, 파일 배치 순서, 실제 예시와 검증 기준 작성 |
| `mydocs/orders/20260715.md` | #32를 Stage 3 완료 후 승인 대기로 갱신 |
| `mydocs/working/task_32_stage3.md` | Stage 3 문서와 통합·수동 검증 결과 기록 |

## 본문 변경 정도 / 본문 무손실 여부

Stage 3에서 제품 코드는 수정하지 않았다. 공식 문서는 승인된 `docs/architecture.md` 위치에 새로 작성했으며, 기술 조사 문서의 대안 비교와 일회성 분석은 복제하지 않았다.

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
pnpm verify
git diff --check
git status --short
```

결과:

- OK: `pnpm lint`가 188개 파일을 오류 없이 검사
- OK: `pnpm test` 전체 154개 통과, 실패·취소·건너뜀 0개
- OK: 경계 테스트 4개가 의존 방향, type-only 포함 순환 0건, 클라이언트 값 그래프의 서버 진입 0건과 `server-only` 표시를 재확인
- OK: Next.js 16.2.10 production build와 TypeScript 검사 통과
- OK: 정적 `/`, 동적 `/r/[roomCode]`, `/r/[roomCode]/[tab]`, `/r/[roomCode]/m/[matchIndex]` 등 App Router 경로 생성 확인
- OK: `git diff --check`가 경고 없이 통과
- OK: `git status --short`에는 Stage 3 산출물만 존재
- OK: 브라우저에서 시작 화면의 제목, 설명, 방 이름 입력과 `방 만들기` 버튼 렌더링 확인
- OK: 환경값 없는 방 생성 요청이 `NEXT_PUBLIC_SUPABASE_URL 환경 변수가 설정되지 않았습니다.`를 사용자에게 표시하는 오류 경계 확인
- OK: 브라우저 탭 정리 후 검증용 Next.js 개발 서버 PID 20940 종료, 포트 3000 해제 확인

### 수동 회귀 한계

- 현재 HEAD에는 Compose 파일이 없다. `docker compose config --quiet`는 `no configuration file provided`로 종료됐다.
- 기존 `docker-compose.yml`은 커밋 `7be2c313`에서 삭제됐다. 삭제 전 구성은 PostgreSQL·Redis용이며 현재 Supabase 저장·Private Realtime 구조와 호환되지 않는다.
- 현재 `.env.example`의 Supabase URL과 키는 `your-project`, `your-key` 자리표시자다.
- 따라서 방 생성, 참가자 편집, 경기 시작, 점수 입력, 경기 종료와 새로고침의 실제 Supabase 수동 회귀는 실행하지 못했다.
- 임의로 구 Compose 구성을 복원하거나 비밀값을 만들지 않았다. 현재 Supabase Compose 구성 또는 유효한 로컬 환경값이 제공되면 동일 시나리오를 추가 실행할 수 있다.

## 잔여 위험

- 자동 검증과 production build는 통과했지만 실제 Supabase 저장·Realtime을 사용하는 사용자 흐름은 로컬 백엔드 구성 부재로 수동 확인하지 못했다.
- 공식 문서는 현재 코드 경로와 경계 테스트에 맞춰 작성됐다. 이후 경계 변경 시 코드, 문서와 `tests/architecture-boundaries.test.ts`를 함께 갱신해야 한다.

## 다음 단계 영향

- Stage 3 승인 후 `task-final-report` 절차로 최종 결과 보고서, 최종 검증 요약과 PR 게시 준비를 수행한다.
- 최종 보고서와 PR의 검증 한계에 Supabase 수동 회귀 미실행 사유를 그대로 반영한다.
- 현재 Supabase Compose 경로나 유효한 환경값이 추가로 제공되면 최종 보고 전에 수동 회귀를 보완한다.

## 승인 요청

- Stage 3 공식 문서, 자동 검증 결과와 명시한 수동 회귀 한계를 승인하면 최종 보고 단계로 진행한다.
