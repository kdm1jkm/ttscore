# Task #181 Stage 2 완료 보고서

GitHub Issue: [#181](https://github.com/kdm1jkm/ttscore/issues/181)
구현계획서: [`task_181_impl.md`](../plans/task_181_impl.md)
Stage: 2

## 단계 목적

Stage 1의 명시적 인터럽트 종료가 실제 Windows 콘솔의
pnpm→local-up→Next.js process group에서도 동작하는지 dev/prod 양쪽으로 검증한다.
동시에 명시적 `process.exit(130)` 직전 완료 메시지가 중첩 pnpm 출력 경로에서
유실되지 않도록 보정하고 전체 테스트 회귀를 확인한다.

## 산출물

| 파일 | 변경 요약 |
|---|---|
| `scripts/local-up.mjs` | 최상위 완료 메시지를 stdout file descriptor에 동기 기록한 뒤 인터럽트 종료하도록 보정했다. cleanup 이전 실행 순서와 정상·실패 경로는 유지했다. |
| `tests/integration/local/local-up.test.ts` | `runLocalUpCli`의 출력 주입 이름을 실제 동작에 맞추고 formatter 요구를 반영했다. 별도 process fixture의 완료 메시지·종료 코드 검증은 유지했다. |
| `mydocs/working/task_181_stage2.md` | 실제 Windows console Ctrl-C의 dev/prod 종료 후조건과 전체 테스트 결과를 기록했다. |

검증에만 사용한 `task181-console-smoke.cs` helper와 preload fixture, OS 임시 로그는
결과 확인 후 삭제했으며 산출물에 포함하지 않았다.

## 본문 변경 정도 / 본문 무손실 여부

코드 작업이다. `package.json`, README, Compose 설정, port 선택, host child 종료 방식은
변경하지 않았다. 사용자 명령과 cleanup 의미도 기존 문서와 같으므로 공식 사용자
문서 수정은 불필요하다고 판단했다.

Stage 1의 비동기 stdout 출력은 실제 중첩 pnpm pipe에서 명시적 종료 직전에 유실될 수
있었다. 완료 한 줄만 `writeSync(process.stdout.fd, ...)`로 기록해 출력 순서를
`Compose down -> 완료 메시지 -> 최상위 종료`로 고정했다. Next.js와 Docker 자체의
stdout/stderr는 기존 `stdio: inherit` 경로를 그대로 사용한다.

## 검증 결과

실행 명령과 시나리오:

```bash
node --test tests/integration/local/local-up.test.ts
pnpm devup
pnpm produp
corepack pnpm test
docker compose ls --format json
git diff --check
```

`pnpm devup`과 `pnpm produp`은 숨겨진 전용 Windows console에서 실제 package script를
실행하고 Next.js readiness를 확인한 뒤 console 전체에 `CTRL_C_EVENT`를 보냈다. 이는
pnpm·local-up·Next.js가 같은 사용자 Ctrl-C를 받는 실제 경로이며, 단일 process에
`process.emit("SIGINT")`를 호출하는 인공 방식은 Next.js까지 신호를 전달하지 않아
폐기했다.

결과:

- OK — `devup`: Next.js port `33435`에서 readiness 확인, project
  `ttscore-dev-4f4a65682dd4295d`의 network 제거, 완료 메시지 출력, 최상위 pnpm PID
  `5892` 종료를 확인했다. 종료 후 port listener, local-up/Next.js process, 해당 Compose
  project와 임시 실행 환경이 남지 않았다.
- OK — `produp`: production build가 `Compiled successfully in 3.8s`로 완료되고 port
  `23783`에서 readiness를 확인했다. project `ttscore-prod-c8aecf9441787508` network
  제거, 완료 메시지 출력, 최상위 pnpm PID `2636` 종료를 확인했다. 종료 후 port,
  process, 해당 Compose project가 남지 않았다.
- OK — 실제 console Ctrl-C에서 local-up child는 의도한 코드 130으로 명시 종료되며,
  외부 pnpm command는 Windows lifecycle 경계에서 코드 1로 정규화되어 종료됐다. 이번
  수용 기준은 특정 외부 code가 아니라 prompt 반환과 process 미잔존이며 둘 다 충족했다.
- OK — `local-up.test.ts`: 13 tests, 13 pass, 0 fail.
- OK — `corepack pnpm test`: 497 tests, 497 pass, 0 fail.
- OK — affected-file Biome check: 3 files, 오류 없음.
- OK — `git diff --check`: 경고 없이 통과했다.
- 확인 — 완료 시점 `docker compose ls`에는 다른 worktree `1c34` 소유 project만 있었다.
  검증 중 관찰한 다른 worktree `a258`의 project와 임시 환경도 Docker label의
  `project.working_dir`·`project.environment_file`로 소유를 확인했으며 중단·삭제하지
  않았다.

## 잔여 위험

- 자동화 환경은 shell 도구 자체로 interactive Ctrl-C를 보낼 수 없어 임시 Windows
  console helper를 사용했다. helper는 readiness 이후 실제 `CTRL_C_EVENT`를 console
  전체에 전달했으며 결과 수집 후 제거했다.
- 외부 pnpm은 Ctrl-C lifecycle을 code 1로 반환한다. 명령은 즉시 완전 종료되고 오류
  prompt 없이 완료 메시지를 보존하므로 이번 문제 범위에서는 정상적인 wrapper
  동작으로 기록한다.
- 다른 worktree의 Compose project가 병렬로 생성·종료되므로 project 이름과 Docker
  working-dir label을 함께 확인해야 한다.

## 다음 단계 영향

- Stage 3에서는 전체 lint/test/build를 다시 실행하고 Task #181 고정 port `10181`에서
  직접 dev/start HTTP 응답과 종료 후 port 해제를 확인한다.
- `package.json` 진입점은 실제 pnpm wrapper가 종료되므로 수정하지 않는다.
- 사용자 사용법과 cleanup 계약이 바뀌지 않아 README도 수정하지 않는다.

## 승인 요청

- 작업지시자가 최종보고서까지 연속 승인했으므로 Stage 2 산출물과 검증 결과를 기준으로
  Stage 3을 계속 진행한다.
