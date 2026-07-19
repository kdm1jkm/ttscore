# 구현계획서 — Task #104

수행계획서: [`task_104.md`](task_104.md)
GitHub Issue: [#104](https://github.com/kdm1jkm/ttscore/issues/104)

## 단계 개요

| Stage | 제목 | 주요 산출 | 검증 |
|---|---|---|---|
| 1 | 사용자 실행 랜덤 포트 선택 구현 | `scripts/local-port-selection.mjs`, `tests/local-port-selection.test.ts`, Stage 1 보고서 | 난수 후보·예약·점유·중복 회피와 고갈 오류의 결정적 단위 테스트 |
| 2 | 포트 전달 계약과 사용자 문서 갱신 | `tests/local-up.test.ts`, `README.md`, 필요 시 `scripts/local-up.mjs`, Stage 2 보고서 | host·임시 env·Compose 포트 일치와 사용자/에이전트 정책 분리 |
| 3 | 랜덤 포트 통합 검증과 최종 정리 | 통합 검증 결과, Stage 3 보고서 | lint·test·build·Docker 사용자 실행·`10104` 서버·cleanup |

## 문서 위치 확인

수행계획서의 판단을 구현 단계에서도 유지한다. 사용자 실행과 포트 동작은 공식
사용자 문서인 `README.md`에 기록하고, 구현계획·단계 결과·최종 보고는 `mydocs/`
표준 경로에 둔다. `mydocs/manual/`과 `mydocs/skills/`의 운영 규칙 본문은 수정하지
않는다.

| 파일 | 분류 | Stage | 선택 위치 | 비고 |
|---|---|---|---|---|
| `README.md` | 공식 사용자 실행 문서 | 2 | 저장소 루트 | `devup`·`produp` 진입점과 기존 에이전트 검증 포트 안내를 함께 유지한다. |
| `mydocs/working/task_104_stage{1,2,3}.md` | 단계 완료보고 | 각 Stage | `mydocs/working/` | 해당 Stage 소스·테스트 커밋에 함께 포함한다. |
| `mydocs/report/task_104_report.md` | 최종 결과보고 | 최종 | `mydocs/report/` | 모든 Stage 승인 후 작성한다. |

## Stage 1 — 사용자 실행 랜덤 포트 선택 구현

### 산출물

수정:

- `scripts/local-port-selection.mjs`
- `tests/local-port-selection.test.ts`

신규:

- `mydocs/working/task_104_stage1.md`

### 변경 내용

- 기존 `findAvailablePort`의 예약 범위·실제 TCP probe·제외 포트 검사를 공통 기반으로
  유지하면서, 사용자 실행 전용 선택 경로에 무작위 후보 또는 무작위 시작점을 주입한다.
- app/API/DB 각 포트 범위에서 후보를 무작위로 시작하고, 예약 범위·이미 선택한 포트·실제
  점유 포트를 건너뛰며 유한하게 탐색한다. 후보를 모두 소진하면 기존처럼 명확한 오류를
  반환하고 다른 포트 정책으로 조용히 전환하지 않는다.
- 난수원은 테스트에서 주입 가능하게 만들어 후보 순서·충돌·범위 끝 순환을 결정적으로
  재현한다. 실제 실행에서는 Node 표준 난수 API를 사용하고 별도 의존성을 추가하지 않는다.
- `selectLocalRunPorts`만 새 무작위 정책을 사용한다. `selectLocalSupabasePorts`와
  `local:final`이 사용하는 고정 시작 후보 및 Issue 번호 포트 규칙은 변경하지 않는다.
- 반환 계약 `{ appPort, apiPort, dbPort }`, 세 포트의 상호 배제, Windows 예약 범위
  조회 실패 시 기존 안전한 처리 경계를 유지한다.

### 검증

```powershell
node --test tests/local-port-selection.test.ts
pnpm lint
git diff --check
```

필수 확인:

- 난수 후보가 app/API/DB의 허용 범위 안에서 선택된다.
- 선택된 포트가 Windows 예약 범위와 점유 포트를 피한다.
- app/API/DB 포트가 서로 다르고 이미 선택한 포트를 재사용하지 않는다.
- 난수 후보가 예약·점유되거나 범위 끝을 넘을 때 다음 후보를 결정적으로 탐색한다.
- 후보 고갈 시 오류가 발생하고 무한 반복하지 않는다.
- `selectLocalSupabasePorts`의 기존 순차 선택 테스트와 `10000 + N` 관련 소스 계약은 변하지 않는다.

### 커밋

```text
Task #104 Stage 1: 사용자 실행 랜덤 포트 선택 구현
```

### 단계 게이트

Stage 1 완료보고서와 소스·테스트 커밋을 만든 뒤 작업지시자의 승인을 받는다. 승인
전에는 Stage 2 문서·소스 변경을 시작하지 않는다.

## Stage 2 — 포트 전달 계약과 사용자 문서 갱신

### 산출물

수정:

- `tests/local-up.test.ts`
- `README.md`
- 필요 시 `scripts/local-up.mjs`

신규:

- `mydocs/working/task_104_stage2.md`

### 변경 내용

- `createTemporaryRun`이 선택한 app/API/DB 포트를 동일한 실행 config와 임시 env로
  전달하고, `buildLocalUpPlan`이 host `pnpm dev/start -p`, Compose `APP_PORT`,
  `--env-file`에 같은 값을 사용하는지 회귀 테스트를 보강한다.
- 사용자 실행 두 번의 주입 가능한 포트 결과가 서로 다른 Compose project와 함께
  사용되며, 기존 랜덤 식별자·cleanup 경계가 유지되는지 테스트한다.
- README의 `devup`·`produp` 설명에 포트 번호가 고정 시작값 순차 선택이 아니라 실행별
  무작위 후보에서 선택된다는 점과 예약·점유 포트 회피를 반영한다.
- README의 에이전트·타스크별 최종 확인 섹션에는 `10000 + N` 규칙과 별도 적용 범위를
  그대로 남긴다. 사용자용 무작위 포트 설명이 에이전트 명령을 대체하지 않도록 한다.
- 구현 변경이 `scripts/local-up.mjs`에 필요하지 않으면 해당 파일은 비변경으로 유지한다.

### 검증

```powershell
node --test tests/local-port-selection.test.ts tests/local-up.test.ts
pnpm lint
rg -n --glob '!node_modules/**' '10000 \+ N|pnpm dev -p|pnpm start -p|devup|produp|동적 port|동적 포트' README.md scripts tests
git diff --check
```

필수 확인:

- 선택된 app 포트가 host `pnpm dev/start`와 Compose `APP_PORT`에 동일하게 전달된다.
- 선택된 API·DB 포트가 임시 환경파일과 Compose 실행에 동일하게 전달된다.
- 사용자 실행의 동적 포트와 에이전트 검증용 `10000 + N` 포트가 문서·테스트에서
  혼동되지 않는다.
- 실제 포트 값이나 난수 식별자를 테스트에 고정해 포트 무작위 정책을 순차 정책으로
  되돌리는 회귀가 발생하지 않는다.

### 커밋

```text
Task #104 Stage 2: 포트 전달 계약과 사용자 문서 갱신
```

### 단계 게이트

Stage 2 완료보고서와 커밋을 승인받은 뒤 Stage 3의 Docker·서버 통합 검증으로
진행한다.

## Stage 3 — 랜덤 포트 통합 검증과 최종 정리

### 산출물

신규:

- `mydocs/working/task_104_stage3.md`

수정:

- 통합 검증에서 Task #104 범위의 결함이 발견된 경우에만 관련 소스·테스트

### 변경 내용

- `pnpm verify` 또는 저장소 표준 검증을 실행해 lint·전체 테스트·production build를
  확인한다.
- Docker Desktop이 실행된 환경에서 `pnpm devup`과 `pnpm produp`을 각각 시작해 HTTP
  응답을 확인하고, 정상 종료 또는 Ctrl-C 뒤 해당 Compose project·container·network와
  임시 환경파일이 정리됐는지 확인한다.
- 연속 사용자 실행에서 랜덤 app/API/DB 포트와 Compose project가 겹치지 않는지 기록한다.
- Task #104의 에이전트 검증 포트는 `10000 + 104 = 10104`로 고정한다. `pnpm dev -p 10104`
  및 `pnpm start -p 10104`를 각각 확인하고, 각 실행 후 HTTP 응답·프로세스 종료·포트
  해제를 기록한다. `10104`가 점유 중이면 임의의 다른 포트로 전환하지 않는다.
- 다른 worktree가 시작한 Compose project·서버·데이터는 중단하거나 초기화하지 않는다.
- 검증 결과와 남은 경쟁 조건을 Stage 3 보고서에 기록하고, 모든 Stage 결과를 최종
  보고서에 연결할 수 있도록 근거를 정리한다.

### 검증

```powershell
pnpm lint
pnpm test
pnpm build
pnpm verify
docker compose config --quiet
pnpm devup
pnpm produp
pnpm dev -p 10104
pnpm start -p 10104
git diff --check
git status --short
```

수동 검증 결과에는 다음을 포함한다.

- 각 사용자 실행의 실제 app/API/DB 포트와 Compose project 식별자
- dev/prod HTTP 응답 상태
- 정상 종료·Ctrl-C·실패 시 cleanup 결과
- `10104` dev/start 응답과 종료 후 포트 해제 결과
- 다른 worktree 자원을 건드리지 않았다는 확인

### 커밋

```text
Task #104 Stage 3: 랜덤 포트 통합 검증 완료
```

### 단계 게이트

Stage 3 보고서와 커밋 승인 후 `task-final-report` 절차로 최종 보고서·최신 main
rebase·PR 게시 준비를 진행한다.

## 검증

- 각 Stage의 검증 명령은 해당 Stage 완료보고서를 작성하기 전에 실행한다.
- 검증 실패 상태에서는 단계 완료보고서와 커밋을 만들지 않는다. 실패 원인과 회복
  방향을 확인한 뒤 같은 Stage 범위에서 수정한다.
- 포트 선택 단위 테스트는 난수원 주입으로 결정성을 확보하고, 실제 무작위성은
  반복 실행·통합 실행에서 보완한다.
- `10104`가 점유 중이면 점유 프로세스를 확인하고 해결 또는 중단 사실을 기록하며,
  다른 포트로 바꾸지 않는다.
- Docker 검증에서 생성한 Task #104의 project만 cleanup하고, 다른 worktree의
  `docker compose ls` 항목은 보존한다.
- Stage 소스와 `mydocs/working/task_104_stage{N}.md`는 같은 Stage 커밋에 포함한다.
- 최종 보고서와 PR 게시 전 `git status --short`가 예기치 않은 미커밋 변경 없이
  clean인지 확인한다.

## 커밋

- Stage 1: 랜덤 포트 선택 소스·단위 테스트·`task_104_stage1.md`
- Stage 2: 포트 전달 회귀 테스트·README·`task_104_stage2.md`
- Stage 3: 승인된 결함 보정이 있으면 해당 변경, 통합 검증 결과·`task_104_stage3.md`
- 각 커밋은 해당 Stage의 구현 산출물과 완료보고서를 함께 포함한다.
- 커밋 메시지는 위 Stage별 `Task #104 Stage {N}: ...` 형식을 사용한다.

## 단계 의존성

- Stage 2는 Stage 1의 랜덤 포트 선택 소스·단위 테스트·완료보고서가 승인된 뒤 진행한다.
- Stage 3은 Stage 2의 전달 계약·문서·완료보고서가 승인된 뒤 진행한다.
- 최종 결과보고서·PR 절차는 Stage 3 완료보고서가 승인된 뒤 시작한다.

## 위험과 대응

- **난수와 테스트 불안정성**: 난수원을 주입해 후보 순서와 예외 경로를 고정하고,
  실제 무작위성 검증은 결정적 단위 테스트와 분리한다.
- **포트 범위 고갈**: 유한한 후보 탐색과 명확한 오류를 유지하며, 포트가 없을 때
  순차 정책이나 임의의 다른 범위로 몰래 전환하지 않는다.
- **host·Compose 전달 불일치**: 선택 config, 임시 env, Compose 인자와 host 명령을
  같은 테스트 입력으로 비교한다.
- **에이전트 검증 정책 회귀**: `selectLocalSupabasePorts`와 `local:final`을 사용자용
  무작위 함수와 분리하고 `10104`의 실제 dev/start 검증을 수행한다.
- **병렬 worktree 자원 충돌**: Docker project·port 소유 상태를 먼저 확인하고 다른
  작업의 자원은 중단하지 않는다.
- **pnpm wrapper의 Ctrl-C 동작**: Task #96에서 확인한 Windows `pnpm.cmd` 경계를
  변경하지 않고, cleanup 결과와 남은 위험을 기록한다.

## 승인 요청 사항

- Stage 1의 무작위 후보·난수원 주입·유한 탐색 설계
- 사용자 실행 `selectLocalRunPorts`에만 무작위 정책을 적용하고 standalone Supabase와
  `local:final`의 기존 포트 규칙을 보존하는 범위
- Stage 2의 host·임시 env·Compose 전달 회귀 검증과 README 갱신
- Stage 3의 Docker 사용자 실행 및 `10104` dev/start 통합 검증 범위
- 각 Stage 완료 후 승인 게이트와 Stage 커밋 규칙

승인 후 Stage 1 구현을 시작하고 `task-stage-report`로 완료보고서와 커밋을 작성한 뒤
다음 Stage 승인을 요청한다.
