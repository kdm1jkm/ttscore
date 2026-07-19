# 수행계획서 — 사용자용 자동 랜덤 식별자 기반 devup·produp 및 단일 Docker Compose 통합

GitHub Issue: [#96](https://github.com/kdm1jkm/ttscore/issues/96)

## 목적

사용자가 타스크 번호나 실행 식별자를 직접 입력하지 않고 `pnpm devup` 또는
`pnpm produp`만 실행해 로컬 개발·운영 확인 환경을 시작할 수 있게 한다. 각 실행은
내부에서 새로운 랜덤 식별자와 독립된 포트를 만들고, 종료 시 자신이 만든 Compose
자원과 임시 환경값을 정리한다.

동시에 에이전트의 검증 계약은 변경하지 않는다. Issue 번호 `N`을 사용하는 에이전트
실행은 Next.js HTTP 포트 `10000 + N`을 명시하고, Compose project에도 타스크 번호를
명시적으로 전달한다.

## 배경

현재 `package.json`의 로컬 진입점은 `dev`, `start`, `env:local`, `supabase:up/down`,
`local:final`로 나뉘어 있다. `local:final`은 타스크 번호 또는 branch 추론에 의존하고
`docker-compose.yml`과 `docker-compose.local-final.yml`을 함께 사용한다. 일반 로컬
Supabase 실행도 사용자가 `ttscore-supabase-{N}` project명을 직접 입력해야 한다.

Task #82와 현재 `mydocs/manual/task_workflow_guide.md`는 에이전트 검증에
`10000 + N` 포트를 사용하도록 정하고, Task #86은 production build/start와 Supabase
Compose를 결합했지만 두 Compose 파일과 타스크 번호 진입점을 남겼다. 이번 task는
사용자 실행 흐름을 자동화하되 이 에이전트 정책과 기존 Supabase lifecycle의 안전한
정리 동작을 보존한다.

## 범위

### 포함

- 인자 없는 `pnpm devup`·`pnpm produp` script와 공통 실행 모듈 구현
- 실행마다 Node crypto 기반 랜덤 식별자 생성
- 실행별 임시 환경 파일과 사용 가능한 host app/API/DB 포트 결정
- 랜덤 식별자를 Compose project에 반영하고 host Next.js 프로세스에 같은 환경값 전달
- `devup`의 개발 서버 실행 및 `produp`의 build·production start 실행
- `docker-compose.local-final.yml` 설정을 단일 `docker-compose.yml`로 통합
- 정상 종료, Ctrl-C, Compose 기동 실패, host app 실패 시 cleanup 구현
- 기존 `local:final` 및 `supabase:up/down`의 에이전트용 타스크 번호·`-p` 계약 호환 확인
- 관련 단위 테스트, Compose 계약 테스트, 실행 순서·cleanup 테스트 추가 또는 갱신
- 사용자 실행 안내를 `README.md`에 갱신하고 에이전트 실행 규칙과 구분

### 제외

- 호스팅 Supabase, production 배포 인프라, CI/CD 변경
- Supabase schema, migration, 인증·RLS 정책 변경
- 로컬 DB 데이터 영속성 정책 변경
- 에이전트용 `10000 + N` 포트와 타스크 번호 기반 Compose `-p` 정책 변경
- 제품 기능, 화면, API 계약 변경
- `mydocs/manual/` 또는 `mydocs/skills/`의 에이전트 정책 본문 변경

## 설계 방향

- 단일 `docker-compose.yml`을 Supabase 서비스 구성의 진실 원천으로 사용한다. 현재
  앱은 Docker image가 없으므로 Next.js는 host foreground 프로세스로 유지하고,
  Compose에는 Supabase lifecycle과 host 앱이 사용할 Auth URL 보정값만 둔다.
- 사용자 실행 모듈은 매 invocation마다 안전한 랜덤 문자열을 생성해
  `ttscore-dev-{id}` 또는 `ttscore-prod-{id}` project명을 만든다. 사용자는 식별자를
  인자로 전달하지 않는다.
- 사용자 경로는 기존 `.env.local`을 강제 덮어쓰지 않고 실행 전용 임시 env 파일을
  생성한다. 기존 local port selection을 재사용하되 app port도 별도로 확보하고,
  Compose와 host Next.js에 동일한 실행 환경을 주입한다.
- 실행이 끝나면 동일한 project에 `down --remove-orphans`를 실행하고 임시 env 파일을
  제거한다. cleanup 실패는 원래 실행 실패와 함께 보고한다.
- 에이전트 경로는 자동 랜덤 식별자 경로와 분리한다. `local:final`은 Issue 번호로
  app port `10000 + N`과 Compose project를 계산하고, `supabase:up/down`은 사용자가
  전달한 타스크 번호 기반 `-p`를 계속 검증한다.
- Compose의 `APP_PORT`는 사용자 경로에서 명시적으로 전달하고 standalone Supabase
  실행을 깨뜨리지 않는 기본값 또는 호환 가능한 설정을 사용한다.
- Windows에서 Ctrl-C가 child process와 cleanup에 전달되는 기존 패턴을 재사용하고,
  랜덤 ID·포트·cleanup 상태를 테스트에서 주입 가능하게 만든다.

## 문서 위치 판단

이번 task는 사용자가 직접 실행할 명령을 공개적으로 안내해야 하므로 기존 공식 문서
루트인 `README.md`를 선택한다. `mydocs/manual/`은 제품 사용자 문서가 아니라
Hyper-Waterfall 운영 절차이므로 새 사용자 실행 안내를 추가하지 않는다.

| 파일 | 분류 | 대상 독자 | 선택 위치 | 대안 위치 | 선택 이유 |
|---|---|---|---|---|---|
| `README.md` | 공식 사용자·기여자 실행 문서 | 사용자·기여자·에이전트 | `README.md` | `mydocs/manual/` | 저장소의 기존 로컬 실행 진입점이며 사용자가 바로 참고하는 문서다. |
| `mydocs/manual/task_workflow_guide.md` | 에이전트 운영 매뉴얼 | 작업 에이전트 | 변경 없음 | `README.md` | 기존 `10000 + N` 정책을 유지하므로 이번 task에서는 검증만 한다. |

## 예상 변경 파일

신규:

- `scripts/local-up.mjs` 또는 동일 역할의 공통 로컬 실행 모듈
- `tests/local-up.test.ts` 또는 기존 관련 테스트 파일

수정:

- `package.json`
- `docker-compose.yml`
- `scripts/local-final.mjs`
- `scripts/local-supabase.mjs`
- `tests/local-final.test.ts`
- `tests/local-supabase.test.ts`
- `tests/docker-compose.test.ts`
- `README.md`

삭제 또는 대체 검토:

- `docker-compose.local-final.yml`

이번 task 산출물:

- `mydocs/orders/20260719.md`
- `mydocs/plans/task_96.md`
- `mydocs/plans/task_96_impl.md`
- `mydocs/working/task_96_stage{N}.md`
- `mydocs/report/task_96_report.md`

## 잠정 단계

- **Stage 1 — 공통 실행 계약과 단일 Compose 구성**
  - 랜덤 ID, 실행별 env/포트, Compose project 및 base compose 계약을 구현한다.
  - 입력 없는 실행, 식별자 격리, Compose config와 기존 Supabase wrapper 회귀를 검증한다.
- **Stage 2 — 개발 실행 `devup` 구현**
  - 개발 서버와 Supabase를 하나의 foreground lifecycle로 묶고 interruption·실패 cleanup을 구현한다.
  - 명령 순서, 환경 전달, 실제 HTTP 응답과 자원 종료를 검증한다.
- **Stage 3 — 운영 실행 `produp` 및 에이전트 호환성**
  - build·production start 흐름을 통합하고 기존 `local:final`의 `10000 + N` 및 Compose `-p` 계약을 단일 Compose 기준으로 보존한다.
  - production start 실패·Ctrl-C·Compose 실패와 기존 관련 테스트를 검증한다.
- **Stage 4 — 문서·통합 검증·단계 산출물 정리**
  - README의 사용자/에이전트 실행 안내를 분리하고 전체 테스트·lint·build 및 Docker 수동 시나리오를 수행한다.
  - 포트 `10096`을 사용하는 에이전트 검증 기록과 cleanup 상태를 남긴다.

## 검증 계획

### 단계별 검증

- Stage 1
  - `node --test tests/docker-compose.test.ts tests/local-supabase.test.ts`
  - `pnpm test`
  - `docker compose config --quiet`
- Stage 2
  - `node --test tests/local-up.test.ts`
  - `pnpm devup` 실행 후 HTTP 응답 확인
  - Ctrl-C 후 실행별 Compose project와 container/network가 남지 않는지 확인
- Stage 3
  - `node --test tests/local-final.test.ts tests/local-up.test.ts`
  - `pnpm build`
  - 에이전트 포트 `10096`에서 `pnpm dev -p 10096` 및 `pnpm start -p 10096` 실행·응답·종료 확인
  - `pnpm produp` 실행 후 production HTTP 응답과 cleanup 확인
- Stage 4
  - `pnpm lint`
  - `pnpm test`
  - `pnpm build`
  - `pnpm verify`
  - `git diff --check`
  - `git status --short`

### 통합 검증

- `pnpm devup`과 `pnpm produp`은 인자 없이 각각 새로운 랜덤 식별자를 만든다.
- 연속 또는 동시 실행에서 Compose project와 동적 포트가 충돌하지 않는다.
- 정상 종료·Ctrl-C·실패 후 실행 자원이 정리된다.
- 단일 `docker-compose.yml`만으로 사용자와 에이전트 Compose 흐름이 동작한다.
- Issue #96의 사용자 수용 기준과 기존 에이전트 `10000 + N`·Compose `-p` 정책을 모두 만족한다.
- PR 준비 전 `git status --short`가 비어 있고 `git diff --check`가 통과한다.

## 리스크

- **동적 포트 경쟁**: 포트 확인 직후 다른 프로세스가 선점할 수 있다. 실행별 포트를
  예약 가능한 방식으로 확보하고, 기동 실패 시 자동으로 다른 포트로 조용히 바꾸지
  않고 원인과 cleanup 결과를 보고한다.
- **임시 env와 비밀값 노출**: 실행별 env 파일에 local secret이 들어간다. OS 임시
  경로와 제한된 파일 권한을 사용하고, 성공·실패·중단 모든 경로에서 삭제한다.
- **Compose 통합 회귀**: overlay 제거 시 standalone Supabase 실행이 깨질 수 있다.
  `APP_PORT` 기본 동작과 `supabase:up/down`의 명시적 `-p`를 별도 계약 테스트한다.
- **Windows signal 전달**: child process가 종료되지 않거나 cleanup이 누락될 수 있다.
  기존 `runCommand` signal forwarding을 재사용하고 실제 Ctrl-C 시나리오를 수행한다.
- **랜덤 project name 규칙**: Compose 식별자에 허용되지 않는 문자가 들어갈 수 있다.
  crypto 출력은 Compose 허용 문자로 정규화하고 길이·충돌·로그 표시 형식을 테스트한다.

## 승인 요청 사항

- 사용자 명령은 인자 없는 `pnpm devup`·`pnpm produp`로 고정하고 매 실행 시 내부 랜덤 식별자를 생성하는 방향
- 사용자 경로에서는 실행 전용 임시 env와 동적 포트를 사용하며 기존 `.env.local` 보호를 유지하는 방향
- `docker-compose.local-final.yml`을 제거하고 단일 `docker-compose.yml`로 통합하는 범위
- host Next.js + Supabase Compose 구조를 유지하고 앱 자체를 Docker image로 만들지 않는 범위
- 에이전트 검증의 `10000 + N` 및 타스크 번호 기반 Compose `-p` 정책을 변경하지 않는 범위

수행계획 승인 후 `task_96_impl.md`에서 단계별 파일, 검증 명령, 커밋 메시지를 구체화한다.
