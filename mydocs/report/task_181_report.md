# Task #181 최종 결과보고서

GitHub Issue: [#181](https://github.com/kdm1jkm/ttscore/issues/181)

## 작업 요약

- 대상 이슈: #181
- 단계 수: 4
- 작업 목적: `devup`·`produp`에서 Ctrl-C cleanup이 끝난 뒤 최상위 local-up/pnpm
  실행이 남지 않고 터미널 제어가 반환되도록 보장한다.

기존 최상위 진입점은 인터럽트 후 `process.exitCode = 130`만 설정했다. Compose down과
임시 환경 삭제가 끝나도 event-loop handle이 남아 있으면 Node CLI가 계속 생존할 수
있었다. 최상위 lifecycle을 `runLocalUpCli`로 분리해 cleanup 완료 뒤 명시 종료하도록
변경했다.

최초 수정은 부모 local-up도 Ctrl-C를 받아 `interrupted: true`가 된 경로만 code
130으로 종료했다. 최초 최종보고서 이후 사용자가 실제 환경에서 실패를 보고해 다시
확인한 결과, Next.js는 Ctrl-C로 종료돼도 부모가 host 결과를 일반 종료로 받을 수
있고 이때 `interrupted: false`라 명시 종료가 호출되지 않는 누락 경로가 있었다.
Stage 4에서 성공 code 0, 인터럽트 code 130, 실패 code 1의 모든 결과를 cleanup 뒤
명시 종료하도록 정정했다. 완료·오류 메시지는 stdout/stderr file descriptor에 동기
기록해 명시적 종료 전에 보존한다.

## 변경 파일 목록과 영향 범위

| 경로 | 변경 요약 | 영향 범위 |
|---|---|---|
| `scripts/local-up.mjs` | `runLocalUpCli`를 추가해 정상·실패·인터럽트 최상위 lifecycle을 분리하고, cleanup 완료 후 인터럽트만 명시 종료하며 완료 메시지를 동기 출력한다. | `pnpm devup`, `pnpm produp` 최상위 종료 |
| `tests/fixtures/local-up-process-fixture.mjs` | cleanup 뒤 활성 interval handle을 의도적으로 남기는 독립 process fixture를 추가했다. | 실제 process `close`·종료 코드 회귀 검증 |
| `tests/integration/local/local-up.test.ts` | 별도 child process가 bounded timeout 안에 코드 130으로 종료되는지, cleanup과 완료 출력이 종료보다 앞서는지, 정상·실패 CLI 계약이 유지되는지 검증한다. | local-up 자동 회귀 테스트 |
| `mydocs/plans/task_181.md` | 문제 정의, 범위, 설계 방향, 문서 위치, 검증 계획을 기록했다. | Task 수행 기준 |
| `mydocs/plans/task_181_impl.md` | 3개 Stage 산출물·검증·커밋 계획을 기록했다. | Task 구현 기준 |
| `mydocs/working/task_181_stage1.md` | CLI 종료 구현과 targeted 검증 결과를 기록했다. | Stage 1 추적 |
| `mydocs/working/task_181_stage2.md` | 실제 Windows console dev/prod Ctrl-C smoke와 전체 테스트 결과를 기록했다. | Stage 2 추적 |
| `mydocs/working/task_181_stage3.md` | lint/test/build와 port 10181 dev/start 검증 결과를 기록했다. | Stage 3 추적 |
| `mydocs/working/task_181_stage4.md` | 실사용 실패 원인과 성공·인터럽트·실패 전체 종료 보정 및 재검증 결과를 기록했다. | Stage 4 추적 |

`package.json`, README, Compose 설정, port 선택, Next.js 하위 process 종료 구현은
변경하지 않았다.

## 문서 위치 검증

| 파일 | 계획된 위치 | 실제 위치 | 결과 | 근거 |
|---|---|---|---|---|
| `README.md` (조건부) | 저장소 루트 | 변경 없음 | OK | 사용자 명령과 cleanup 의미가 바뀌지 않아 수행계획서의 조건부 수정 기준에 해당하지 않았다. |
| Task 계획서 | `mydocs/plans/` | `mydocs/plans/task_181.md`, `task_181_impl.md` | OK | 특정 Issue의 수행·구현 계획 표준 위치를 사용했다. |
| Stage 보고서 | `mydocs/working/` | `mydocs/working/task_181_stage1.md`~`stage4.md` | OK | 단계별 검증과 판단 기록의 표준 위치를 사용했다. |
| 최종 결과보고서 | `mydocs/report/` | `mydocs/report/task_181_report.md` | OK | 장기 보관 최종 보고서 표준 위치를 사용했다. |

새 공식 제품 문서나 `mydocs/manual` 문서는 생성하지 않았다.

## 변경 전·후 정량 비교

| 지표 | 변경 전 | 변경 후 |
|---|---|---|
| local-up integration tests | 11 tests | 14 tests |
| 실제 process 종료 회귀 테스트 | 없음 | cleanup 뒤 활성 handle이 있어도 정상 0·인터럽트 130·실패 1로 2초 이내 `close` |
| Windows console 사용자 흐름 smoke | 내부 cleanup 모의 검증만 존재 | 실제 `devup`·`produp` 2개 흐름에서 readiness→Ctrl-C→down→outer pnpm 종료 확인 |
| 전체 테스트 | Task 시작 전 기준선 미실행 | 498 tests, 498 pass, 0 fail |
| production build | Task 시작 전 기준선 미실행 | Next.js 16.2.10 build·TypeScript·정적 page 생성 통과 |
| production source/test diff | 해당 없음 | `local-up.mjs` +22/-13, process fixture +28, local-up test +118 |

## 검증 결과

| 수용 기준 | 결과 |
|---|---|
| `devup`·`produp` host 실행 중 Ctrl-C 후 Compose down 완료 | OK — 실제 Windows console `CTRL_C_EVENT` smoke에서 dev project `ttscore-dev-4f4a65682dd4295d`, prod project `ttscore-prod-c8aecf9441787508` network 제거를 확인했다. |
| cleanup 완료 뒤 제한 시간 안에 터미널 제어 반환 | 자동 검증 OK / 사용자 재확인 필요 — 부모가 `interrupted: false`인 정상 결과에서도 활성 handle과 무관하게 code 0으로 process가 닫히는 Stage 4 회귀 테스트를 통과했다. 최초 자동 smoke가 실제 실패 경로를 놓쳤으므로 사용자 터미널 재확인을 남긴다. |
| local-up 및 외부 pnpm process 미잔존 | local-up 자동 검증 OK / 외부 pnpm 사용자 재확인 필요 — 정상·인터럽트·실패 local-up child는 모두 `close`를 확인했다. 실제 터미널의 최외곽 pnpm prompt 반환은 Stage 4 수정본으로 사용자가 다시 확인한다. |
| 모든 최상위 결과의 종료 의미 | OK — cleanup·출력 뒤 성공 code 0, 인터럽트 code 130, 실패 code 1로 명시 종료한다. Windows 외부 pnpm wrapper는 console Ctrl-C를 code 1로 정규화하지만 명령은 완전히 종료된다. |
| 앱 port, Compose project, container/network, 임시 환경 미잔존 | OK — dev port `33435`, prod port `23783`, 직접 검증 port `10181`의 listener 해제와 Task #181 project 미잔존을 확인했다. 다른 worktree 자원은 Docker label로 구분해 보존했다. |
| 정상·실패 cleanup 회귀 없음 | OK — local-up 14 tests와 공유 runner의 local-final 9 tests가 통과했다. |
| 전체 정적·자동 검증 | OK — lint 305 files, test 498/498, production build, `git diff --check` 통과. |
| 직접 Next.js dev/start 종료 | OK — port `10181`에서 dev와 start 모두 HTTP 200, 실제 console Ctrl-C, process 종료와 port 해제를 확인했다. |

### 단계별 검증 결과

- Stage 1: [`task_181_stage1.md`](../working/task_181_stage1.md) —
  `runLocalUpCli`와 실제 child process fixture를 추가하고 local-up 13 tests,
  local-final 9 tests, diff check를 통과했다.
- Stage 2: [`task_181_stage2.md`](../working/task_181_stage2.md) — 실제 Windows console에서
  `devup`·`produp` readiness, Ctrl-C, Compose down, 완료 출력, outer pnpm 종료, port와
  process 미잔존을 확인하고 전체 497 tests를 통과했다.
- Stage 3: [`task_181_stage3.md`](../working/task_181_stage3.md) — lint 305 files,
  497 tests, production build, port `10181` dev/start HTTP 200·Ctrl-C 종료·port 해제를
  통과했다.
- Stage 4: [`task_181_stage4.md`](../working/task_181_stage4.md) — 실사용 실패 피드백을
  반영해 부모가 일반 종료로 판정하는 누락 경로를 수정했다. 활성 handle이 남은 실제
  child process에서 정상 0·인터럽트 130·실패 1 종료를 확인하고 lint 305 files,
  498 tests, production build를 다시 통과했다.

## 잔여 위험과 후속 작업

### 잔여 위험

- Windows 외부 pnpm wrapper는 console Ctrl-C를 code 1로 반환하며, 부모 local-up이
  Ctrl-C를 직접 감지하는지 여부도 shell에 따라 다를 수 있다. Stage 4는 분류 결과와
  무관하게 모든 결과를 명시 종료하므로 이 차이가 process 잔존으로 이어지지 않는다.
- 자동화 shell이 interactive Ctrl-C를 직접 전송하지 못해 실제 사용자 흐름은 검증
  전용 숨김 Windows console helper로 `CTRL_C_EVENT`를 전달했다. helper와 로그는 검증
  후 제거했으며 production 코드에 test-only 분기를 넣지 않았다.

### 후속 작업 후보

- 사용자가 실제 터미널에서 Stage 4 수정본을 다시 실행해 `down`과 완료 메시지 뒤
  prompt가 반환되는지 확인한다. 자동화 process-level 검증은 통과했지만, 최초 검증이
  실제 실패 경로를 놓친 이력이 있어 사용자 재확인을 완료 근거에 추가한다.
- pnpm wrapper의 외부 종료 code를 별도 사용자 계약으로 130에 맞춰야 한다는 요구가
  생기면 독립 이슈로 다룬다.

## 작업지시자 승인 요청

- 사용자가 승인한 Stage 4 보정 결과에 따라 본 최종보고서 정정본을 커밋한다.
- 원격 push와 PR 생성은 이번 승인 범위에 포함되지 않았으므로 수행하지 않는다. PR
  게시를 원하면 별도 지시 후 `task-final-report`의 최초 게시 절차를 이어서 진행한다.
