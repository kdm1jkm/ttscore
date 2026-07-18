# 구현계획서

수행계획서: [`task_89.md`](task_89.md)
GitHub Issue: [#89](https://github.com/kdm1jkm/ttscore/issues/89)

## 단계 개요

| Stage | 제목 | 주요 산출 | 검증 |
|---|---|---|---|
| 1 | `/health` Route Handler 구현 | `src/app/health/route.ts` | Route Handler 가이드 확인, `git diff --check` |
| 2 | 응답 계약 자동 검증 | `tests/health-route.test.ts` | `pnpm lint`, `pnpm test`, `pnpm build` |
| 3 | 배포 형태 HTTP smoke test | `mydocs/working/task_89_stage3.md` | 포트 `10089`의 `GET /health` HTTP 확인, 작업 서버 종료 |

## 문서 위치 확인

수행계획서에서 별도 공식 API 문서는 만들지 않기로 판단했으며, 실제 Stage 산출물도 작업 추적 문서와 테스트 기록에 한정한다.

| 파일 | 수행계획서상 선택 위치 | Stage 산출물 경로 | 일치 여부 | 비고 |
|---|---|---|---|---|
| 공식 API 문서 | 해당 없음 | 해당 없음 | OK | Issue와 코드 테스트에 상태 확인 API 계약을 기록함 |
| 단계 완료보고서 | `mydocs/working/` | `mydocs/working/task_89_stage{N}.md` | OK | 단계별 검증 결과와 승인 근거를 기록함 |

## Stage 1 — `/health` Route Handler 구현

### 산출물

신규:

- `src/app/health/route.ts`

수정:

- 없음

### 변경 내용

- 저장소의 Next.js 16 Route Handler 관련 가이드를 먼저 확인한다.
- `src/app/health/route.ts`에 `GET` 핸들러를 추가한다.
- 외부 서비스나 환경 변수에 의존하지 않고 표준 JSON 응답을 반환한다.
- 응답 상태는 HTTP 200, 본문은 `{ "status": "ok" }`로 고정한다.

### 검증

```bash
rg --files node_modules/next/dist/docs | rg "route|route-handler"
git diff --check
```

### 커밋

```text
Task #89 Stage 1: /health 라우트 구현
```

## Stage 2 — 응답 계약 자동 검증

### 산출물

- `tests/health-route.test.ts`

### 변경 내용

- `GET` 핸들러를 직접 호출하는 테스트를 추가한다.
- HTTP 200, JSON 본문 `{ "status": "ok" }`, JSON Content-Type을 검증한다.
- 테스트가 데이터베이스, Supabase, 외부 네트워크에 의존하지 않도록 유지한다.

### 검증

```bash
pnpm lint
pnpm test
pnpm build
git diff --check
```

### 커밋

```text
Task #89 Stage 2: /health 응답 계약 검증
```

## Stage 3 — 배포 형태 HTTP smoke test

### 산출물

- `mydocs/working/task_89_stage3.md`

### 변경 내용

- Issue 번호 기반 검증 포트 `10089`를 사용해 production 서버를 시작한다.
- `GET http://127.0.0.1:10089/health`를 요청해 HTTP 상태, Content-Type, JSON 본문을 확인한다.
- 검증 후 서버를 종료하고 종료 결과를 단계 보고서에 기록한다.
- 서버가 다른 포트로 자동 전환되면 성공으로 처리하지 않고 원인을 기록한다.

### 검증

```bash
pnpm start -p 10089
Invoke-WebRequest -UseBasicParsing http://127.0.0.1:10089/health
git status --short
git diff --check
```

### 커밋

```text
Task #89 Stage 3: /health 통합 검증 완료
```

## 검증

- 각 Stage 검증 명령은 단계 보고서 작성 전에 실행한다.
- 실패한 검증은 단계 완료로 처리하지 않는다.
- 개발 또는 운영 서버는 검증 후 반드시 종료하고 실행 상태로 남기지 않는다.
- 계획 변경이 필요하면 구현계획서를 먼저 갱신하고 작업지시자 승인을 받는다.
- 문서 위치가 수행계획서 판단과 달라지면 구현 전에 수행계획서 또는 구현계획서를 갱신하고 작업지시자 승인을 받는다.

## 커밋

- 각 Stage 완료보고서(`mydocs/working/task_89_stage{N}.md`)는 해당 단계 산출물과 함께 커밋한다.
- 커밋 메시지는 `Task #89 Stage {N}: {핵심 내용 요약}` 형식을 따른다.
- Stage 3 완료 후 최종 보고서와 PR 절차로 전환한다.

## 단계 의존성

- Stage 2는 Stage 1의 소스 구현과 단계 완료보고서 승인 후 진행한다.
- Stage 3은 Stage 2의 테스트·린트·빌드 검증과 단계 완료보고서 승인 후 진행한다.

## 위험과 대응

- **Next.js Route Handler API 변경**: 구현 전에 저장소에 포함된 Next.js 16 가이드를 확인하고, 현재 의존성 버전에 맞는 표준 응답 API를 사용한다.
- **테스트 환경 의존성**: 단위 테스트는 외부 서비스에 의존하지 않게 작성하고, 전체 검증 실패 시 구현 오류와 환경 오류를 구분해 보고한다.
- **검증 포트 충돌**: `10089` 사용 여부를 확인하고, 점유 중이면 임의의 다른 포트를 사용하지 않고 충돌을 보고한다.

## 승인 요청 사항

- Stage 1~3의 단계 분할과 산출물
- `src/app/health/route.ts`의 외부 의존성 없는 단순 `GET` 구현
- HTTP 200, JSON 본문 `{ "status": "ok" }`, JSON Content-Type 검증
- `pnpm lint`, `pnpm test`, `pnpm build` 및 포트 `10089` HTTP smoke test 실행
- 각 단계 완료보고서 승인 후 다음 단계로 진행하는 절차
