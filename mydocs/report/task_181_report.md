# Task #181 최종 결과보고서

GitHub Issue: [#181](https://github.com/kdm1jkm/ttscore/issues/181)

## 작업 요약

- 대상 이슈: #181
- 단계 수: 5
- 작업 목적: `pnpm devup`·`pnpm produp`에서 Ctrl-C 한 번으로 Next.js와 Compose를
  정리하고, 배치 확인 프롬프트나 lifecycle 오류 없이 정상 종료한다.

초기 문제는 Next.js와 Compose가 남는 것이 아니라 cleanup 후 최상위 local-up 또는
외부 pnpm 실행 경계가 종료되지 않는 것이었다. Stage 1~4에서 최상위 lifecycle을
`runLocalUpCli`로 분리하고, cleanup 완료 뒤 모든 결과를 명시 종료하며 완료·오류 출력을
동기 기록하도록 보정했다.

사용자의 재검증에서 `Terminate batch job (Y/N)?` 때문에 Ctrl-C가 두 번 필요하다는
실제 원인이 추가로 드러났다. 프로세스 트리 조사 결과 해당 배치 경계는 저장소 내부가
아니라 Scoop pnpm shim이 Corepack의 `corepack.cmd`를 실행하는 외부 런처였다. Stage 5는
Windows interactive TTY의 Ctrl-C 키를 raw input으로 직접 받아 기존 SIGINT cleanup
경로로 변환한다. 내부 production build와 dev/start는 중첩 pnpm package script 대신
설치된 Next CLI를 Node로 직접 실행한다.

마지막 사용자 피드백에 따라 cleanup이 성공한 Ctrl-C는 오류가 아닌 의도된 완료로
정의했다. `devup`·`produp`은 code 0으로 정상 종료하고, 실제 실행 또는 cleanup 실패만
code 1을 반환한다.

## 변경 파일 목록과 영향 범위

| 경로 | 변경 요약 | 영향 범위 |
|---|---|---|
| `scripts/local-up.mjs` | 최상위 CLI lifecycle과 동기 출력을 분리하고, Windows TTY raw Ctrl-C를 SIGINT로 변환한 뒤 terminal 상태를 복원한다. build/dev/start는 설치된 Next CLI를 `process.execPath`로 직접 실행하며 cleanup 성공은 code 0, 실제 실패는 code 1로 종료한다. | `pnpm devup`, `pnpm produp` 실행·종료 |
| `tests/fixtures/local-up-process-fixture.mjs` | cleanup 뒤 활성 interval handle을 남기는 normal·interrupted·failure 독립 process fixture를 제공한다. | 실제 process `close`, 출력 순서와 종료 code 회귀 검증 |
| `tests/integration/local/local-up.test.ts` | Next 직접 실행 계획, Windows raw Ctrl-C 변환과 terminal 복원, cleanup, 정상 code 0·실패 code 1을 검증한다. | local-up 자동 회귀 테스트 |
| `mydocs/plans/task_181.md` | 문제 정의, 범위, 설계 방향, 문서 위치와 5개 Stage 검증 계획을 기록했다. | Task 수행 기준 |
| `mydocs/plans/task_181_impl.md` | 5개 Stage 산출물·검증·커밋 계획과 최종 Windows TTY/종료 의미를 기록했다. | Task 구현 기준 |
| `mydocs/working/task_181_stage1.md` | 활성 handle이 있는 CLI의 명시 종료 구현과 targeted 검증을 기록했다. | Stage 1 추적 |
| `mydocs/working/task_181_stage2.md` | Windows console dev/prod Ctrl-C smoke와 전체 테스트를 기록했다. | Stage 2 추적 |
| `mydocs/working/task_181_stage3.md` | lint/test/build와 port 10181 dev/start 검증을 기록했다. | Stage 3 추적 |
| `mydocs/working/task_181_stage4.md` | 모든 CLI 결과의 명시 종료 보정과 재검증을 기록했다. | Stage 4 추적 |
| `mydocs/working/task_181_stage5.md` | 외부 pnpm 배치 런처 원인, raw TTY 처리, Next 직접 실행, 단일 Ctrl-C와 code 0 재검증을 기록했다. | Stage 5 추적 |

`package.json`, README, Compose 설정, 랜덤 port·project 정책과 `local:final` 구현은
변경하지 않았다.

## 문서 위치 검증

| 파일 | 계획된 위치 | 실제 위치 | 결과 | 근거 |
|---|---|---|---|---|
| `README.md` (조건부) | 저장소 루트 | 변경 없음 | OK | 사용자 명령과 기존 Ctrl-C cleanup 안내는 유지되며 별도 사용법 추가가 필요하지 않았다. |
| Task 계획서 | `mydocs/plans/` | `mydocs/plans/task_181.md`, `task_181_impl.md` | OK | 특정 Issue의 수행·구현 계획 표준 위치를 사용했다. |
| Stage 보고서 | `mydocs/working/` | `mydocs/working/task_181_stage1.md`~`stage5.md` | OK | 단계별 구현·검증 기록의 표준 위치를 사용했다. |
| 최종 결과보고서 | `mydocs/report/` | `mydocs/report/task_181_report.md` | OK | 장기 보관 최종 보고서 표준 위치를 사용했다. |

새 공식 제품 문서나 `mydocs/manual` 문서는 생성하지 않았다.

## 변경 전·후 정량 비교

| 지표 | 변경 전 | 변경 후 |
|---|---|---|
| local-up integration tests | 11 tests | 15 tests |
| 실제 process 종료 회귀 | 없음 | 활성 handle이 남아도 완료 결과 code 0·실패 code 1로 2초 이내 `close` |
| Windows 사용자 흐름 | Ctrl-C 두 번 및 `Terminate batch job (Y/N)?` 재현 | Ctrl-C 키 1회, batch prompt·`ELIFECYCLE` 없이 code 0 종료 |
| 실제 dev/prod smoke | 내부 cleanup 모의 중심 | `devup`·`produp` readiness→Ctrl-C 키 1회→down→process/port/project 미잔존 |
| 전체 테스트 | Task 시작 전 기준선 미실행 | 최신 `origin/main` merge 후 512 tests, 512 pass, 0 fail |
| production build | Task 시작 전 기준선 미실행 | Next.js 16.2.10 build·TypeScript·정적 page 6개 생성 통과 |
| production source/test diff | 해당 없음 | `local-up.mjs` +83/-16, process fixture +28, local-up test +199/-10 |

## 검증 결과

| 수용 기준 | 결과 |
|---|---|
| `devup`·`produp` host 실행 중 Ctrl-C 후 Compose down 완료 | OK — 별도 Windows TTY에서 readiness 뒤 Ctrl-C key down/up 한 쌍만 기록했고 두 흐름 모두 down과 완료 메시지를 확인했다. |
| Ctrl-C 한 번으로 최상위 pnpm 정상 종료 | OK — 최신 `origin/main` merge 후 dev project `ttscore-dev-c811b5b5826cb1a0`과 prod project `ttscore-prod-e14b0250ad994035` 모두 최상위 code 0으로 종료됐다. 두 번째 Ctrl-C나 `Y/N` 응답은 보내지 않았다. |
| 배치 확인·lifecycle 오류 미출력 | OK — 실제 dev/prod 출력에 `Terminate batch job`과 `[ELIFECYCLE]`이 모두 없었다. |
| local-up 및 외부 pnpm process 미잔존 | OK — 두 smoke 모두 종료 후 해당 root의 descendant process tree가 비었음을 확인했다. |
| 앱 port와 Task Compose 자원 미잔존 | OK — 최신 `origin/main` merge 후 dev port `53927`, prod port `37441` listener가 해제됐고 해당 project/container/network가 남지 않았다. 다른 worktree project는 보존했다. |
| 최상위 종료 의미 | OK — cleanup이 성공한 정상·Ctrl-C 완료는 code 0, 입력·실행·cleanup 실패는 code 1이다. 내부 child의 interrupt 분류는 cleanup 제어에만 사용한다. |
| 활성 handle과 출력 순서 회귀 | OK — process fixture가 cleanup 표식→완료/오류 출력→`close` 순서를 확인하고 예상치 못한 후속 실행이 없음을 검증했다. |
| 정상·실패 cleanup 회귀 없음 | OK — local-up 15 tests와 공유 runner의 local-final 9 tests가 통과했다. |
| 전체 정적·자동 검증 | OK — 최신 `origin/main` merge 후 lint 309 files, test 512/512, production build와 `git diff --check`가 통과했다. |
| 직접 Next.js dev/start 종료 | OK — Stage 3에서 port `10181`의 dev와 start 모두 HTTP 200, 실제 console Ctrl-C, process 종료와 port 해제를 확인했다. |

### 단계별 검증 결과

- Stage 1: [`task_181_stage1.md`](../working/task_181_stage1.md) — `runLocalUpCli`와 실제
  child process fixture를 추가하고 local-up 13 tests, local-final 9 tests와 diff check를
  통과했다.
- Stage 2: [`task_181_stage2.md`](../working/task_181_stage2.md) — 실제 Windows console의
  `devup`·`produp` readiness, Ctrl-C, Compose down, 완료 출력, process·port 미잔존과
  전체 497 tests를 확인했다.
- Stage 3: [`task_181_stage3.md`](../working/task_181_stage3.md) — lint 305 files,
  497 tests, production build, port `10181` dev/start HTTP 200과 종료 후 port 해제를
  확인했다.
- Stage 4: [`task_181_stage4.md`](../working/task_181_stage4.md) — 부모의 interrupt 분류와
  무관하게 모든 CLI 결과를 명시 종료하도록 보정하고 local-up 14 tests, 전체 498 tests,
  lint와 build를 통과했다.
- Stage 5: [`task_181_stage5.md`](../working/task_181_stage5.md) — 외부 Scoop/Corepack
  배치 런처를 확인하고 Windows raw TTY Ctrl-C와 Next CLI 직접 실행을 구현했다. 실제
  `devup`·`produp`은 Ctrl-C 키 1회 뒤 code 0, batch prompt·`ELIFECYCLE` 미출력,
  process·port·project 미잔존을 충족했으며 local-up 15 tests, 전체 499 tests, lint와
  build를 통과했다.

## 잔여 위험과 후속 작업

### 잔여 위험

- Windows interactive TTY가 아닌 redirect·CI 환경에서는 raw input을 활성화하지 않고
  기존 SIGINT/SIGTERM 경로를 사용한다. 이 경로는 process fixture와 통합 테스트로
  검증했다.
- Scoop/Corepack 외 pnpm 설치 방식은 외부 process tree 모양이 다를 수 있다. 구현은
  특정 부모 PID나 launcher 이름에 의존하지 않고 Windows TTY Ctrl-C 입력 자체를
  처리한다.
- 내부 Next CLI 직접 실행은 다른 package script와 마찬가지로 lockfile 의존성이 먼저
  설치돼 있어야 한다.

### 후속 작업 후보

- 없음. 새로운 터미널 종류에서 같은 증상이 재현될 경우 해당 console input 조건과
  process tree를 별도 이슈에서 추가 검증한다.

## 작업지시자 승인 요청

- 최종 보고서와 수용 기준 검증 결과를 승인하면 PR 게시 절차로 진행한다.
