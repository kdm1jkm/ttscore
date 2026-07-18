# 수행계획서 — Task #86 빌드 기반 로컬 최종 검증용 Supabase Compose flow 추가

GitHub Issue: [#86](https://github.com/kdm1jkm/ttscore/issues/86)

## 목적

`env:local`로 생성한 로컬 환경값과 `pnpm build` 결과물로, 개발 서버가 아닌 Next.js production `start`와 로컬 Supabase를 함께 검증하는 단일 최종 확인 flow를 추가한다. 앱은 host에서 `pnpm start`로 실행하고 Docker는 Supabase만 담당한다. 작업자는 task 번호 하나만 전달하고, 나머지 Compose project명과 앱 포트를 자동으로 사용한다.

Compose를 detached로 올린 뒤 host 앱을 foreground로 실행하고, start 종료 후 Compose 정리를 하나의 스크립트 경계에 두어 앱·Supabase 컨테이너와 네트워크가 남지 않게 한다. 기존 `env:local`의 비밀값 보호 및 Supabase 포트 자동 선택 정책은 유지하고, task별 앱 포트는 Task #86의 규칙에 따라 `10000 + 86 = 10086`을 사용한다.

## 배경

현재 로컬 검증은 `env:local`, `pnpm build`, Supabase 기동, `pnpm start`를 여러 명령으로 나누어 실행해야 하고, task별 Compose project명과 애플리케이션 포트를 직접 지정해야 한다. 이 방식은 개발 서버 검증과 production build/start 검증을 구분하기 어렵고, Ctrl-C 이후 Docker 부산물 정리도 실행자 책임으로 남는다.

Task #82가 task별 개발·운영 서버 포트 컨벤션을 도입했지만 자동 실행 스크립트는 범위에서 제외했다. Task #74의 비영속 로컬 Supabase Compose와 Task #58의 `.env.local` 포트 자동 선택을 재사용해, 해당 제외 범위를 독립된 최종 검증 flow로 구현한다.

## 범위

### 포함

- task 번호 하나를 받는 로컬 최종 검증 명령과 인자 검증
- `pnpm build` 후 `env:local`을 수행하는 순서 보장
- 호스트에서 만든 `.next` production build를 `pnpm start`로 실행하는 구성
- 로컬 Supabase만 실행하고 host 앱 port를 Auth 설정에 반영하는 전용 Compose overlay
- task 번호 기반 Compose project명과 앱 host port 자동 계산
- `docker compose up -d` 후 host start foreground 실행 및 Ctrl-C/종료 시 Compose 정리
- Docker·Compose invocation, 입력 검증, 종료 정리의 자동 테스트
- README의 실행·포트·종료 안내

### 제외

- 운영 배포 이미지, CI/CD 파이프라인, 호스팅 Supabase 변경
- `pnpm dev` 동작 변경
- 기존 `env:local`의 비밀값 생성·파일 보호·Supabase 포트 선택 정책 변경
- 로컬 테스트 데이터의 보존·백업 기능
- unrelated 애플리케이션 기능 및 데이터 모델 변경

## 설계 방향

- 새 flow는 전용 Node 스크립트와 전용 Compose overlay로 격리해 기존 `docker-compose.yml`과 `pnpm supabase:up/down`의 계약을 깨지 않는다. 앱 Dockerfile이나 app image는 만들지 않는다.
- 명령은 정확히 하나의 양의 정수 task 번호를 받고, 앱 port는 `10000 + N`으로 계산한다. Task #86의 검증 포트는 `10086`이며, 포트 범위를 벗어나면 실행하지 않는다.
- Compose project명은 task 번호를 포함한 flow 전용 이름으로 만들고, `.env.local`의 자동 선택 API·DB 포트는 Supabase 서비스에 그대로 전달한다.
- Compose는 `docker compose up -d`로 Supabase를 background 실행하고, host 앱은 계산된 port에서 `pnpm start`로 foreground 실행한다. Auth site/allow-list는 host 앱 port에 맞춰 overlay에서 보정한다.
- host `pnpm start`가 정상 종료·Ctrl-C·실패하면 스크립트는 동일 project에 `down --remove-orphans`를 수행하며, `.env.local`은 기존 보호 정책에 따라 자동 삭제하지 않는다.
- 구현 전 저장소의 Next.js 16.2.10 로컬 가이드(`node_modules/next/dist/docs/`)에서 현재 `start`, 환경변수, Docker/standalone 관련 규칙을 확인한다.

## 문서 위치 판단

| 파일 | 분류 | 대상 독자 | 선택 위치 | 대안 위치 | 선택 이유 |
|---|---|---|---|---|---|
| `README.md` | 공식 사용자·기여자 실행 문서 | 로컬 개발자·검증자 | `README.md` | `docs/` | 기존 로컬 실행과 Supabase 사용법이 이미 README에 있으므로 동일 진입점에 최종 flow를 추가한다. |
| `mydocs/plans/task_86.md` 및 후속 보고서 | 작업 산출물 | 작업지시자·내부 작업자 | `mydocs/` | `docs/` | 승인·단계·검증 기록이며 제품 문서가 아니므로 Hyper-Waterfall 표준 위치를 사용한다. |

## 예상 변경 파일

신규:

- `scripts/local-final.mjs`
- `docker-compose.local-final.yml`
- `tests/local-final.test.ts`

수정:

- `package.json`
- `README.md`

이번 task 산출물:

- `mydocs/orders/20260718.md`
- `mydocs/plans/task_86.md`
- `mydocs/plans/task_86_impl.md`
- `mydocs/working/task_86_stage{N}.md`
- `mydocs/report/task_86_report.md`

## 잠정 단계

- **Stage 1 — 실행 계약과 결정적 자동 테스트**
  - task 번호, project명, `10086` 계산, Compose invocation, 종료 정리 계약을 확정한다.
  - 인자 검증과 subprocess/Compose 호출 테스트를 작성하고 검증한다.
- **Stage 2 — Host production 앱과 Supabase Compose 통합**
  - 호스트 build 결과물을 `pnpm start`로 실행하고, Docker는 Supabase service만 올린다.
  - Supabase healthcheck·migration과 Auth의 task별 host port `10086`을 연결해 Compose config 및 통합 기동을 검증한다.
- **Stage 3 — 사용자 flow·문서·통합 검증**
- `pnpm build → env:local → compose up -d → pnpm start → Ctrl-C cleanup` 전체 flow와 실패/종료 경계를 완성한다.
  - README를 갱신하고 자동 검증 및 실제 Docker 최종 확인을 수행한다.

## 검증 계획

### 단계별 검증

- Stage 1
  - 관련 Next.js 16.2.10 로컬 가이드 확인
  - `pnpm test -- tests/local-final.test.ts`
  - `pnpm lint`
  - Task #86의 계산 포트가 `10086`인지 확인
- Stage 2
  - `docker compose -f docker-compose.yml -f docker-compose.local-final.yml --env-file .env.local -p {project} config --quiet`
  - `pnpm build`
  - `docker compose up -d` 후 host `pnpm start` 기동, Supabase healthcheck·migration 로그 확인
  - 앱 접근은 `http://127.0.0.1:10086`에서 확인하고, 종료 후 사용한 port와 컨테이너 종료 결과를 기록한다.
- Stage 3
  - `pnpm lint`
  - `pnpm test`
  - `pnpm build`
  - `pnpm local:final -- 86`
  - Ctrl-C 후 `docker compose ps -a`, `docker compose ls`, 포트 점유 상태 확인

### 통합 검증

- `pnpm build` 이후 `env:local`, detached Supabase, host production `pnpm start` 순서가 실행된다.
- 로컬 Supabase와 앱이 task별 project/port로 함께 접근된다.
- Compose는 `-d`로 실행되지만 host start는 foreground이며, start 종료·Ctrl-C 이후 Supabase 컨테이너와 네트워크가 남지 않는다.
- `pnpm dev`가 최종 flow에 사용되지 않는다.
- `git status --short`가 PR 준비 전 빈 출력이다.
- `git diff --check`가 경고 없이 통과한다.

## 리스크

- **host와 컨테이너의 Supabase URL 차이**: host 앱은 `.env.local`의 loopback URL을 사용하고, Compose는 Auth site/allow-list만 host 앱 port에 맞춘다. Docker network 전용 server URL은 추가하지 않는다.
- **Docker Desktop 실행 환경 의존성**: 이미지 pull, 포트 바인딩, Compose healthcheck는 로컬 Docker 상태에 의존한다. 결정적 단위 테스트와 실제 통합 검증을 분리하고, 실패 시 사용한 project·port·정리 결과를 기록한다.
- **Ctrl-C 신호와 Windows subprocess 차이**: Node 스크립트와 Docker Compose의 신호 전달이 플랫폼별로 다를 수 있다. 정상 종료·SIGINT·Compose 실패 각각에서 `down --remove-orphans`가 실행되는지 직접 확인한다.
- **기존 `.env.local` 보호 정책**: 이미 파일이 있으면 `env:local`이 실패할 수 있다. 스크립트가 `--force`나 파일 삭제를 자동으로 선택하지 않고, 실패 원인과 사용자가 선택할 재시도 방법을 명확히 출력한다.

## 승인 요청 사항

- 전용 `local:final` 명령과 host production start·Supabase Compose 구성으로 최종 검증 flow를 추가하는 범위
- Task 번호 기반 앱 포트 공식 `10000 + N`과 Task #86 검증 포트 `10086`
- 기존 Supabase 실행 계약과 `.env.local` 보호 정책을 유지하는 설계
- Ctrl-C 시 Compose project를 정리하되 `.env.local`은 삭제하지 않는 종료 경계
- 수행계획서 승인 후 `task_86_impl.md`에서 단계별 산출물·검증 명령·커밋 메시지를 구체화하는 다음 절차
