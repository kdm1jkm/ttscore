# Task #181 구현계획서

수행계획서: [`task_181.md`](task_181.md)
GitHub Issue: [#181](https://github.com/kdm1jkm/ttscore/issues/181)

## 단계 개요

| Stage | 제목 | 주요 산출 | 검증 |
|---|---|---|---|
| 1 | 잔존 경계 재현과 CLI 종료 계약 구현 | `scripts/local-up.mjs`, `tests/integration/local/local-up.test.ts`, 필요 시 process fixture | 실제 child process bounded 종료, targeted test |
| 2 | dev/prod 사용자 흐름과 교차 경로 검증 | 조건부 `package.json`·`README.md`, 사용자 흐름 검증 결과 | `devup`·`produp` Ctrl-C smoke, 전체 test |
| 3 | 통합 검증과 최종 정합성 확인 | 통합 검증 결과와 Stage 3 보고서 | lint, test, build, port 10181 dev/start, diff check |
| 4 | 실사용 피드백 기반 모든 CLI 결과 종료 보장 | `scripts/local-up.mjs`, process fixture·integration test, Stage 4 보고서 | 정상 0·인터럽트 130·실패 1 process close, 전체 검증 |
| 5 | Windows 배치 셸 Ctrl-C 프롬프트 제거 | `scripts/local-up.mjs`, integration test, Stage 5 보고서 | Windows raw Ctrl-C 변환, 내부 pnpm 미사용, 단일 Ctrl-C dev/prod smoke, 전체 검증 |

## 문서 위치 확인

| 파일 | 수행계획서상 선택 위치 | Stage 산출물 경로 | 일치 여부 | 비고 |
|---|---|---|---|---|
| `README.md` (조건부) | 저장소 루트 | `README.md` | OK | 사용자-visible 종료 계약이 달라질 때만 기존 섹션을 수정한다. |
| 계획·단계·최종 보고서 | `mydocs/` 표준 하위 폴더 | `mydocs/plans/`, `mydocs/working/`, `mydocs/report/` | OK | 별도 제품 문서나 manual은 만들지 않는다. |

## Stage 1 — 잔존 경계 재현과 CLI 종료 계약 구현

### 산출물

신규:

- `tests/fixtures/local-up-process-fixture.mjs` (독립 프로세스 검증이 필요할 때)
- `mydocs/working/task_181_stage1.md`

수정:

- `scripts/local-up.mjs`
- `tests/integration/local/local-up.test.ts`

### 변경 내용

- 현재 흐름의 `Next.js 종료 -> Compose down 완료 -> 임시 환경 cleanup -> 최상위
  프로세스 상태`를 process ID와 단계 표식으로 재현한다.
- 내부 `runLocalUp()` 반환 이후에도 남는 경계가 Node CLI인지 외부 pnpm인지 구분한다.
- 최상위 CLI lifecycle을 함수로 분리해 정상, 실패, 인터럽트 결과의 종료 code와 출력
  계약을 주입 가능한 형태로 검증한다.
- 인터럽트 시 모든 cleanup이 settle된 뒤 최상위 실행 경계를 명시적으로 종료한다.
  cleanup 전 `process.exit()` 호출이나 임의 timer 기반 종료는 사용하지 않는다.
- fixture를 별도 Node process로 spawn해 cleanup 완료 표식 이후 bounded timeout 안에
  실제 `close`가 발생하는지 검증한다.
- `runCommand`의 signal listener 제거와 기존 정상·실패 cleanup 회귀를 함께 확인한다.

### 검증

```bash
node --test tests/integration/local/local-up.test.ts
node --test tests/integration/local/local-final.test.ts
git diff --check
```

### 커밋

```text
Task #181 Stage 1: Ctrl-C cleanup 후 CLI 종료 보장
```

## Stage 2 — dev/prod 사용자 흐름과 교차 경로 검증

### 산출물

신규:

- `mydocs/working/task_181_stage2.md`

수정 가능:

- `package.json` — 실제 재현에서 외부 pnpm script 경계 변경이 필요할 때만
- `README.md` — 사용자-visible 종료 code 또는 메시지 계약이 달라질 때만
- `tests/integration/local/local-up.test.ts` — dev/prod 교차 경로 보강이 필요할 때

### 변경 내용

- Stage 1 수정이 dev와 prod의 정상, host 실패, Compose 실패, Ctrl-C 경로에서 같은
  cleanup/종료 후조건을 만드는지 확인한다.
- Docker Desktop 환경에서 `pnpm devup`과 `pnpm produp`을 각각 실행하고 실제 Ctrl-C
  후 터미널 제어 반환, 관련 Node/pnpm process 종료, 선택 app port 해제, Compose
  project/container/network 미잔존, 임시 환경 삭제를 확인한다.
- 외부 pnpm process만 남는 것으로 확인된 경우에 한해 package script 진입점을 최소
  조정하고 process-level 회귀 테스트를 추가한다.
- 사용 명령이나 관찰 가능한 종료 의미가 달라진 경우에만 README의 기존 사용자 실행
  문구를 최소 수정한다.

### 검증

```bash
node --test tests/integration/local/local-up.test.ts
pnpm devup
pnpm produp
pnpm test
docker compose ls
git diff --check
```

실제 smoke에서는 각 명령의 readiness 이후 Ctrl-C를 입력한다. 종료 후 해당 실행의
PID, 선택 app port와 `ttscore-dev-*`/`ttscore-prod-*` project만 확인하며 다른 worktree
소유 자원은 중단하지 않는다.

### 커밋

```text
Task #181 Stage 2: devup·produp 종료 흐름 검증
```

## Stage 3 — 통합 검증과 최종 정합성 확인

### 산출물

신규:

- `mydocs/working/task_181_stage3.md`

수정:

- Stage 1·2 변경 파일 중 검증에서 확인된 Task #181 범위의 회귀만 보정

### 변경 내용

- 전체 lint/test/build를 실행해 subprocess 변경이 다른 local runner와 애플리케이션
  build에 영향을 주지 않았는지 확인한다.
- Task #181 고정 port `10181`에서 직접 Next.js dev와 production start를 순차 실행해
  HTTP 응답과 Ctrl-C 이후 port 해제를 기록한다.
- targeted process 종료 테스트와 실제 Docker smoke 결과를 수용 기준별로 대조한다.
- diff와 문서 위치, 계획 범위, working tree 상태를 확인한다.

### 검증

```bash
pnpm lint
pnpm test
pnpm build
pnpm dev -p 10181
pnpm start -p 10181
git diff --check
git status --short
```

`pnpm dev -p 10181`과 `pnpm start -p 10181`은 동시에 실행하지 않는다. 각 서버의 HTTP
응답을 확인한 뒤 Ctrl-C로 종료하고 port `10181` listener가 해제됐는지 확인한다.
port가 이미 점유 중이면 다른 port로 이동하지 않고 원인을 보고한다.

### 커밋

```text
Task #181 Stage 3: 통합 검증과 종료 계약 확정
```

## Stage 4 — 실사용 피드백 기반 모든 CLI 결과 종료 보장

### 산출물

신규:

- `mydocs/working/task_181_stage4.md`

수정:

- `scripts/local-up.mjs`
- `tests/fixtures/local-up-process-fixture.mjs`
- `tests/integration/local/local-up.test.ts`
- `mydocs/report/task_181_report.md`

### 변경 내용

- 사용자가 실제 재검증에서 실패를 보고한 결과를 반영한다. Ctrl-C가 Next.js에만
  전달되고 부모 local-up이 host 종료를 `interrupted: false`로 받을 수 있는 경로를
  명시적으로 방어한다.
- `runLocalUpCli`는 `runLocalUp`의 cleanup 완료 뒤 성공 code 0, 인터럽트 code 130,
  실패 code 1을 모두 `exitProcess`에 전달한다. 실패 메시지도 종료 전에 동기 출력해
  활성 handle 유무와 관계없이 최상위 process가 닫히게 한다.
- process fixture를 정상·인터럽트 결과로 확장하고, 활성 handle이 남은 정상 종료도
  bounded timeout 안에 code 0으로 `close`되는지 검증한다.
- 입력 오류와 실행 실패가 code 1로 명시 종료되고 출력·cleanup 순서가 보존되는지
  integration test로 고정한다.

### 검증

```bash
node --test tests/integration/local/local-up.test.ts
node --test tests/integration/local/local-final.test.ts
pnpm lint
pnpm test
pnpm build
git diff --check
git status --short
```

### 커밋

```text
Task #181 Stage 4: 모든 CLI 결과의 최상위 종료 보장
```

## Stage 5 — Windows 배치 셸 Ctrl-C 프롬프트 제거

### 산출물

신규:

- `mydocs/working/task_181_stage5.md`

수정:

- `scripts/local-up.mjs`
- `tests/integration/local/local-up.test.ts`
- `mydocs/report/task_181_report.md`

### 변경 내용

- 사용자 재검증 출력의 `Terminate batch job (Y/N)?`은 cleanup 이후 Node event loop가
  아니라 Windows `cmd.exe` package-script 경계가 첫 Ctrl-C를 대화형 확인으로 가로채는
  문제로 기록한다.
- 실제 process tree에서 최외곽 `cmd.exe`가 저장소 package script가 아니라 Scoop/Corepack
  pnpm 런처에 속해 저장소 설정으로 제거할 수 없음을 구분한다.
- Windows interactive TTY에서는 stdin을 실행 중에 raw mode로 전환해 Ctrl-C 키를
  local-up이 직접 받고 SIGINT cleanup 신호로 변환한다. 종료 전에 원래 terminal mode와
  pause 상태를 복원해 부모 `cmd.exe`에는 `CTRL_C_EVENT`가 발생하지 않게 한다.
- local-up이 실행하는 내부 `pnpm dev/build/start`는 `process.execPath`로 저장소의 Next
  CLI를 직접 실행한다. Compose 명령, app 인수·환경, build/dev/start 순서와
  package.json의 직접 사용자 명령은 유지한다.
- 자동 테스트는 dev와 prod 실행 계획이 동일 Next CLI 경로와 기존 포트 인수를 사용하고,
  raw Ctrl-C가 SIGINT로 한 번 변환된 뒤 terminal mode가 복원되는 계약을 고정한다.
- 실제 Windows smoke는 별도 console의 TTY에 Ctrl-C 키 입력을 한 번만 기록하고
  down·완료 출력, 정상 code 0, `Terminate batch job`·`ELIFECYCLE` 미출력, 최상위
  command 반환, 관련 process·port·Compose 자원 미잔존을 확인한다. 실제 실행 또는
  cleanup 실패만 code 1로 반환한다.

### 검증

```bash
node --test tests/integration/local/local-up.test.ts
node --test tests/integration/local/local-final.test.ts
pnpm devup
pnpm produp
pnpm lint
pnpm test
pnpm build
docker compose ls
git diff --check
git status --short
```

### 커밋

```text
Task #181 Stage 5: Windows 단일 Ctrl-C 종료 보장
```

## 검증

- 각 Stage 검증 명령은 단계 보고서 작성 전에 실행한다.
- 실패한 검증은 단계 완료로 처리하지 않으며 같은 Stage 안에서 원인을 해결한다.
- 자동 테스트는 내부 함수의 반환뿐 아니라 별도 child process의 실제 `close`와 종료
  code를 검증한다.
- 실제 Ctrl-C smoke는 cleanup 출력만으로 성공 처리하지 않고 최상위 command 반환,
  process, port, Compose project, 임시 환경 후조건을 모두 확인한다.
- `devup`·`produp`의 랜덤 port 정책과 직접 Next.js 검증 port `10181`을 혼동하지 않는다.
- 계획 범위나 문서 위치 변경이 필요하면 구현계획서를 먼저 보정한다. 작업지시자가
  최종보고서까지 연속 승인했으므로 승인된 문제 정의와 제외 범위를 벗어나지 않는
  보정만 진행한다.

## 커밋

- 단계 커밋은 단계 산출물과 `mydocs/working/task_181_stage{N}.md`를 함께 묶는다.
- Stage 1: `Task #181 Stage 1: Ctrl-C cleanup 후 CLI 종료 보장`
- Stage 2: `Task #181 Stage 2: devup·produp 종료 흐름 검증`
- Stage 3: `Task #181 Stage 3: 통합 검증과 종료 계약 확정`
- Stage 4: `Task #181 Stage 4: 모든 CLI 결과의 최상위 종료 보장`
- Stage 5: `Task #181 Stage 5: Windows 단일 Ctrl-C 종료 보장`

## 단계 의존성

- Stage 2는 Stage 1에서 실제 잔존 경계와 종료 code 계약이 확정되고 targeted test가
  통과한 뒤 진행한다.
- Stage 3은 Stage 2에서 dev/prod 실제 사용자 흐름의 후조건이 확인된 뒤 진행한다.
- Stage 4는 Stage 3·최종보고서 완료 뒤 사용자가 실제 환경 실패를 보고하고 보정 방향을
  승인해 추가한다.
- Stage 5는 Stage 4·최종보고서 갱신 뒤 사용자가 `Terminate batch job (Y/N)?`과 두 번의
  Ctrl-C 필요를 재현하고 Windows batch shell 제거 방향을 승인해 추가한다.
- 최종 보고서는 Stage 5 완료 커밋과 clean working tree 확인 후 갱신한다.

## 위험과 대응

- **강제 종료로 cleanup 누락**: 최상위 종료 처리는 Compose down과 임시 환경 cleanup
  promise가 모두 settle된 뒤에만 호출하며 cleanup 실패 전달 테스트를 유지한다.
- **실제 원인과 다른 수정**: PID, 단계 표식과 child `close` 결과로 Node CLI와 외부
  pnpm 경계를 분리한 뒤 확인된 경계만 수정한다.
- **출력 truncation**: 명시적 process 종료가 필요하면 stdout/stderr 완료 메시지와 오류
  전달을 process-level test에서 확인한다.
- **local-final 회귀**: `runCommand`가 공유되므로 `local-final.test.ts`를 Stage 1부터
  targeted regression에 포함하되 `local-final` 동작 자체는 변경하지 않는다.
- **Windows/POSIX 차이**: Windows 실제 smoke와 플랫폼 대역 자동 테스트를 병행하고
  POSIX SIGINT/SIGTERM 전달 계약을 보존한다.
- **환경 의존 검증**: node_modules가 없으므로 Stage 검증 전 frozen lockfile 설치가
  필요하다. Docker 또는 pnpm 실패는 성공으로 간주하지 않고 환경 원인과 재시도 결과를
  보고한다.
- **외부 pnpm 런처 경계**: Scoop/Corepack의 `corepack.cmd`는 저장소 설정으로 제거할 수
  없다. Windows TTY raw input으로 Ctrl-C console event 생성을 막고, 비대화형 stdin에서는
  기존 SIGINT/SIGTERM signal 경로를 유지한다.

## 승인 요청 사항

- 사용자 피드백으로 확장한 5개 Stage 분할과 각 Stage 산출물·검증·커밋 메시지
- Stage 1에서 cleanup 완료 뒤의 최상위 CLI 종료만 수정하고 process-level test로
  고정하는 방향
- Stage 2에서 실제 재현 결과가 요구할 때만 `package.json`과 README를 수정하는 조건
- Stage 3에서 고정 port `10181` dev/start와 전체 검증을 수행하는 범위
- Stage 4에서 정상·인터럽트·실패 모든 CLI 결과를 cleanup 뒤 명시 종료하는 범위
- Stage 5에서 Windows TTY raw Ctrl-C 처리와 Next CLI 직접 실행으로 batch prompt를
  제거하고 단일 Ctrl-C를 실제 검증하는 범위
- `local:final`, Compose 순서·구성, Next.js 하위 process 종료, 랜덤 port 정책을 변경하지
  않는 제외 범위

작업지시자가 두 번째 실사용 실패 피드백과 Stage 5 보정 방향을 승인했으므로 계획
갱신을 커밋한 뒤 Stage 5 구현·검증과 최종보고서 갱신까지 진행한다.
