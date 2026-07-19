# Task #104 Stage 2 완료 보고서 — 포트 전달 계약과 사용자 문서 갱신

GitHub Issue: [#104](https://github.com/kdm1jkm/ttscore/issues/104)
구현계획서: [`task_104_impl.md`](../plans/task_104_impl.md)
Stage: 2

## 단계 목적

Stage 1에서 선택한 사용자 실행 app/API/DB 포트가 host Next.js 명령, 임시 환경파일,
Docker Compose 계획에 일관되게 전달되는지 회귀 검증한다. README에는 사용자 실행의
무작위 포트 정책을 명시하고, standalone Supabase와 에이전트 검증용 `10000 + N`
포트 정책은 별도 계약으로 보존한다.

## 산출물

| 파일 | 변경 요약 |
|---|---|
| `tests/local-up.test.ts` | 선택된 app/API/DB 포트가 임시 환경값, host `pnpm dev -p`, Compose `APP_PORT`와 cleanup 계획에 일관되게 전달되는 회귀 테스트를 추가했다. |
| `README.md` | `devup`·`produp`이 실행별 무작위 포트 후보를 사용하고 예약·점유·중복 포트를 피한다는 사용자 안내를 추가했다. standalone 경로의 고정 시작 후보와 에이전트 `10000 + N` 정책을 구분했다. |
| `mydocs/working/task_104_stage2.md` | Stage 2 변경·검증·환경 한계와 다음 Stage 영향을 기록했다. |

## 본문 변경 정도 / 본문 무손실 여부

기존 README의 실행 명령, Compose project 설명, cleanup 안내와 에이전트 검증 명령은
그대로 유지했다. 사용자 실행 포트 설명 한 문단을 무작위 후보·예약/점유/중복 회피
내용으로 보완했고, standalone Supabase 설명 뒤에 해당 경로의 고정 시작 후보 정책이
사용자용 `devup`·`produp`과 다르다는 문장을 추가했다. 제품 실행 계약과 기존
에이전트 포트 계약은 변경하지 않았다.

## 검증 결과

실행 명령:

```powershell
node --test tests/local-port-selection.test.ts tests/local-up.test.ts
pnpm lint
rg -n --glob '!node_modules/**' '10000 \+ N|pnpm dev -p|pnpm start -p|devup|produp|동적 port|동적 포트' README.md scripts tests
git diff --check
& 'C:\repos\ttscore\node_modules\.bin\biome.CMD' check README.md tests/local-up.test.ts scripts/local-port-selection.mjs
```

결과:

- OK — 두 테스트 파일에서 21개 테스트가 통과했고 실패·취소는 0개였다.
- MISS — `pnpm lint`는 `[ERROR] unable to open database file`로 실행되지 않았다. Stage 1과 동일한 전역 pnpm 데이터베이스 오류다.
- OK — 동일 저장소 기준 worktree의 Biome 실행 파일로 변경 대상 2개 파일을 검사했고 `No fixes applied` 결과를 확인했다.
- OK — `rg` 결과에서 사용자 `devup`·`produp` 무작위 포트 안내, standalone 경로 구분, 에이전트 `10000 + N`, `pnpm dev/start -p` 명령이 모두 확인됐다.
- OK — `git diff --check`가 경고 없이 통과했다.

## 잔여 위험

- 표준 `pnpm lint`는 저장소 코드가 아닌 전역 pnpm 데이터베이스 오류로 아직 실행되지 않았다. 통합 검증 환경에서 pnpm 상태가 정상화되면 표준 명령을 다시 실행해야 한다.
- 포트 선택 직후 다른 프로세스가 선점하는 경쟁 조건과 실제 Docker 기동·cleanup은 Stage 3에서 확인한다.

## 다음 단계 영향

- Stage 3은 변경된 사용자 실행 흐름을 Docker 환경에서 실제 기동하고 HTTP 응답과
  Compose·임시 환경 cleanup을 확인한다.
- Task #104의 에이전트 검증 포트는 `10000 + 104 = 10104`로 고정해 `pnpm dev -p 10104`와
  `pnpm start -p 10104`를 실행하며, 점유 시 다른 포트로 바꾸지 않는다.

## 승인 요청

- Stage 2 산출물과 검증 결과를 승인하면 Stage 3의 Docker 사용자 실행·`10104` 서버·통합
  회귀 검증으로 진행한다.
