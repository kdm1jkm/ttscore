# Task #181 Stage 4 완료 보고서

GitHub Issue: [#181](https://github.com/kdm1jkm/ttscore/issues/181)
구현계획서: [`task_181_impl.md`](../plans/task_181_impl.md)
Stage: 4

## 단계 목적

최초 최종보고서 이후 사용자가 실제 환경에서 “안 된다”고 보고한 피드백을 반영한다.
이전 수정은 부모 local-up도 Ctrl-C를 받아 `interrupted: true`가 된 경로만
`process.exit(130)`으로 닫았다. 실제 터미널에서는 Next.js가 종료되어도 부모가 host
결과를 일반 종료로 받을 수 있고, 이 경우 Compose down 뒤 `interrupted: false`라서
명시적 종료가 호출되지 않는 누락 경로가 있었다.

Stage 4는 cleanup이 끝난 모든 CLI 결과를 활성 event-loop handle과 무관하게 명시
종료한다. 성공은 code 0, 인터럽트는 code 130, 실패는 code 1로 고정한다.

## 산출물

| 파일 | 변경 요약 |
|---|---|
| `scripts/local-up.mjs` | `runLocalUpCli`가 정상 결과에도 `exitProcess(0)`을 호출하고, 실패 메시지를 stderr file descriptor에 동기 기록한 뒤 `exitProcess(1)`을 호출하도록 변경했다. 인터럽트는 기존 code 130을 유지한다. |
| `tests/fixtures/local-up-process-fixture.mjs` | 활성 interval handle을 유지한 채 normal, interrupted, failure 결과를 각각 만드는 process fixture로 확장했다. |
| `tests/integration/local/local-up.test.ts` | 정상 code 0·인터럽트 code 130·실패 code 1의 실제 child `close`, cleanup 선행, 완료/오류 출력, 예상치 못한 후속 실행 부재를 검증한다. |
| `mydocs/working/task_181_stage4.md` | 실사용 실패 원인, 보정 내용과 재검증 결과를 기록했다. |

## 본문 변경 정도 / 본문 무손실 여부

코드 작업이다. `runLocalUp`의 build, Compose up, host 실행, Compose down, 임시 환경
cleanup 순서와 구현은 변경하지 않았다. 최상위 CLI가 `runLocalUp` 완료 또는 실패를
받은 뒤 종료하는 방식만 수정했다.

`package.json`, README, Compose 설정, port 선택, Next.js 하위 process 종료 방식과 공유
`local-final` 구현은 변경하지 않았다.

## 검증 결과

실행 명령:

```bash
node --test tests/integration/local/local-up.test.ts
node --test tests/integration/local/local-final.test.ts
corepack pnpm lint
corepack pnpm test
corepack pnpm build
git diff --check
git status --short
```

결과:

- OK — `local-up.test.ts`: 14 tests, 14 pass, 0 fail.
- OK — process fixture 정상 경로: cleanup 완료 표식과 완료 메시지 순서를 확인한 뒤,
  활성 interval handle이 남아 있어도 2초 이내 code 0으로 종료됐다.
- OK — process fixture 인터럽트 경로: cleanup·완료 출력 후 code 130으로 종료됐다.
- OK — process fixture 실패 경로: cleanup 표식과 stderr 오류 출력 후 code 1로 종료됐다.
- OK — 각 process fixture에서 `fixture:unexpected-continuation`은 실행되지 않았다.
- OK — `local-final.test.ts`: 9 tests, 9 pass, 0 fail.
- OK — `corepack pnpm lint`: 305 files, 오류·수정 없음.
- OK — `corepack pnpm test`: 498 tests, 498 pass, 0 fail.
- OK — `corepack pnpm build`: Next.js 16.2.10 build, TypeScript, page data, 정적 page 6개
  생성을 통과했다.
- OK — affected-file Biome check: 3 files, 오류 없음.
- OK — `git diff --check`: 경고 없이 통과했다.

## 잔여 위험

- 실제 사용자의 터미널에서 부모가 인터럽트로 분류되는지 여부는 shell·pnpm wrapper에
  따라 다를 수 있다. Stage 4는 분류 결과와 관계없이 성공·인터럽트·실패를 모두 명시
  종료하므로 이 차이가 최상위 process 잔존으로 이어지지 않는다.
- 명시적 `process.exit`은 일반적으로 비동기 출력을 자를 수 있다. 완료 메시지와 오류
  메시지를 각각 stdout/stderr file descriptor에 동기 기록한 뒤 종료하고 process
  fixture에서 두 출력을 확인했다.

## 다음 단계 영향

- 기존 최종 결과보고서의 단계 수, 원인 설명, 테스트 수, 수용 기준과 잔여 위험을
  Stage 4 결과에 맞게 갱신한다.
- 사용자가 실제 환경에서 재검증할 때는 `down`과 완료 메시지 뒤 터미널 prompt가
  반환되는지만 다시 확인하면 된다.

## 승인 요청

- 사용자가 Stage 4 보정 방향을 승인했으므로 본 산출물과 검증 결과를 커밋한 뒤 최종
  결과보고서를 갱신한다.
