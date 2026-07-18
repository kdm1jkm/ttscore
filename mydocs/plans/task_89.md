# 수행계획서

GitHub Issue: [#89](https://github.com/kdm1jkm/ttscore/issues/89)

## 목적

배포 환경에서 애플리케이션의 기본 응답 가능 여부를 확인할 수 있도록 `/health` 라우트를 추가한다. `GET /health` 요청에 HTTP 200과 `{ "status": "ok" }` JSON을 반환해 외부 상태 확인 도구가 사용할 수 있는 최소 계약을 제공한다.

## 배경

현재 애플리케이션에 별도의 단순 상태 확인 엔드포인트가 없다. 데이터베이스나 외부 서비스의 상세 상태를 검사하지 않고, 애플리케이션 라우팅과 HTTP 응답이 가능한지만 확인하는 최소 헬스 체크가 필요하다.

관련 GitHub Issue는 [#89](https://github.com/kdm1jkm/ttscore/issues/89)이다.

## 범위

### 포함

- `src/app/health/route.ts`에 `GET /health` Route Handler 추가
- `{ "status": "ok" }` JSON 및 HTTP 200 응답 제공
- 응답 Content-Type과 본문을 확인하는 라우트 테스트 또는 검증 코드 추가
- 린트, 테스트, 빌드 검증

### 제외

- 데이터베이스, Supabase, 외부 서비스 상태 확인
- 인증, 권한 검사, 요청 본문 처리
- UI 및 기존 화면 변경
- 헬스 체크 결과 저장, 메트릭, 장애 원인 진단
- 별도 API 공식 문서 작성

## 설계 방향

- 프로젝트의 `src/app` App Router 구조에 맞춰 `src/app/health/route.ts`를 새로 둔다.
- `GET` 핸들러만 정의하고, 별도 서버 의존성 없이 프레임워크의 표준 JSON 응답을 사용한다.
- 응답 계약은 상태 필드 하나로 고정하며, 데이터베이스나 외부 환경 변수에 의존하지 않는다.
- 구현 전에 저장소의 Next.js 16 관련 Route Handler 가이드를 확인하고 현재 프로젝트 관례와 호환되는 응답 API를 선택한다.

## 문서 위치 판단

이번 task는 단순한 상태 확인 API를 추가하지만, GitHub Issue에 API 계약과 범위가 이미 명시되어 있고 별도 제품/API 문서 변경은 요구되지 않았다. 따라서 공식 문서 루트나 `mydocs/`의 제품 문서는 수정하지 않고, 작업 추적 문서만 `mydocs/`에 둔다.

| 파일 | 분류 | 대상 독자 | 선택 위치 | 대안 위치 | 선택 이유 |
|---|---|---|---|---|---|
| 해당 없음 | 공식 API 문서 | 사용자/기여자 | 해당 없음 | `docs/` | 이번 task의 응답 계약은 코드와 Issue 범위로 충분하며 별도 API 문서가 요구되지 않음 |
| `mydocs/plans/task_89.md` | 작업 산출물 | 내부 작업자 | `mydocs/plans/` | `docs/` | 구현 전 승인과 단계 추적을 위한 계획서이므로 Hyper-Waterfall 작업 문서 위치를 사용함 |

## 예상 변경 파일

신규:

- `src/app/health/route.ts`
- `tests/health-route.test.ts` 또는 프로젝트 테스트 구조에 맞는 라우트 검증 파일

수정:

- 없음

이번 task 산출물:

- `mydocs/orders/20260718.md`
- `mydocs/plans/task_89.md`
- `mydocs/plans/task_89_impl.md`
- `mydocs/working/task_89_stage{N}.md`
- `mydocs/report/task_89_report.md`

## 잠정 단계

- **Stage 1 — 헬스 체크 Route Handler 구현**
  - `src/app/health/route.ts`와 필요한 라우트 테스트 작성
  - 응답 상태, JSON 본문, Content-Type 확인
- **Stage 2 — 통합 검증 및 회귀 확인**
  - 린트, 전체 테스트, 빌드 실행
  - 기존 라우트와 클라이언트 경계에 영향이 없는지 확인
- **Stage 3 — 최종 보고와 PR 준비**
  - 수용 기준과 검증 결과 정리
  - 최종 보고서 작성 및 PR 준비 상태 확인

각 단계 종료 후 단계 보고와 작업지시자 승인을 받은 뒤 다음 단계로 진행한다.

## 검증 계획

### 단계별 검증

- Stage 1
  - 라우트 테스트에서 `GET` 호출 결과가 HTTP 200인지 확인
  - 응답 JSON이 `{ "status": "ok" }`인지 확인
  - 응답 Content-Type이 JSON인지 확인
  - `git diff --check`
- Stage 2
  - `pnpm lint`
  - `pnpm test`
  - `pnpm build`
  - 필요 시 로컬 서버에서 `GET /health` 수동 확인
- Stage 3
  - `git status --short`
  - `git diff --check`
  - Issue 수용 기준, 테스트 결과, 빌드 결과 대조

### 통합 검증

- `GET /health`가 HTTP 200을 반환한다.
- 응답 본문이 `{ "status": "ok" }`이다.
- 응답 Content-Type이 JSON이다.
- 데이터베이스나 외부 서비스가 없어도 응답한다.
- `git status --short`가 PR 준비 전 빈 출력이다.
- `git diff --check`가 경고 없이 통과한다.

## 리스크

- **프레임워크 API 호환성**: 프로젝트가 Next.js 16.2.10을 사용하므로 구현 전에 저장소 내 최신 Route Handler 가이드를 확인하고, 해당 버전의 표준 JSON 응답 방식을 사용한다.
- **검증 범위 과다**: 전체 빌드와 테스트가 환경 의존성으로 실패할 수 있으므로 실패 원인을 구현 문제와 환경 문제로 구분해 기록한다.

## 승인 요청 사항

- `src/app/health/route.ts`에 외부 의존성 없는 `GET /health` 핸들러를 추가하는 범위
- 응답 계약을 HTTP 200과 `{ "status": "ok" }`로 고정하는 방향
- 데이터베이스·외부 서비스 확인과 별도 API 문서를 제외하는 범위
- 위 잠정 단계와 단계별 승인 절차

수행계획서가 승인되면 `task_89_impl.md`에서 단계별 산출물, 검증 명령, 커밋 메시지를 구체화한다.
