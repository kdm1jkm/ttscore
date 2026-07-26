# Task #181 Stage 1 완료 보고서

GitHub Issue: [#181](https://github.com/kdm1jkm/ttscore/issues/181)
구현계획서: [`task_181_impl.md`](../plans/task_181_impl.md)
Stage: 1

## 단계 목적

cleanup 완료 후에도 활성 event-loop handle이 있으면 최상위 `local-up` CLI가
`process.exitCode = 130`만 설정한 채 계속 생존할 수 있는 종료 경계를 제거한다. 실제
child process에 활성 handle을 남기는 결정적 fixture로 현상을 재현하고, 인터럽트
cleanup 이후 CLI가 명시적으로 종료 코드 130으로 닫히는 계약을 구현한다.

## 산출물

| 파일 | 변경 요약 |
|---|---|
| `scripts/local-up.mjs` | 최상위 실행을 주입 가능한 `runLocalUpCli`로 분리하고, `runLocalUp` cleanup이 모두 끝난 뒤 인터럽트 결과에서만 `process.exit(130)`을 호출하도록 변경했다. 정상 완료는 자연 종료, 입력·실행 실패는 기존처럼 exit code 1 설정을 유지한다. |
| `tests/fixtures/local-up-process-fixture.mjs` | cleanup 완료 표식을 출력한 뒤 의도적으로 활성 interval handle을 유지하는 독립 프로세스 fixture를 추가했다. 수정 전의 수동 `exitCode` 방식이라면 timeout되고, 수정 후에는 코드 130으로 종료된다. |
| `tests/integration/local/local-up.test.ts` | fixture를 실제 Node child process로 실행해 2초 안의 `close`, 코드 130, cleanup 선행, 예상치 못한 후속 실행 부재를 검증한다. 정상 CLI 완료와 입력 실패 계약도 추가했다. |

## 본문 변경 정도 / 본문 무손실 여부

코드 작업이다. `runLocalUp`, `runCommand`, Compose 명령 순서, 랜덤 port와 임시 환경
cleanup 구현은 변경하지 않았다. 기존 최상위 promise chain의 출력·오류 처리만
`runLocalUpCli`로 옮겼으며, 인터럽트 경로에서 cleanup 완료 후 명시적 종료를 추가했다.
공유 `runCommand`를 사용하는 `local-final` 동작은 수정하지 않고 회귀 테스트로
무손실을 확인했다.

## 검증 결과

실행 명령:

```bash
node --test tests/integration/local/local-up.test.ts
node --test tests/integration/local/local-final.test.ts
git diff --check
```

결과:

- OK — `local-up.test.ts`: 13 tests, 13 pass, 0 fail. 독립 child process가 cleanup 표식과 완료 메시지를 출력한 뒤 약 48ms에 종료 코드 130으로 닫혔다.
- OK — `local-final.test.ts`: 9 tests, 9 pass, 0 fail. 공유 subprocess signal 전달과 cleanup 계약에 회귀가 없다.
- OK — `git diff --check`: 경고 없이 통과했다.

## 잔여 위험

- fixture는 cleanup 뒤 활성 handle이 남는 조건을 결정적으로 재현하지만, 실제 Windows
  사용자 흐름에서 남는 handle 또는 외부 pnpm wrapper의 구체적인 종류는 Stage 2 smoke로
  확인해야 한다.
- `process.exit(130)`은 강제 종료이므로 출력 flush 여부를 fixture의 stdout 캡처로
  확인했지만, 실제 Docker 출력과 pnpm wrapper 반환은 Stage 2에서 다시 확인한다.
- 현재 worktree에는 `node_modules`가 없어 Stage 1은 Node built-in 기반 targeted test만
  실행했다. 전체 pnpm 검증은 dependency 설치 후 Stage 2·3에서 수행한다.

## 다음 단계 영향

- Stage 2에서는 `pnpm devup`과 `pnpm produp` 실제 Ctrl-C 후 최상위 명령 반환, 관련
  process, 선택 app port, Compose project와 임시 환경 잔존 여부를 함께 확인한다.
- 외부 pnpm process가 여전히 남는 경우에만 승인된 조건부 범위에서 `package.json`
  진입점을 조정한다. 현재 단계에서는 필요성을 확인하지 않았으므로 수정하지 않았다.
- 사용자 사용법이나 cleanup 의미는 바뀌지 않았으므로 README도 수정하지 않았다.

## 승인 요청

- 작업지시자가 최종보고서까지 연속 승인했으므로 Stage 1 산출물과 검증 결과를 기준으로
  Stage 2를 계속 진행한다.
