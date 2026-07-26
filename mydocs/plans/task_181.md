# Task #181 수행계획서

GitHub Issue: [#181](https://github.com/kdm1jkm/ttscore/issues/181)

## 목적

`pnpm devup`과 `pnpm produp`에서 사용자가 host 애플리케이션 실행 중 Ctrl-C를
입력했을 때 Next.js 종료와 Compose cleanup이 끝난 뒤 최상위 `local-up` CLI 및 이를
호출한 pnpm 명령까지 제한 시간 안에 종료되도록 한다.

cleanup 호출 여부만 확인하는 현재 내부 함수 테스트를 실제 프로세스 종료 계약까지
확장한다. 정상 종료, 오류 종료, 인터럽트 종료에서 기존 Compose project와 임시 환경
정리 동작은 유지한다.

## 배경

현재 `scripts/local-up.mjs`의 `runCommand`는 SIGINT/SIGTERM을 받아 foreground child에
신호를 전달하고 child의 `close`를 기다린다. `runLocalUp`은 이후 Compose
`down --remove-orphans`와 임시 환경 디렉터리 삭제를 완료하며, 최상위 진입점은
인터럽트 결과에 `process.exitCode = 130`을 설정한다.

관찰된 문제는 Next.js와 Compose가 남는 것이 아니라, 이 cleanup 이후 최상위
스크립트 또는 외부 pnpm 실행 경계가 종료되지 않아 터미널 프롬프트가 반환되지 않는
것이다. 기존 Task #96과 #104는 내부 runner의 cleanup과 Compose 잔존 여부를 검증했지만
Windows 터미널과 pnpm wrapper를 포함한 실제 CLI 종료는 잔여 위험으로 남겼다. 원인을
이벤트 루프 handle이나 특정 wrapper로 미리 단정하지 않고 실제 잔존 프로세스 경계를
먼저 확인한다.

## 범위

### 포함

- `scripts/local-up.mjs`의 Ctrl-C 처리와 cleanup 이후 최상위 CLI 종료 경계 조사 및 수정
- 실제 child process를 사용해 cleanup 완료 후 CLI가 제한 시간 안에 종료되는지
  확인하는 결정적 통합 테스트
- `devup`과 `produp`의 정상, 실패, 인터럽트 경로 회귀 검증
- 실제 Windows 사용자 흐름에서 최상위 Node/pnpm process, 앱 port, Compose project,
  임시 환경의 잔존 여부 확인
- 조사 결과 외부 pnpm 실행 경계가 원인일 때만 `package.json` script 진입점 최소 조정
- 사용자에게 보이는 종료 계약이 바뀌는 경우에만 README 설명 보정

### 제외

- Docker Compose 기동 순서 변경
- 정상 종료되는 Next.js `dev`/`start` 하위 프로세스 트리 종료 방식 변경
- 랜덤 app/API/DB port 및 Compose project 이름 선택 정책 변경
- Docker service, network, volume 구성 변경
- standalone Supabase와 `local:final` 동작 변경
- 원인과 무관한 공통 subprocess framework 도입 또는 대규모 runner 리팩터링

## 설계 방향

- 먼저 `Next.js 종료 -> Compose down 완료 -> 최상위 프로세스 잔존` 경계를 실제
  process ID와 종료 시점으로 재현해 `local-up.mjs`, Node event loop, 외부 pnpm wrapper
  중 어느 경계가 남는지 확정한다.
- cleanup을 건너뛰는 강제 종료는 허용하지 않는다. Compose down과 임시 환경 삭제가
  모두 settle된 뒤 최상위 실행 경계를 닫는다.
- 인터럽트 종료 의미와 외부 pnpm의 종료 코드 전달을 함께 확인하고, 종료 코드는
  자동 테스트에서 명시적인 계약으로 고정한다.
- 내부 함수의 `interrupted: true`만 확인하지 않고 별도 프로세스로 CLI 경계를 실행해
  bounded timeout 안의 실제 종료를 검증한다. 테스트 전용 production 환경 분기는
  만들지 않고 dependency injection 또는 독립 test fixture를 사용한다.
- Windows에서 확인된 문제를 고치되 POSIX의 SIGINT/SIGTERM 전달과 정상·실패 경로를
  회귀시키지 않는 cross-platform 분기를 유지한다.
- `package.json`과 README는 재현 결과상 필요할 때만 수정한다. 원인이
  `scripts/local-up.mjs` 내부에 한정되면 불필요한 진입점·문서 변경을 하지 않는다.

## 문서 위치 판단

이번 task의 사용자 실행 설명은 이미 저장소 루트 `README.md`의 `devup`·`produp`
섹션이 공식 진실 원천이다. 사용자에게 보이는 종료 의미나 사용법이 바뀌는 경우에만
같은 위치를 필요한 만큼 수정하며, 별도 제품 문서나 `mydocs/manual` 문서를 만들지
않는다. 원인·검증·결정 근거는 task 산출물에 기록한다.

| 파일 | 분류 | 대상 독자 | 선택 위치 | 대안 위치 | 선택 이유 |
|---|---|---|---|---|---|
| `README.md` (조건부) | 공식 사용자 실행 문서 | 사용자·기여자 | 저장소 루트 | `docs/deployment.md` | `devup`·`produp`의 사용법과 cleanup 설명이 이미 README에 있다. |
| `mydocs/plans/task_181*.md`, `mydocs/working/task_181_stage*.md`, `mydocs/report/task_181_report.md` | 작업 산출물 | 내부 작업자·에이전트 | `mydocs/` 표준 하위 폴더 | 공식 문서 루트 | 특정 Issue의 계획·판단·검증 기록이므로 작업 기억 체계에 둔다. |

## 예상 변경 파일

신규:

- `mydocs/plans/task_181.md`
- `mydocs/plans/task_181_impl.md`
- `mydocs/working/task_181_stage{N}.md`
- `mydocs/report/task_181_report.md`
- 실제 프로세스 종료 검증에 필요한 `tests/fixtures/` fixture (필요 시)

수정:

- `scripts/local-up.mjs`
- `tests/integration/local/local-up.test.ts`
- `package.json` (외부 pnpm 진입점이 원인으로 확인된 경우에만)
- `README.md` (사용자에게 보이는 종료 계약 설명이 달라지는 경우에만)

이번 task 산출물:

- `mydocs/plans/task_181.md`
- `mydocs/plans/task_181_impl.md`
- `mydocs/working/task_181_stage{N}.md`
- `mydocs/report/task_181_report.md`

## 잠정 단계

- **Stage 1 — 잔존 경계 재현과 CLI 종료 계약 구현**
  - Windows의 실제 종료 순서와 잔존 process/handle 경계를 확정한다.
  - cleanup 이후 최상위 CLI가 종료되는 최소 수정과 process-level 회귀 테스트를 함께
    구현한다.
  - targeted test로 인터럽트 종료, cleanup 선행, 제한 시간 내 프로세스 종료를 확인한다.
- **Stage 2 — dev/prod 사용자 흐름과 교차 경로 검증**
  - `devup`·`produp`의 정상·실패·Ctrl-C 경로를 확장 검증하고 필요할 때만 package
    진입점과 README를 보정한다.
  - Docker Desktop 환경에서 실제 Ctrl-C 이후 Node/pnpm process, 선택 port, Compose
    project와 임시 환경이 남지 않는지 확인한다.
- **Stage 3 — 통합 검증과 최종 정합성 확인**
  - 전체 lint/test/build와 직접 Next.js dev/start 종료 검증을 수행한다.
  - 변경 diff, 문서 정합성, clean working tree를 확인하고 최종 보고서를 작성한다.
- **Stage 4 — 실사용 피드백 기반 모든 CLI 결과 종료 보장**
  - Ctrl-C가 Next.js에만 전달되어 부모가 일반 종료로 판정하는 경로를 재현한다.
  - cleanup 완료 뒤 성공은 code 0, 인터럽트는 code 130, 실패는 code 1로 최상위 CLI를
    모두 명시 종료한다.
  - 활성 handle이 남은 정상·실패 process fixture와 전체 회귀 검증 후 최종 보고서를
    갱신한다.
- **Stage 5 — Windows 배치 셸 Ctrl-C 프롬프트 제거**
  - 실제 사용자 출력의 `Terminate batch job (Y/N)?`을 Windows `cmd.exe` package-script
    경계 문제로 확정하고 외부 pnpm 런처와 내부 host 실행의 process tree를 각각
    확인한다.
  - 저장소에서 제거할 수 없는 외부 pnpm 배치 런처에는 Ctrl-C console event가
    발생하지 않도록 Windows TTY 입력을 local-up이 직접 처리한다. 내부 host 실행은
    Next CLI를 Node로 직접 호출해 단일 Ctrl-C가 cleanup과 최종 종료까지 완료되도록
    한다.
  - dev/prod 실행 계획, 단일 Ctrl-C smoke, Compose·port·process 미잔존과 전체 회귀를
    검증한 뒤 최종 보고서를 다시 갱신한다.

## 검증 계획

### 단계별 검증

- Stage 1
  - 실제 child process 기반 targeted test에서 cleanup 완료 표식 뒤 제한 시간 안에
    최상위 프로세스가 종료되는지 확인
  - `node --test tests/integration/local/local-up.test.ts`
  - 인터럽트, 정상, 실패 결과별 signal handler 제거와 종료 코드 확인
- Stage 2
  - `pnpm devup` 실제 Ctrl-C smoke 후 해당 Node/pnpm process와 선택 app port 해제,
    `docker compose ls` project 미잔존 확인
  - `pnpm produp` 실제 Ctrl-C smoke 후 같은 종료 후조건 확인
  - `pnpm test`
- Stage 3
  - `pnpm lint`
  - `pnpm test`
  - `pnpm build`
  - `pnpm dev -p 10181` HTTP 응답과 Ctrl-C 종료 후 port 해제 확인
  - `pnpm start -p 10181` HTTP 응답과 Ctrl-C 종료 후 port 해제 확인
  - `git diff --check`
- Stage 4
  - 실제 child process fixture에서 정상 종료가 활성 handle과 무관하게 code 0으로
    닫히는지 확인
  - 인터럽트 code 130과 실패 code 1 명시 종료 회귀 확인
  - `pnpm lint`, `pnpm test`, `pnpm build`, `git diff --check`
- Stage 5
  - 실행 계획 자동 테스트에서 Windows host dev/build/start가 pnpm batch wrapper를
    거치지 않는지 확인
  - Windows TTY raw Ctrl-C 입력의 signal 변환과 terminal mode 복원 자동 테스트
  - 실제 `pnpm devup`·`pnpm produp` readiness 뒤 Ctrl-C 키 입력 1회로 down, 완료 출력,
    정상 code 0 반환과 `Terminate batch job`·`ELIFECYCLE` 미출력 확인
  - app port, Compose project/container/network 미잔존 확인
  - `pnpm lint`, `pnpm test`, `pnpm build`, `git diff --check`

### 통합 검증

- Task #181의 직접 Next.js 검증 port는 `10000 + 181 = 10181`로 고정한다.
  `pnpm dev -p 10181`과 `pnpm start -p 10181`은 같은 port를 사용하며, 점유 중이면
  임의의 다른 port로 바꾸지 않는다.
- `pnpm devup`·`pnpm produp`은 사용자용 랜덤 port 정책을 그대로 사용하되 실제 선택
  port를 확인해 종료 후 listener가 남지 않았음을 기록한다.
- Ctrl-C 뒤 Compose down과 임시 환경 cleanup이 끝난 다음 제한 시간 안에 터미널
  제어가 반환되고 관련 local-up/외부 pnpm process가 남지 않는다.
- 정상 종료, host 실패, Compose 실패 경로의 기존 cleanup 계약이 유지된다.
- `git status --short`가 PR 준비 전 빈 출력이다.
- `git diff --check`가 경고 없이 통과한다.

## 리스크

- **원인 오판**: Node event loop와 외부 pnpm wrapper를 추측으로 고치지 않고 PID와
  종료 시점, 실제 CLI 재현 결과를 먼저 수집한다.
- **cleanup 전 강제 종료**: 명시적 종료가 필요하더라도 Compose down과 임시 환경
  삭제가 settle된 뒤에만 적용하고 cleanup 실패 전달도 보존한다.
- **출력 유실**: 강제 process 종료 방식은 stdout/stderr flush를 생략할 수 있으므로
  완료 메시지와 오류가 전달되는지 process-level test에서 확인한다.
- **플랫폼 회귀**: Windows 수정이 POSIX signal 의미를 바꾸지 않도록 플랫폼별 테스트
  대역과 가능한 실제 환경 검증을 분리한다.
- **실제 Ctrl-C 테스트 불안정성**: 자동 테스트는 deterministic child fixture와 bounded
  timeout을 사용하고, 실제 터미널·Docker smoke는 별도 시나리오로 결과를 기록한다.
- **로컬 도구 상태**: pnpm 또는 Docker Desktop이 사용할 수 없으면 실패를 성공으로
  기록하지 않고 원인과 미검증 범위를 단계 보고서에 남긴다.
- **외부 pnpm 런처 경계**: Scoop/Corepack 설치 형태에서는 저장소 package script보다
  바깥의 `corepack.cmd`가 남는다. 저장소 설정으로 부모 런처를 바꾸는 대신 Windows TTY의
  Ctrl-C 키를 local-up이 raw 입력으로 받아 부모에 console event가 발생하지 않게 한다.

## 승인 요청 사항

- Compose와 Next.js는 이미 종료되며 cleanup 이후 최상위 local-up/pnpm 실행 경계만
  남는다는 문제 정의
- 재현으로 잔존 경계를 확정한 뒤 cleanup 완료 후의 종료 처리만 최소 수정하는 방향
- 실제 프로세스 단위 자동 테스트와 Windows Docker Ctrl-C smoke를 포함하는 검증 범위
- `package.json`과 README는 원인 또는 사용자-visible 계약 변화가 확인될 때만 수정하는
  조건부 범위
- 실사용 피드백에 따라 `interrupted` 분류 여부와 무관하게 cleanup 후 모든 CLI 결과를
  명시 종료하는 Stage 4 보정 범위
- 두 번째 실사용 피드백에 따라 `Terminate batch job (Y/N)?` 프롬프트를 만드는 Windows
  배치 런처에 Ctrl-C console event가 발생하지 않게 하고 Ctrl-C 1회 종료를 검증하는
  Stage 5 보정 범위
- cleanup이 성공한 사용자 Ctrl-C는 의도된 완료로 보고 code 0을 반환하며, 실제 실행
  또는 cleanup 실패만 code 1로 반환하는 종료 의미
- standalone Supabase, `local:final`, Compose 순서·구성, 랜덤 port 정책을 제외하는 범위

승인되면 `task_181_impl.md`에서 단계별 산출물, 검증 명령, 커밋 메시지를 구체화한다.
