# Task #86 구현계획서 — 빌드 기반 로컬 최종 검증용 Docker Compose flow 추가

수행계획서: [`task_86.md`](task_86.md)
GitHub Issue: [#86](https://github.com/kdm1jkm/ttscore/issues/86)

## 단계 개요

| Stage | 제목 | 주요 산출 | 검증 |
|---|---|---|---|
| 1 | 로컬 최종 검증 CLI 실행 계약 구현 | `scripts/local-final.mjs`, `tests/local-final.test.ts`, `package.json`, Stage 1 보고서 | 인자·포트·project 계산, 순서·subprocess·cleanup 단위 테스트 |
| 2 | Host production 앱과 Supabase Compose 통합 | `docker-compose.local-final.yml`, Stage 2 보고서 | Compose config와 host `pnpm start`·healthcheck·migration 통합 기동 |
| 3 | 사용자 flow·문서·회귀 검증 | `README.md`, Stage 3 보고서 | 전체 회귀 검증; local-final은 선택적 수동 확인 |

## 문서 위치 확인

수행계획서에서 승인한 대로 사용자·기여자가 필요할 때 직접 실행하는 로컬 최종 확인 명령과 task별 port 안내는 저장소 루트 `README.md`에 둔다. 이 flow는 하이퍼-워터폴 각 단계의 필수 검증 명령이 아니다. 스크립트 내부 계약과 Docker 구성은 코드·자동 테스트에 두며, 각 단계의 승인·검증 결과는 `mydocs/working/`에 기록한다. 제품 아키텍처 문서나 별도 운영 문서 루트는 새로 만들지 않는다.

| 파일 | 수행계획서상 선택 위치 | Stage 산출물 경로 | 일치 여부 | 비고 |
|---|---|---|---|---|
| 로컬 최종 검증 사용자 안내 | `README.md` | `README.md` | OK | 기존 로컬 Supabase·build/start 안내 옆에 flow와 종료 경계를 추가 |
| 실행 계약·Docker 구성 | 저장소 코드 루트 | `scripts/`, `docker-compose.local-final.yml` | OK | host 실행 코드와 Supabase 전용 Compose overlay로 유지 |
| 단계 완료 보고 | `mydocs/working/` | `mydocs/working/task_86_stage{N}.md` | OK | 해당 Stage 소스·문서와 같은 커밋에 포함 |
| 최종 결과 보고 | `mydocs/report/` | `mydocs/report/task_86_report.md` | OK | 모든 Stage 승인 후 `task-final-report`에서 작성 |

## Stage 1 — 로컬 최종 검증 CLI 실행 계약 구현

### 산출물

신규:

- `scripts/local-final.mjs`
- `tests/local-final.test.ts`
- `mydocs/working/task_86_stage1.md`

수정:

- `package.json`
- 서버 컨테이너 내부 Supabase 경로가 public loopback URL과 다를 때만 최소 수정

### 변경 내용

- 구현 전 `node_modules/next/dist/docs/`에서 현재 Next.js 16.2.10의 `next start`, 환경변수 로딩, production output 관련 가이드를 확인하고 필요한 규칙을 계획 범위 안에 반영한다.
- `scripts/local-final.mjs`를 import-safe 함수와 CLI 경계로 나눈다. CLI에 양의 정수 `N`이 있으면 먼저 사용하고, 없으면 `local/task{N}` 다음 `publish/task{N}` branch를 순서대로 자동 추론하며, 둘 다 아니면 오류로 종료한다. `10000 + N`이 유효한 TCP port인지 검사한다. Task #86의 앱 port는 `10086`이다.
- Compose project명은 `ttscore-local-final-${N}`처럼 flow 전용 prefix와 task 번호를 결합해 기존 `ttscore-supabase-${N}` 단독 실행과 구분한다. 같은 N의 기존 project가 점유 중일 때 다른 project나 port로 조용히 전환하지 않고 실패 원인을 출력한다.
- 명령 순서를 `pnpm env:local -- --force` → `pnpm build` → host `pnpm start`와 `docker compose ... up` foreground 동시 실행으로 고정한다. `local:final`에서만 `--force`를 사용해 `.env.local`을 새로 생성하고, 파일을 직접 삭제하지 않는다. 일반 `pnpm env:local`의 기존 파일 보호 정책은 유지한다.
- Compose 호출에는 `.env.local`, 전용 compose 파일, 계산된 project명과 앱 port를 전달한다. 앱 port는 Compose interpolation 환경으로 넘기고 Supabase API·DB port는 `env:local`이 생성한 값을 사용한다.
- Docker Compose에는 앱 image build를 추가하지 않고 Supabase service만 실행한다. host `pnpm start`와 Compose child process의 정상 종료·SIGINT·실패를 모두 수집하고, 동일 project에 대해 `docker compose down --remove-orphans`를 한 번 실행한 뒤 원래 실패/종료 코드를 반환한다.
- cleanup은 이 flow가 계산한 project에만 적용한다. `.env.local`, 다른 Compose project, named volume을 임의로 삭제하지 않는다.
- `package.json`에 `local:final` 명령을 추가해 `pnpm local:final` 자동 추론과 `pnpm local:final -- 86` 명시 인자 형태를 모두 지원한다.

### 검증

```powershell
node --test tests/local-final.test.ts
pnpm lint
git diff --check
```

- CLI 인자는 branch 추론보다 우선해야 하며, 인자가 없을 때 `local/taskN` → `publish/taskN` 순으로 추론하고 그 외 branch에서는 `env:local`이나 Docker를 실행하기 전에 실패해야 한다.
- 인자 2개 이상·0 이하·비정수·port 상한 초과는 `env:local`이나 Docker를 실행하기 전에 실패해야 한다.
- Task #86의 계산 port는 `10086`, project명은 task 번호를 포함한 전용 이름이어야 한다.
- 정상 invocation 배열에 `env:local`, `build`, host `start`, `docker compose`, `up`이 지정 순서로 나타나고 `-d`·`--build`는 없어야 한다.
- Ctrl-C·Compose 실패·정상 종료 각각의 cleanup invocation과 오류 코드 전달을 결정적으로 검증한다.
- 기존 `env:local`, `supabase:up/down`, `pnpm start` 계약과 외부 dependency/lockfile 변경이 불필요하게 바뀌지 않아야 한다.

### 커밋

```text
Task #86 Stage 1: 로컬 최종 검증 실행 계약 구현
```

### 승인 게이트

Stage 1 자동 테스트와 `git diff --check`가 통과하고 Stage 1 보고서를 커밋한 뒤 작업지시자의 다음 Stage 승인을 요청한다. 승인 전 Stage 2의 Compose 구현을 시작하지 않는다.

## Stage 2 — Host production 앱과 Supabase Compose 통합

### 산출물

신규:

- `docker-compose.local-final.yml`
- `mydocs/working/task_86_stage2.md`

수정:

- Stage 1에서 필요성을 확인한 경우 `src/server/data/supabase.ts`와 관련 테스트
- 필요 시 Compose contract 검증을 위한 `tests/docker-compose.test.ts` 또는 전용 테스트 파일

### 변경 내용

- `local:final`은 호스트에서 `pnpm build`를 완료한 뒤 production `pnpm start`를 계산된 `127.0.0.1:${APP_PORT}`에서 실행한다. Docker 내부에서 앱을 재빌드하거나 `next dev`를 실행하지 않는다.
- `docker-compose.local-final.yml`은 기존 `docker-compose.yml`을 base로 사용하고, host 앱이 사용할 task port에 맞춰 Supabase Auth의 site URL·allow-list만 overlay로 보정한다. 기존 `pnpm supabase:up/down`가 앱까지 기동하게 만드는 base compose 변경은 피한다.
- Compose overlay에는 app service, Dockerfile, image build, host port mapping을 두지 않는다. Docker는 Supabase service만 foreground로 실행하고, 앱과 Supabase는 스크립트 supervisor가 함께 종료한다.
- base Supabase service의 healthcheck, tmpfs DB, migration, 자동 API·DB port를 유지한다. `APP_PORT=10086`은 Stage 1 스크립트가 overlay interpolation에 전달한다.
- host 앱은 `.env.local`의 기존 public Supabase URL을 사용한다. Docker network 전용 `SUPABASE_SERVER_URL` fallback은 host 실행 구조에 필요하지 않으므로 추가하지 않는다.
- Compose config에서는 named DB volume이나 Docker socket을 추가하지 않는다. 기존 DB tmpfs 정책과 project별 cleanup 경계를 유지한다.
- Compose config에서는 named DB volume이나 Docker socket을 추가하지 않는다. 기존 DB tmpfs 정책과 project별 cleanup 경계를 유지한다.

### 검증

```powershell
docker compose -f docker-compose.yml -f docker-compose.local-final.yml --env-file .env.local -p ttscore-local-final-86 config --quiet
pnpm build
```

- Compose 렌더링 결과에서 app service·Dockerfile·image build 없이 Supabase service와 Auth의 `APP_PORT` 환경값이 확인되어야 한다.
- `.env.local`은 Docker build context나 image layer로 전달되지 않아야 한다.
- host `pnpm start`가 `pnpm build`의 production output으로 시작하고 development server나 runtime build를 실행하지 않아야 한다.
- 기존 Supabase service 목록·loopback API/DB binding·tmpfs DB 계약이 유지되어야 한다.
- `docker compose config --quiet`, `pnpm build`, 관련 자동 테스트가 통과해야 하며 실패한 Docker 자원은 동일 project로 정리한다.

### 커밋

```text
Task #86 Stage 2: Host production 앱과 Supabase Compose 통합
```

### 승인 게이트

Compose config, Stage 2 자동 테스트와 실제 health/migration 검증이 통과하고 Stage 2 보고서를 커밋한 뒤 Stage 3 승인을 요청한다. 실제 foreground 최종 flow 전체 검증은 Stage 3 승인 후 진행한다.

## Stage 3 — 사용자 flow·문서·최종 통합 검증

### 산출물

신규:

- `mydocs/working/task_86_stage3.md`

수정:

- `README.md`

### 변경 내용

- README에 일반형 `pnpm local:final -- {task번호}` 수동 실행법만 추가한다. `local:final`의 `.env.local` 강제 재생성, 일반 `env:local`의 기존 파일 보호, 자동 Supabase API·DB port, 앱 port `10000 + N`, `-d` 미사용과 Ctrl-C cleanup을 함께 설명한다.
- 기존 `pnpm dev`, `pnpm start`, `pnpm supabase:up/down` 안내를 삭제하지 않고, final flow가 필요할 때 직접 실행하는 production build/start 확인용 별도 진입점이며 하이퍼-워터폴 필수 검증 명령이 아님을 명시한다.

### 선택적 수동 확인

- Docker Desktop 실행 상태와 현재 `ttscore-local-final-86` project·10086 port 점유를 먼저 확인한다. 다른 작업의 project·container·network는 건드리지 않는다.
- 기존 `.env.local` 유무와 관계없이 `pnpm local:final -- 86`을 직접 실행한다. `env:local -- --force` 로그, build 완료, host app/Supabase healthy, `http://127.0.0.1:10086` 접근, Supabase room 생성·조회와 Realtime 연결 가능성을 확인한다.
- foreground 상태에서 Ctrl-C를 보내고 cleanup 완료를 확인한다. 컨테이너·network·project·10086 listener가 남지 않는지 확인하며, 재생성된 `.env.local`의 secret은 기록하지 않는다.
- 선택적 수동 확인 결과에는 task 번호, 계산 port `10086`, Compose project명, 실행·종료 시각, HTTP/Supabase 확인, cleanup 결과를 남긴다. secret·JWT·password는 기록하지 않는다.

### 검증

```powershell
pnpm lint
pnpm test
pnpm build
git diff --check
git status --short
```

- `pnpm lint`, 전체 `pnpm test`, `pnpm build`, `git diff --check`가 통과해야 한다.
- `local:final`의 직접 실행과 Compose resource 상태 확인은 필요할 때 수행하는 선택적 수동 확인이다.
- Docker Desktop 또는 외부 image pull 문제로 Supabase 통합 검증을 수행하지 못하면 성공으로 기록하지 않고 원인과 검증 한계를 보고한다.

### 커밋

```text
Task #86 Stage 3: 로컬 최종 검증 flow 문서화와 통합 검증
```

## 검증

- 각 Stage의 결정적 테스트와 실제 Docker 검증은 해당 Stage 보고서 작성 전에 실행한다.
- 실패한 검증을 통과로 기록하거나 단계 완료 커밋을 만들지 않는다.
- Stage 보고서는 해당 Stage 소스·문서 변경과 같은 커밋에 포함한다.
- foreground Compose와 Next.js start가 종료된 뒤 10086 port, app/Supabase container·network, 임시 build process가 남지 않는지 확인한다.
- `.env.local`, subprocess 로그, 단계 보고서에 password·JWT·secret key를 기록하지 않는다.
- 승인된 예상 변경 파일 밖 수정이나 새로운 외부 dependency가 필요하면 구현을 멈추고 구현계획서 수정 승인을 요청한다.
- Stage 3 승인 후에만 `task-final-report`로 최종 결과 보고·rebase·검증·PR 게시 절차를 진행한다.

## 커밋

- Stage 1: CLI 실행 계약·자동 테스트·`package.json`과 `mydocs/working/task_86_stage1.md`
- Stage 2: Supabase 전용 Compose overlay와 host production start 계약, `mydocs/working/task_86_stage2.md`
- Stage 3: README·최종 통합 검증 결과와 `mydocs/working/task_86_stage3.md`
- 각 커밋은 지정된 `Task #86 Stage {N}: ...` 형식을 사용한다.

## 단계 의존성

- Stage 2는 Stage 1 구현·자동 테스트·Stage 1 보고서가 승인된 뒤 시작한다.
- Stage 3은 Stage 2 Compose 통합 검증·Stage 2 보고서가 승인된 뒤 시작한다.
- 각 단계 승인 없이 다음 Stage의 소스·문서 수정이나 실제 통합 검증을 시작하지 않는다.
- Stage 3 보고서 승인 후에만 `task-final-report`에서 최종 결과보고서와 PR 게시를 진행한다.

## 위험과 대응

- **host와 컨테이너의 Supabase URL 차이**: host 앱은 `.env.local`의 public loopback URL을 사용하고, Compose는 Auth site/allow-list만 host 앱 port에 맞춘다. Docker network 전용 server URL은 추가하지 않는다.
- **환경값 유출**: Dockerfile·image build를 제거하고, `.env.local`은 host `pnpm start`와 Compose `--env-file`에만 사용하며 로그·보고서에 secret을 기록하지 않는다.
- **Ctrl-C 신호 전달 차이**: Windows에서 Node child process에 SIGINT를 전달하는 경로와 Compose 자체 종료를 함께 확인하고, cleanup을 `finally` 또는 명시적 종료 handler에서 보장한다.
- **기존 project·port 충돌**: `ttscore-local-final-${N}`과 `10000 + N`을 실행 전에 점검한다. 다른 project나 임의의 포트로 자동 전환하지 않고 충돌을 보고한다.
- **기존 env와 반복 실행**: 일반 `pnpm env:local`은 기존 파일을 보호하지만, `local:final`은 `env:local -- --force`로 `.env.local`을 재생성한다. 파일을 직접 삭제하지 않으며 새 secret·port가 생성된다는 점을 README에 경고한다.
- **Next.js output/runtime 불일치**: 구현 전 로컬 Next.js 가이드를 확인하고, 호스트 build 결과가 `pnpm start`로 동작하는지 별도 확인한다.

## 승인 요청 사항

- Stage 1에서 `pnpm local:final -- {N}` 실행 계약, `10000 + N` port, 전용 Compose project, foreground/cleanup 경계를 구현하는 범위
- Stage 2에서 host `.next` 결과를 `pnpm start`로 실행하고 기존 Supabase Compose를 전용 overlay로 함께 기동하는 범위
- host 앱은 기존 public Supabase URL을 사용하며 Docker 내부 전용 server-side URL은 추가하지 않는 범위
- Stage 3에서 README에 수동 실행용 일반형 flow를 안내하고, 필요할 때 Task #86의 port `10086`으로 build/start·Supabase·Ctrl-C cleanup을 직접 확인하는 범위
- 각 Stage 승인 후에만 다음 Stage로 이동하고, Stage별 보고서와 소스를 같은 커밋에 묶는 방식

승인되면 Stage 1만 구현하고 자동 테스트·Stage 1 완료보고서·Stage 1 커밋을 만든 뒤 다음 Stage 승인을 요청한다.
