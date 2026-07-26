# Task #181 Stage 5 완료 보고서

GitHub Issue: [#181](https://github.com/kdm1jkm/ttscore/issues/181)
구현계획서: [`task_181_impl.md`](../plans/task_181_impl.md)
Stage: 5

## 단계 목적

사용자가 실제 Windows 터미널에서 `pnpm devup`을 Ctrl-C로 중단했을 때 Next.js와
Compose down은 완료되지만 `Terminate batch job (Y/N)?`이 표시되어 Ctrl-C가 두 번
필요하다고 보고한 문제를 해결한다.

프로세스 트리 조사에서 남은 배치 경계는 저장소 코드가 아니라 Scoop pnpm shim이
Corepack의 `corepack.cmd`를 실행하는 외부 런처임을 확인했다. 저장소에서 부모 런처를
제거하는 대신 Windows TTY의 Ctrl-C 키를 local-up이 raw input으로 직접 받고 기존
SIGINT cleanup 경로로 변환한다. 내부 host build/dev/start는 중첩 pnpm package script를
거치지 않고 설치된 Next CLI를 Node로 직접 실행한다.

## 산출물

| 파일 | 변경 요약 |
|---|---|
| `scripts/local-up.mjs` | 설치된 Next CLI 경로를 해석해 production build와 dev/start를 `process.execPath`로 직접 실행한다. Windows interactive TTY에서는 raw Ctrl-C 입력을 SIGINT로 변환하고 CLI 종료 전에 원래 raw/pause 상태를 복원한다. |
| `tests/integration/local/local-up.test.ts` | dev/prod Next 직접 실행 계획, Windows raw Ctrl-C 변환, terminal 상태 복원, cleanup 성공 시 정상 code 0과 실제 실패 code 1을 검증한다. |
| `mydocs/plans/task_181.md` | 실제 외부 pnpm 런처 경계와 raw TTY 처리 방향에 맞게 Stage 5 계획·위험을 보정했다. |
| `mydocs/plans/task_181_impl.md` | Stage 5 산출물·검증을 Windows raw input과 Next CLI 직접 실행 계약으로 구체화했다. |
| `mydocs/working/task_181_stage5.md` | 원인, 구현과 단일 Ctrl-C 실사용 검증 결과를 기록했다. |

## 본문 변경 정도 / 본문 무손실 여부

코드 작업이다. `pnpm devup`·`pnpm produp` 사용자 명령, 랜덤 port와 project 이름,
production build, Compose up/down, 임시 env cleanup 순서는 유지했다. `package.json`,
README, Compose 설정과 `local:final`은 변경하지 않았다.

관찰 가능한 차이는 Windows interactive TTY에서 Ctrl-C 키가 부모 배치 런처의 console
event가 되기 전에 local-up의 SIGINT로 변환되고, local-up 내부 build/dev/start가 pnpm
script 대신 동일한 Next CLI를 Node로 직접 실행한다는 점이다. POSIX와 비대화식 stdin은
기존 signal 경로를 유지한다.

사용자 피드백에 따라 cleanup이 성공한 Ctrl-C는 인터럽트 오류가 아니라 의도된 실행
완료로 처리해 code 0을 반환한다. 실제 실행 또는 cleanup 실패는 기존처럼 code 1이다.

## 검증 결과

실행 명령:

```bash
node --test tests/integration/local/local-up.test.ts
node --test tests/integration/local/local-final.test.ts
pnpm devup
pnpm produp
corepack pnpm lint
corepack pnpm test
corepack pnpm build
docker compose ls --format json
git diff --check
git status --short
```

실제 `devup`·`produp` smoke는 별도 Windows TTY를 만들고 readiness 뒤 console input에
Ctrl-C 키 down/up 레코드를 각각 한 번 기록했다. 두 번째 Ctrl-C나 `Y/N` 응답은 보내지
않았다.

결과:

- OK — `local-up.test.ts`: 15 tests, 15 pass, 0 fail. dev/prod 실행 계획이 설치된 Next
  CLI를 `process.execPath`로 직접 호출하고, raw byte `0x03`이 SIGINT 1회로 변환된 뒤
  terminal raw/pause 상태가 복원됨을 확인했다.
- OK — `local-final.test.ts`: 9 tests, 9 pass, 0 fail.
- OK — 보정 후 실제 `pnpm devup`: project `ttscore-dev-e719e729d34854e2`, app port
  `51612`에서 readiness 후 Ctrl-C 키 1회로 code 0과 완료 메시지를 반환했다.
  `Terminate batch job` 출력은 없었고 process tree, listener와 해당 Compose project가
  모두 사라졌으며 `[ELIFECYCLE]`도 출력되지 않았다.
- OK — 보정 후 실제 `pnpm produp`: project `ttscore-prod-d4535f3e6674e398`, app port
  `4428`에서 build와 readiness 후 Ctrl-C 키 1회로 code 0과 완료 메시지를 반환했다.
  `Terminate batch job` 출력은 없었고 process tree, listener와 해당 Compose project가
  모두 사라졌으며 `[ELIFECYCLE]`도 출력되지 않았다.
- OK — 두 smoke 모두 중단 전 process tree에 Scoop/Corepack 외부 `cmd.exe`가 실제로
  존재했지만, 키 입력 후 추가 응답 없이 전체 tree가 종료됐다.
- OK — `corepack pnpm lint`: 305 files, 오류·수정 없음.
- OK — `corepack pnpm test`: 499 tests, 499 pass, 0 fail.
- OK — `corepack pnpm build`: Next.js 16.2.10 production build, TypeScript, page data와
  정적 page 6개 생성을 통과했다.
- OK — `git diff --check`: 경고 없이 통과했다.
- OK — Task #181의 dev/prod Compose project는 남지 않았다. 최종 전체 조회에 표시된
  `ttscore-dev-13c49fba117f5082`는 다른 worktree 소유라 중단하거나 변경하지 않았다.

## 잔여 위험

- Windows interactive TTY가 아닌 redirect·CI 환경에서는 raw input을 활성화하지 않고
  기존 SIGINT/SIGTERM 경로를 사용한다. 이 경로는 process fixture와 기존 통합 테스트로
  검증했다.
- Scoop/Corepack 외 다른 pnpm 설치 방식은 외부 process tree 모양이 다를 수 있다.
  수정은 특정 부모 PID나 launcher 이름에 의존하지 않고 TTY Ctrl-C 입력 자체를
  처리하므로 동일한 Windows console input 계약에서는 같은 방식으로 동작한다.

## 다음 단계 영향

- 기존 최종 결과보고서의 원인 설명, Stage 수, 변경 파일, 테스트 수, 실제 Windows smoke
  결과와 잔여 위험을 Stage 5 기준으로 갱신해야 한다.
- 최종 보고서에는 외부 `cmd.exe`를 제거한 것이 아니라 raw TTY 입력으로 배치 프롬프트를
  방지했다는 점을 명확히 기록한다.

## 승인 요청

- Stage 5 산출물과 검증 결과를 승인하면 최종 결과보고서 갱신 절차로 진행한다.
