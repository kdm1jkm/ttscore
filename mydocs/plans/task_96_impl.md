# 구현계획서 — Task #96

수행계획서: [`task_96.md`](task_96.md)
GitHub Issue: [#96](https://github.com/kdm1jkm/ttscore/issues/96)

## 단계 개요

| Stage | 제목 | 주요 산출 | 검증 |
|---|---|---|---|
| 1 | 공통 실행 계약·포트·단일 Compose | `scripts/local-up.mjs`, `scripts/local-port-selection.mjs`, `package.json`, `docker-compose.yml`, 관련 단위 테스트 | 랜덤 ID·동적 포트·Compose config·환경 전달 계약 |
| 2 | `devup` 개발 실행과 cleanup | 공통 runner의 dev 경로, `tests/local-up.test.ts` | `devup` 순서·HTTP 응답·Ctrl-C/실패 cleanup |
| 3 | `produp` 운영 실행과 에이전트 호환성 | production 경로, `scripts/local-final.mjs`, `scripts/local-supabase.mjs`, 기존 테스트 | build/start, `10096`, 타스크 `-p`, cleanup |
| 4 | 문서·Compose overlay 제거·통합 검증 | `README.md`, 관련 테스트, `docker-compose.local-final.yml` 대체/삭제, Stage 보고서 | lint·test·build·verify·Docker 수동 시나리오 |

## 문서 위치 확인

수행계획서의 문서 위치 판단과 동일하게 사용자 실행 계약은 기존 공식 문서 루트인
`README.md`에 둔다. `mydocs/manual/`과 `mydocs/skills/`의 에이전트 정책 본문은
변경하지 않고 `10000 + N` 및 Compose `-p` 계약의 회귀 여부만 검증한다.

| 파일 | 수행계획서상 선택 위치 | Stage 산출물 경로 | 일치 여부 | 비고 |
|---|---|---|---|---|
| `README.md` | `README.md` | `README.md` | OK | 사용자 명령과 에이전트 검증 명령을 구분한다. |
| 에이전트 운영 문서 | 변경 없음 | 해당 없음 | OK | 기존 정책을 보존하므로 수정하지 않는다. |

## Stage 1 — 공통 실행 계약·포트·단일 Compose

### 산출물

신규:

- `scripts/local-up.mjs`
- 필요 시 `tests/local-up.test.ts`

수정:

- `package.json`
- `scripts/local-port-selection.mjs`
- `docker-compose.yml`
- `tests/docker-compose.test.ts`

삭제 또는 대체 준비:

- `docker-compose.local-final.yml`의 Auth 환경 설정을 base Compose로 이동할 준비

### 변경 내용

- `devup`·`produp` package script를 추가하고 사용자 CLI 인자를 받지 않도록 한다.
- 매 실행마다 crypto 기반의 Compose 허용 랜덤 ID를 생성하고, mode별 project명을
  만든다.
- 기존 Supabase API·DB 포트 선택 로직을 재사용하면서 host app 포트를 추가로 선택해
  실행별 세 포트가 서로 겹치지 않게 한다.
- `.env.local`을 덮어쓰지 않고 OS 임시 디렉터리에 실행 전용 env 파일을 만든다. Host
  child와 Docker Compose가 동일한 env 값을 사용하도록 파싱·전달 경계를 둔다.
- 기존 overlay의 Auth `APP_PORT` 설정을 `docker-compose.yml`에 호환 가능한 기본값과
  함께 통합한다. standalone `supabase:up/down`은 계속 `.env.local`과 명시적 `-p`를
  사용한다.

### 검증

```bash
node --test tests/docker-compose.test.ts tests/local-supabase.test.ts tests/local-up.test.ts
docker compose config --quiet
git diff --check
```

### 커밋

```text
Task #96 Stage 1: 자동 실행 계약과 단일 Compose 구성
```

## Stage 2 — `devup` 개발 실행과 cleanup

### 산출물

- `scripts/local-up.mjs`
- `tests/local-up.test.ts`
- 필요 시 `scripts/create-local-env.mjs`의 재사용 가능한 env helper

### 변경 내용

- `pnpm devup`이 실행 env 생성 → Supabase Compose detached up → host `pnpm dev -p`
  foreground 실행 순서를 사용하게 한다.
- 개발 프로세스의 정상 종료, SIGINT/SIGTERM, Compose 기동 실패, host app 실패를
  모두 동일한 project의 `down --remove-orphans`와 임시 env 삭제로 마무리한다.
- build나 Compose가 시작되기 전 실패한 경우에도 임시 env가 남지 않도록 cleanup 경계를
  둔다.
- 랜덤 ID와 포트 선택을 주입 가능하게 해 연속 실행·실패 시나리오를 결정적으로
  테스트한다.

### 검증

```bash
node --test tests/local-up.test.ts
pnpm devup
# HTTP 응답 확인 후 Ctrl-C
docker compose ls
git diff --check
```

### 커밋

```text
Task #96 Stage 2: devup 개발 실행과 자원 정리
```

## Stage 3 — `produp` 운영 실행과 에이전트 호환성

### 산출물

수정:

- `scripts/local-up.mjs`
- `scripts/local-final.mjs`
- `scripts/local-supabase.mjs`
- `tests/local-up.test.ts`
- `tests/local-final.test.ts`
- `tests/local-supabase.test.ts`
- `tests/docker-local-final.test.ts`

### 변경 내용

- `pnpm produp`이 실행 env 생성 → `pnpm build` → Compose up → host
  `pnpm start -p {동적 app port}` 순서로 동작하게 한다.
- production build/start 실패와 Ctrl-C에서도 Compose와 임시 env를 정리한다.
- `local:final`은 Issue 번호를 받는 에이전트 검증 진입점으로 유지하거나 공통 runner를
  재사용하도록 정리하되, `N=96`에서 app port `10096`과 타스크 기반 Compose `-p`를
  명시적으로 유지한다.
- `supabase:up/down`의 `-p ttscore-supabase-{N}` 입력 검증과 Compose 전역 옵션 순서를
  유지하고 base Compose 하나만 사용하게 한다.

### 검증

```bash
node --test tests/local-up.test.ts tests/local-final.test.ts tests/local-supabase.test.ts tests/docker-local-final.test.ts
pnpm build
pnpm dev -p 10096
pnpm start -p 10096
pnpm produp
docker compose ls
git diff --check
```

### 커밋

```text
Task #96 Stage 3: produp 운영 실행과 에이전트 호환성 유지
```

## Stage 4 — 문서·Compose overlay 제거·통합 검증

### 산출물

수정:

- `README.md`
- `tests/docker-compose.test.ts`
- `tests/local-up.test.ts`

삭제:

- `docker-compose.local-final.yml` (모든 참조가 base Compose로 이동한 경우)

### 변경 내용

- README에서 사용자가 입력할 명령을 `pnpm devup`·`pnpm produp`으로 간결하게 안내하고,
  실행별 자동 랜덤 식별자·동적 포트·cleanup 동작을 설명한다.
- 에이전트 검증 섹션에는 `pnpm dev -p 10096`, `pnpm start -p 10096`과 타스크 번호
  기반 Compose `-p` 정책을 그대로 남긴다.
- 두 Compose 파일, package script, 기존 local-final 테스트의 잔여 참조를 검색해
  단일 Compose 계약을 확정한다.
- 전체 자동 검증과 Docker Desktop이 실행된 환경의 실제 devup/produp 시나리오를
  수행하고, 모든 실행 자원이 종료됐는지 확인한다.

### 검증

```bash
pnpm lint
pnpm test
pnpm build
pnpm verify
docker compose config --quiet
rg -n --glob '!node_modules/**' 'docker-compose.local-final|10000 \+|pnpm dev -p|pnpm start -p|devup|produp' README.md mydocs package.json scripts tests docker-compose.yml
git diff --check
git status --short
```

### 커밋

```text
Task #96 Stage 4: 사용자 실행 문서와 통합 검증 정리
```

## 검증

- 각 Stage의 검증 명령은 해당 단계 보고서 작성 전에 실행한다.
- Docker 명령은 Docker Desktop이 실행 중일 때 실제로 수행하고, 실패 시 생성된
  project를 동일한 이름으로 정리한 뒤 실패 원인을 기록한다.
- `10096`이 점유 중이면 다른 포트로 바꾸지 않고 점유 프로세스를 확인한 뒤 검증을
  중단하거나 해소한다.
- 검증 실패 상태에서는 단계 보고서와 커밋을 만들지 않는다.

## 커밋

- 구현 산출물과 해당 Stage의 `mydocs/working/task_96_stage{N}.md`를 한 커밋으로 묶는다.
- 단계 커밋은 `Task #96 Stage {N}: ...` 형식을 사용한다.
- 구현계획서 자체는 Stage 진입 전 별도 계획 커밋으로 기록한다.

## 단계 의존성

- Stage 1 승인 후 Stage 2를 진행한다.
- Stage 2 검증·보고서 승인 후 Stage 3을 진행한다.
- Stage 3 검증·보고서 승인 후 Stage 4를 진행한다.
- Stage 4 완료 후 최종 보고서·PR 절차로 인계한다.

## 위험과 대응

- **동적 포트 경쟁**: port probe 직후 선점될 수 있으므로 Compose/host 기동 실패를
  명확히 보고하고 조용한 포트 변경을 하지 않는다.
- **임시 env cleanup 누락**: 모든 async 경로를 `try/finally`로 감싸고 cleanup 실패를
  원래 오류와 함께 반환한다.
- **단일 Compose 회귀**: base Compose의 optional `APP_PORT`와 기존 `-p` wrapper를
  자동 테스트하고 overlay 파일의 잔여 참조를 검색한다.
- **Windows child signal**: 기존 signal forwarding 패턴을 공통 runner에서 재사용하고
  실제 Ctrl-C 검증을 포함한다.

## 승인 요청 사항

- 4개 Stage의 파일 범위·순서·검증 명령
- 사용자 경로의 랜덤 ID·동적 포트·임시 env 설계
- host Next.js + Supabase Compose 구조 유지
- `docker-compose.local-final.yml` 제거 가능 시 단일 `docker-compose.yml`로 정리
- 에이전트의 `10096` 및 타스크 번호 기반 Compose `-p` 계약 보존
