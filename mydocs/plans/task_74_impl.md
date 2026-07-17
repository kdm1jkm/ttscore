# Task #74 구현계획서 — 로컬 Supabase DB 비영속화와 worktree 병렬 실행

수행계획서: [`task_74.md`](task_74.md)
GitHub Issue: [#74](https://github.com/kdm1jkm/ttscore/issues/74)

## 단계 개요

| Stage | 제목 | 주요 산출 | 검증 |
|---|---|---|---|
| 1 | 비영속 DB와 고유 프로젝트 실행 계약 구현 | `docker-compose.yml`, `scripts/local-supabase.mjs`, 자동 테스트 | Compose config, tmpfs·volume 부재, `-p` 검증·명령 조립 |
| 2 | 병렬 기동과 재초기화 실환경 검증 | 두 고유 Compose 프로젝트의 실행 결과, `task_74_stage2.md` | 독립 포트·컨테이너·네트워크, 데이터 폐기, volume 부재, 1회 레거시 정리 |
| 3 | 사용자 안내와 전체 회귀 검증 | `README.md`, `task_74_stage3.md` | lint, 전체 test, 최종 Supabase 기동·계약 검증 |

### 승인된 범위 조정

- 2026-07-18 Stage 3 완료 후 작업지시자가 다른 worktree에서 사용 중인 기존 `ttscore-supabase_supabase-db` 볼륨 정리를 제외하고 최종 절차로 진행하도록 승인했다.
- Stage 2의 점유 확인과 미삭제 판단은 유효한 안전 검증 결과로 유지하며, 해당 레거시 볼륨 삭제는 Task #74 최종 수용 기준에서 제외한다.

## 문서 위치 확인

수행계획서에서 승인된 대로 사용자와 기여자의 로컬 Supabase 실행 계약은 저장소 루트 `README.md`에 둔다. 실행 래퍼의 내부 설계나 일회성 Docker 검증 결과는 공식 사용자 문서에 누적하지 않고 구현 코드·자동 테스트와 단계 보고서에 기록한다.

| 파일 | 수행계획서상 선택 위치 | Stage 산출물 경로 | 일치 여부 | 비고 |
|---|---|---|---|---|
| 로컬 DB 비영속·worktree별 실행 안내 | 저장소 루트 `README.md` | `README.md` | OK | Stage 3에서 실제 검증된 명령 형식으로 기존 보존 안내 교체 |
| 단계 완료 보고 | `mydocs/working/` | `mydocs/working/task_74_stage{N}.md` | OK | 각 Stage 산출물과 같은 커밋에 포함 |
| 최종 결과 보고 | `mydocs/report/` | `mydocs/report/task_74_report.md` | OK | Stage 3 승인 후 최종 절차에서 작성 |

## Stage 1 — 비영속 DB와 고유 프로젝트 실행 계약 구현

### 산출물

신규:

- `scripts/local-supabase.mjs`
- `tests/local-supabase.test.ts`
- `mydocs/working/task_74_stage1.md`

수정:

- `docker-compose.yml`
- `package.json`
- `tests/docker-compose.test.ts`

### 변경 내용

- `docker-compose.yml`의 고정 `name: ttscore-supabase`, DB의 `supabase-db` mount, 최상위 `volumes` 선언을 제거한다.
- DB의 `/var/lib/postgresql/data`에 장문 mount 문법의 `type: tmpfs`를 지정한다. SQL 초기화 bind mount와 기존 healthcheck·서비스 의존 순서는 유지한다.
- `scripts/local-supabase.mjs`는 `up` 또는 `down` 동작과 사용자 인수 `-p ttscore-supabase-{N}`을 해석한다. `{N}`은 0이 아닌 십진 정수만 허용하고 옵션 누락, 중복, 추가 인수, 다른 접두사를 Docker 실행 전에 오류로 거부한다.
- 검증된 프로젝트명을 `docker compose -p {project} --env-file .env.local` 뒤의 `up -d --wait` 또는 `down` 인수와 결합한다. Docker 프로세스는 현재 터미널 입출력을 상속하고 종료 코드를 그대로 호출자에게 전달한다.
- 인수 해석·명령 조립 함수와 CLI 실행 경계를 분리해 자동 테스트가 Docker를 실행하지 않고도 정확한 전역 옵션 순서와 오류 계약을 검증할 수 있게 한다.
- `package.json`의 `supabase:up/down`은 실행 래퍼의 해당 동작을 호출한다. `supabase:verify`는 현재 worktree의 `.env.local` API를 검증하므로 유지한다.
- `tests/local-supabase.test.ts`는 정상 `up/down`, 프로젝트 번호 경계, 누락·오타·추가 인수, Docker 종료 코드 전달을 검증한다.
- `tests/docker-compose.test.ts`는 고정 최상위 프로젝트명, `supabase-db`, 최상위 named volume이 없고 DB 데이터 경로가 tmpfs인지 검증한다.

### 검증

```powershell
node --test tests/docker-compose.test.ts tests/local-supabase.test.ts
pnpm supabase:up
pnpm supabase:up -- -p invalid-project-74
docker compose -p ttscore-supabase-74 --env-file .env.local config
pnpm lint
git diff --check
```

- 인수 없는 명령과 잘못된 프로젝트명은 Docker 상태를 바꾸지 않고 실패해야 한다.
- 정상 명령 조립 결과에서 `-p ttscore-supabase-74`는 `up/down`보다 앞선 Compose 전역 옵션이어야 한다.
- 렌더링된 DB mount는 `/var/lib/postgresql/data`의 tmpfs이며 named·anonymous volume으로 해석되는 DB volume 선언이 없어야 한다.
- 외부 의존성이나 lockfile 변경이 없어야 한다.

### 커밋

```text
Task #74 Stage 1: 비영속 DB와 고유 프로젝트 실행 계약 구현
```

## Stage 2 — 병렬 기동과 재초기화 실환경 검증

### 산출물

신규:

- `mydocs/working/task_74_stage2.md`

로컬 전용·Git 제외 산출물:

- 현재 worktree의 `.env.local`
- 두 번째 프로젝트 검증용 임시 환경파일
- `ttscore-supabase-74`, `ttscore-supabase-7402` Compose 프로젝트의 임시 컨테이너·네트워크

승인된 1회 정리 대상:

- 기존 `ttscore-supabase_supabase-db` Docker volume

### 변경 내용

- Docker Desktop 상태, 현재 Compose 프로젝트 목록, `ttscore-supabase_supabase-db`의 label·mount 사용 컨테이너를 먼저 읽기 전용으로 확인한다.
- 레거시 volume이 컨테이너에 연결돼 있거나 소유 관계가 불명확하면 삭제하지 않고 상황을 보고한다. 미점유와 정확한 대상이 확인된 경우에만 `ttscore-supabase_supabase-db` 하나를 1회 삭제하며 고유 `{N}` 프로젝트의 자원은 건드리지 않는다.
- 현재 worktree의 `.env.local`은 Task #58의 포트 선택 결과를 사용한다. 두 번째 프로젝트는 Git 제외 임시 환경파일에 별도 API·DB 포트를 지정하되 비밀값은 로그나 단계 보고서에 기록하지 않는다.
- 첫 프로젝트는 `pnpm supabase:up -- -p ttscore-supabase-74`로, 두 번째 프로젝트는 동일한 Stage 1 실행 계약과 별도 환경파일을 적용한 `docker compose -p ttscore-supabase-7402` 명령으로 동시에 기동한다.
- 두 프로젝트의 container·network label, 호스트 API·DB 포트, DB mount를 비교해 서로 독립적이고 두 DB 데이터 경로가 tmpfs이며 Docker volume mount가 없음을 확인한다.
- 각 환경값으로 `scripts/verify-local-supabase.mjs`를 실행해 DB 역할, Auth, REST, Realtime, 애플리케이션 스키마 계약을 각각 검증한다.
- 첫 프로젝트 DB에 task 전용 probe 데이터를 만든 뒤 동일한 `-p` 값으로 `down → up`을 수행한다. probe 부재와 역할·Realtime·애플리케이션 스키마 재초기화를 확인한다.
- `.env.local`을 명시적으로 재생성한 뒤 같은 프로젝트명으로 기동해 과거 DB 비밀번호가 남지 않아 Auth·REST가 정상화되는지 확인한다. 로컬 비밀값은 Git 상태와 보고서에 포함하지 않는다.
- 기동 전후 Docker volume 목록을 비교해 두 프로젝트가 named 또는 anonymous DB volume을 만들지 않았는지 확인한다.
- 검증 종료 시 두 프로젝트를 각각의 프로젝트명과 환경파일로 내리고 컨테이너·네트워크가 남지 않았는지 확인한다. 임시 환경파일도 제거하되 기존 worktree나 다른 고유 프로젝트는 변경하지 않는다.

### 검증

```powershell
docker compose ls --format json
docker volume inspect ttscore-supabase_supabase-db
pnpm supabase:up -- -p ttscore-supabase-74
docker compose -p ttscore-supabase-7402 --env-file <임시환경파일> up -d --wait
pnpm supabase:verify
node --env-file=<임시환경파일> scripts/verify-local-supabase.mjs
docker inspect <각 DB 컨테이너>
docker volume ls
pnpm supabase:down -- -p ttscore-supabase-74
docker compose -p ttscore-supabase-7402 --env-file <임시환경파일> down
git diff --check
git status --short
```

- 두 프로젝트가 같은 시간에 healthy 상태이고 각 API·DB 포트, container·network label이 달라야 한다.
- 각 DB의 `/var/lib/postgresql/data` mount type은 `tmpfs`이며 volume mount와 새 DB volume이 없어야 한다.
- 첫 프로젝트의 `down → up` 뒤 probe 데이터는 없어야 하고 전체 초기화·Supabase 계약은 다시 통과해야 한다.
- 새 `.env.local` 비밀번호로 Auth·REST가 정상 기동하고 반복 재시작하지 않아야 한다.
- 레거시 volume 삭제는 정확한 대상·미점유가 확인됐을 때 한 번만 수행하고 결과를 단계 보고서에 기록해야 한다.
- 검증 후 두 프로젝트의 컨테이너·네트워크와 임시 환경파일이 남지 않아야 한다.

### 커밋

```text
Task #74 Stage 2: 병렬 기동과 DB 재초기화 검증
```

## Stage 3 — 사용자 안내와 전체 회귀 검증

### 산출물

신규:

- `mydocs/working/task_74_stage3.md`

수정:

- `README.md`

### 변경 내용

- README의 `pnpm supabase:down` 데이터 보존 설명과 `down --volumes` 수동 초기화 절차를 제거하고, 로컬 DB가 tmpfs라서 `down` 시 폐기된다는 정책으로 교체한다.
- worktree마다 `.env.local`을 별도로 생성하고 `pnpm supabase:up/down -- -p ttscore-supabase-{N}`에서 같은 양의 정수 프로젝트 식별자를 사용하도록 안내한다.
- 서로 다른 worktree는 고유 프로젝트명과 자동 선택된 서로 다른 API·DB 포트를 사용하므로 동시에 실행할 수 있음을 설명한다.
- `.env.local`을 `--force`로 재생성할 때 DB volume 정리가 필요하지 않으며 다음 기동이 새 역할·스키마를 초기화한다는 동작을 명시한다.
- 전체 자동 테스트와 최종 단일 프로젝트 Supabase 기동·계약 검증을 다시 실행한다.
- 검증 종료 시 Task #74 프로젝트를 내리고 실행 중인 로컬 서버·컨테이너를 남기지 않는다.

### 검증

```powershell
pnpm lint
pnpm test
pnpm supabase:up -- -p ttscore-supabase-74
pnpm supabase:verify
pnpm supabase:down -- -p ttscore-supabase-74
docker compose ls --format json
git diff --check
git status --short
```

- README의 명령 예시는 실제 래퍼 계약과 일치하고 고유 프로젝트명, 동일한 `up/down` 식별자, 별도 포트 환경을 설명해야 한다.
- 로컬 데이터 보존, named volume, `down --volumes`가 필요한 것처럼 오해할 기존 안내가 남지 않아야 한다.
- `pnpm lint`, 전체 `pnpm test`, `pnpm supabase:verify`가 통과해야 한다.
- 검증 후 `ttscore-supabase-74` 컨테이너·네트워크가 실행 상태로 남지 않아야 한다.

### 커밋

```text
Task #74 Stage 3: 비영속 병렬 실행 안내와 회귀 검증
```

## 검증

- 각 Stage 검증 명령은 해당 단계 보고서 작성 전에 실행한다.
- 실패한 검증은 단계 완료로 처리하거나 커밋하지 않는다.
- 단계 보고서는 해당 Stage의 소스·문서 변경과 같은 커밋에 포함한다.
- Docker 실행이 필요 없는 Stage 1의 결정적 테스트와 실제 병렬 기동·데이터 폐기를 확인하는 Stage 2 환경 검증을 분리해 기록한다.
- 명령이나 로그에 `.env.local`과 임시 환경파일의 비밀번호·키를 출력하지 않는다.
- Stage 2의 파괴적 정리는 승인된 레거시 `ttscore-supabase_supabase-db` volume 하나로 제한하고 다른 프로젝트의 컨테이너·네트워크·volume은 변경하지 않는다.
- 승인된 파일 밖 변경, 외부 의존성 추가, 사용자 실행 계약 변경이 필요하면 구현계획서를 먼저 갱신하고 작업지시자 승인을 받는다.

## 커밋

- Stage 1: Compose·실행 래퍼·자동 테스트와 `mydocs/working/task_74_stage1.md`
- Stage 2: 실제 병렬·재초기화 검증 결과와 `mydocs/working/task_74_stage2.md`
- Stage 3: README·전체 회귀 검증 결과와 `mydocs/working/task_74_stage3.md`
- 커밋 메시지는 각 Stage에 지정한 `Task #74 Stage {N}: ...` 형식을 사용한다.

## 단계 의존성

- Stage 2는 Stage 1의 비영속 mount, 실행 래퍼, 자동 테스트와 단계 보고서가 승인된 뒤 진행한다.
- Stage 2의 레거시 volume 정리는 대상·미점유 확인 뒤에만 수행한다.
- Stage 3은 Stage 2의 병렬 기동, 재초기화, volume 부재 검증과 단계 보고서가 승인된 뒤 진행한다.
- 최종 결과보고서와 PR 게시 절차는 Stage 3 보고서 승인 뒤 `task-final-report` 절차로 진행한다.
- 승인된 범위 조정에 따라 레거시 volume 미삭제는 최종 보고와 PR 게시를 막지 않는다.

## 위험과 대응

- **사용자 인수 전달 차이**: pnpm이 `--` 뒤 인수를 전달하는 실제 형태를 Stage 1에서 CLI 테스트하고, 래퍼는 허용된 `-p` 한 쌍 외 인수를 거부한다.
- **잘못된 프로젝트명으로 잔류 자원 생성**: 프로젝트명 형식을 실행 전에 제한하고 README와 검증 명령에서 `up/down`의 같은 값을 한 쌍으로 사용한다.
- **병렬 포트 충돌**: 두 번째 스택 기동 전에 두 환경의 API·DB 포트가 모두 다르고 사용 가능한지 확인한다.
- **다른 worktree 자원 훼손**: 고유 Compose label로 대상 프로젝트를 구분하고 Stage 2 종료·삭제 명령은 Task #74의 두 프로젝트와 승인된 레거시 volume 하나에만 적용한다.
- **tmpfs 메모리 사용량**: 테스트 데이터 규모를 최소화하고 검증 종료 즉시 두 프로젝트를 내린다.
- **Docker 환경 의존 실패**: 자동 테스트와 실제 Docker 검증을 분리해 실패 원인을 구분하고, Docker Desktop 또는 이미지 문제를 코드 계약 통과로 기록하지 않는다.

## 승인 요청 사항

- Stage 1의 tmpfs 전환, 고정 프로젝트명 제거, `-p ttscore-supabase-{N}` 실행 래퍼와 결정적 자동 테스트
- Stage 2의 두 고유 프로젝트 병렬 기동, `down → up` 데이터 폐기, 새 환경값 초기화와 레거시 volume 1회 정리 절차
- Stage 3의 README 위치·내용과 전체 회귀 검증
- Stage별 산출물, 검증 명령, 커밋 메시지와 각 단계 승인 게이트

승인 후 Stage 1만 구현하고 완료보고서와 함께 커밋한 뒤 다음 Stage 승인을 요청한다.
