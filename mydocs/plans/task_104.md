# 수행계획서 — Task #104

GitHub Issue: [#104](https://github.com/kdm1jkm/ttscore/issues/104)

## 목적

사용자용 `pnpm devup`·`pnpm produp`이 실행마다 app/API/DB 포트 번호를 무작위
후보에서 선택하도록 개선한다. 현재는 고정 시작 포트부터 순차적으로 탐색하므로
포트가 사용 가능하더라도 실행별 포트 조합이 달라진다는 보장이 없다.

선택된 포트는 기존 Task #96의 host Next.js 프로세스, 임시 환경파일, Docker Compose에
일관되게 전달하고, 실행별 랜덤 식별자·Compose 격리·정상 종료 및 실패 cleanup을
그대로 유지한다. 에이전트 검증용 `10000 + N` 포트와 타스크 번호 기반 Compose
프로젝트 정책은 변경하지 않는다.

## 배경

Task #96은 사용자 실행의 랜덤 식별자와 동적 app/API/DB 포트 선택을 도입했다.
현재 `scripts/local-port-selection.mjs`의 `selectLocalRunPorts`는 app, API, DB의
고정 시작 후보에서 사용 가능한 포트를 순차 선택한다. 따라서 점유·예약 포트를
피하지만, 포트 번호 자체의 무작위 선택 요구는 충족하지 않는다.

Issue #104는 종료된 [Issue #96](https://github.com/kdm1jkm/ttscore/issues/96)의
사용자 실행 경계를 유지하면서 포트 선택 정책만 후속 확장하는 작업이다. 기존
`mydocs/report/task_96_report.md`와 `README.md`의 사용자 실행·에이전트 검증
구분을 기준으로 범위를 정한다.

## 범위

### 포함

- `scripts/local-port-selection.mjs`의 사용자 실행용 app/API/DB 포트 무작위 후보
  선택 정책 설계 및 구현
- Windows 예약 포트 범위, 이미 사용 중인 포트, 실행 내 포트 중복 회피
- 무작위성 검증과 예약·점유·중복 회피를 포함한 결정적 단위 테스트
- `scripts/local-up.mjs`의 포트 전달 계약이 선택 결과를 host 명령과 Compose에
  일관되게 전달하는지 회귀 검증
- `README.md`의 사용자 실행 동적 포트 설명 보완
- 사용자 실행과 에이전트 검증 포트 정책의 분리 상태에 대한 통합 검증

### 제외

- 에이전트 검증용 `10000 + N` Next.js 포트 정책 변경
- 타스크 번호 기반 Compose `-p` 프로젝트명 정책 변경
- Supabase schema, migration, 인증 정책, production 배포 인프라 변경
- 포트 probe 직후 다른 프로세스가 선점하는 경쟁 조건에 대한 자동 재시도 정책
- `docker-compose.yml`의 서비스 구성 또는 데이터 영속성 정책 변경

## 설계 방향

- 기존 `selectLocalRunPorts`의 API·DB 예약 포트와 Windows 예약 범위 조회를 재사용하고,
  사용자 실행용 포트 후보는 주입 가능한 난수원 또는 난수 시작 후보를 통해 선택한다.
- 선택 후보는 유효한 TCP 포트 범위 안에서 생성하며, 선택 전후에 예약 범위·실제 바인딩
  가능 여부·같은 실행에서 이미 선택한 포트를 확인한다.
- 테스트에서는 난수원을 주입해 후보 순서와 실패·건너뛰기 동작을 결정적으로 재현하고,
  별도 반복 검증으로 연속 실행이 고정 시작값에 의존하지 않음을 확인한다.
- `scripts/local-up.mjs`의 `createTemporaryRun`과 기존 환경 전달 구조는 가능한 한
  유지한다. 포트 선택 함수의 반환 계약은 `{ appPort, apiPort, dbPort }`로 유지해
  host `pnpm dev/start -p`와 Compose `APP_PORT` 전달 회귀를 최소화한다.
- `selectLocalSupabasePorts`와 `local:final`은 기존 고정 시작 후보 및 타스크 포트
  정책을 유지한다. 무작위 정책은 `devup`·`produp` 사용자 실행에만 적용한다.

## 문서 위치 판단

사용자 실행 방법과 포트 동작을 설명하는 제품·사용자 문서는 기존 공식 문서 루트인
`README.md`에 둔다. 작업 추적과 검증 증적은 저장소 운영 규칙에 따라 `mydocs/`에
기록하며, `mydocs/manual/`이나 `mydocs/skills/`의 운영 정책 본문은 변경하지 않는다.

| 파일 | 분류 | 대상 독자 | 선택 위치 | 대안 위치 | 선택 이유 |
|---|---|---|---|---|---|
| `README.md` | 공식 사용자 실행 문서 | 사용자·기여자 | `README.md` | `docs/deployment.md` | 기존 `devup`·`produp` 진입점과 동적 포트 안내가 이미 README에 있어 사용자 흐름을 유지한다. |
| `mydocs/plans/task_104.md` | 작업 산출물 | 내부 작업자 | `mydocs/plans/` | `docs/` | 구현 전 범위·설계·승인 기준을 기록하는 표준 계획서 위치다. |
| `mydocs/working/`, `mydocs/report/` | 작업 검증·최종 보고 | 내부 작업자 | `mydocs/working/`, `mydocs/report/` | `docs/` | 단계 증적과 최종 결과는 제품 문서가 아닌 작업 추적 산출물이다. |

## 예상 변경 파일

신규:

- `mydocs/plans/task_104.md`
- `mydocs/plans/task_104_impl.md`
- `mydocs/working/task_104_stage{1,2,3}.md`
- `mydocs/report/task_104_report.md`

수정:

- `scripts/local-port-selection.mjs`
- `tests/local-port-selection.test.ts`
- `scripts/local-up.mjs` (포트 전달 회귀가 필요한 경우에 한함)
- `tests/local-up.test.ts`
- `README.md`

이번 task 산출물:

- `mydocs/orders/20260719.md`
- `mydocs/plans/task_104.md`
- `mydocs/plans/task_104_impl.md`
- `mydocs/working/task_104_stage{1,2,3}.md`
- `mydocs/report/task_104_report.md`

## 잠정 단계

- **Stage 1 — 무작위 포트 선택 설계와 단위 검증**
  - 포트 범위·난수원 주입·예약/점유/중복 회피 계약을 확정하고 선택 로직과 단위 테스트를 구현한다.
  - 고정 후보, Windows 예약 범위, 점유 포트, 난수 후보 충돌과 포트 고갈 오류를 검증한다.
- **Stage 2 — 사용자 실행 전달 계약과 문서 반영**
  - `devup`·`produp`의 host 명령·임시 환경파일·Compose 전달이 무작위 선택 결과와 일치하는지 회귀 검증한다.
  - README에 사용자 실행 포트 정책을 보완하고, 에이전트용 `10000 + N` 정책과 분리된 상태를 확인한다.
- **Stage 3 — 통합 실행과 최종 회귀 검증**
  - lint·test·build와 Docker 기반 사용자 실행의 HTTP 응답·cleanup을 검증한다.
  - 연속 실행의 포트 충돌 방지, 기존 에이전트 포트 검증, 문서·diff 상태를 확인하고 단계 및 최종 보고를 작성한다.

## 검증 계획

### 단계별 검증

- Stage 1
  - `node --test tests/local-port-selection.test.ts`
  - 예약 범위·점유 포트·중복 포트 회피와 주입 난수 후보 재현을 확인한다.
- Stage 2
  - `node --test tests/local-up.test.ts tests/local-port-selection.test.ts`
  - `rg -n --glob '!node_modules/**' '10000 \+ N|pnpm dev -p|pnpm start -p|devup|produp|동적 port|동적 포트' README.md scripts tests`
  - 사용자 실행 포트와 에이전트 검증 포트가 섞이지 않는지 확인한다.
- Stage 3
  - `pnpm lint`
  - `pnpm test`
  - `pnpm build`
  - Docker 환경에서 `pnpm devup`·`pnpm produp`의 HTTP 응답과 Ctrl-C/정상 종료 cleanup을 확인한다.
  - Task #104의 에이전트 검증 포트 `10104`로 `pnpm dev -p 10104`와 `pnpm start -p 10104`를 확인하고 각 서버 종료 후 포트가 해제됐는지 기록한다.

### 통합 검증

- 사용자 실행마다 app/API/DB가 유효하고 서로 다른 무작위 포트를 선택한다.
- 사용 중이거나 Windows 예약 범위인 포트는 선택하지 않는다.
- 선택된 포트가 host Next.js, 임시 환경파일, Compose에 일관되게 전달된다.
- 기존 랜덤 식별자, Compose project 격리, 정상·실패·Ctrl-C cleanup이 유지된다.
- 에이전트 검증 포트는 Issue 번호 공식 `10000 + N = 10104`를 계속 사용한다.
- `git status --short`가 PR 준비 전 계획 산출물 외의 예기치 않은 변경을 보이지 않는다.
- `git diff --check`가 경고 없이 통과한다.

## 리스크

- **난수 후보의 재현성**: 완전한 무작위 선택은 단위 테스트가 불안정해질 수 있다. 난수원을 주입하고 후보 목록·시드를 테스트에서 고정한다.
- **예약·점유 포트 고갈**: 넓은 범위를 탐색해도 사용 가능한 포트가 없을 수 있다. 유한한 후보 탐색과 명확한 오류를 유지하고 자동으로 다른 정책으로 전환하지 않는다.
- **포트 전달 불일치**: app 포트가 host와 Compose에서 다르면 Auth URL 또는 HTTP 접근이 깨질 수 있다. 실행 계획·환경파일·Compose 인자를 동일 값으로 검증한다.
- **기존 정책 회귀**: 사용자용 동적 포트 변경이 `local:final`의 `10000 + N` 규칙에 번질 수 있다. 사용자 실행과 에이전트 실행의 선택 함수를 분리해 회귀 검색·실행 검증을 수행한다.
- **검증 환경 충돌**: 다른 worktree의 Docker Compose 또는 `10104` 서버가 이미 사용 중일 수 있다. 검증 전 점유 상태를 확인하고, 에이전트 포트가 점유되면 임의의 다른 포트로 바꾸지 않는다.

## 승인 요청 사항

- 사용자 `devup`·`produp` 실행에만 무작위 포트 선택을 적용하는 범위
- app/API/DB 포트의 예약·점유·중복 회피와 난수원 주입 설계
- `README.md`를 공식 사용자 문서 위치로 유지하는 판단
- 에이전트 검증용 `10104` 포트와 타스크 번호 기반 Compose 정책 보존
- Stage 1~3 순서와 단계별 자동·Docker 통합 검증 범위

승인되면 `task_104_impl.md`에서 단계별 산출물, 검증 명령, 커밋 메시지를 구체화한다.
