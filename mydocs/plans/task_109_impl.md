# 구현계획서

수행계획서: [`task_109.md`](task_109.md)
GitHub Issue: [#109](https://github.com/kdm1jkm/ttscore/issues/109)

## 단계 개요

| Stage | 제목 | 주요 산출 | 검증 |
|---|---|---|---|
| 1 | 테스트 인벤토리·분류 및 규칙 확정 | `docs/testing.md`, `mydocs/working/task_109_stage1.md` | 기존 테스트 통과, 파일 매핑·coverage baseline 확인 |
| 2 | 디렉터리·파일명 재구성 | `tests/**`, `package.json`, 직접 경로 참조 파일, `mydocs/working/task_109_stage2.md` | 테스트 전체 실행, 이동 전후 목록·경로 비교, lint |
| 3 | 테스트명 구조화 | `tests/**/*.test.ts`, `mydocs/working/task_109_stage3.md` | 테스트명 정적 검사, 테스트 전체 실행, assertion 보존 확인 |
| 4 | Line·Branch coverage와 CI 기준 도입 | `package.json`, `.github/workflows/verify.yml`, `docs/testing.md`, `mydocs/working/task_109_stage4.md` | coverage 임계값, lint, build, verify, workflow 정적 확인 |
| 5 | 핵심 모듈 Mutation testing 및 통합 정리 | mutation 설정·명령, 문서, `mydocs/working/task_109_stage5.md` | mutation 명령, 전체 검증, clean working tree |

## 문서 위치 확인

수행계획서의 문서 위치 판단과 Stage 산출물 경로를 일치시킨다. `docs/testing.md`는 기여자·유지보수자가 반복 참조하는 공식 테스트 문서로 `docs/`에 두고, Issue별 계획·단계 결과는 `mydocs/`에 둔다.

| 파일 | 수행계획서상 선택 위치 | Stage 산출물 경로 | 일치 여부 | 비고 |
|---|---|---|---|---|
| 테스트·coverage 운영 규칙 | `docs/testing.md` | `docs/testing.md` | OK | 공식 기여자 문서로 유지 |
| Stage 결과 | `mydocs/working/` | `mydocs/working/task_109_stage{N}.md` | OK | 단계 소스 변경과 같은 커밋에 포함 |
| 최종 결과 | `mydocs/report/` | `mydocs/report/task_109_report.md` | OK | 최종 보고 시 작성 |

## Stage 1 — 테스트 인벤토리·분류 및 규칙 확정

### 산출물

신규:

- `docs/testing.md`
- `mydocs/working/task_109_stage1.md`

수정:

- 없음

### 변경 내용

- 최신 `local/task109` 기준으로 `tests/`의 68개 `*.test.ts` 파일과 각 테스트명을 목록화한다.
- 파일이 import하는 `src/`, `scripts/`, 문서, workflow 경로를 기준으로 분류 매핑을 만든다.
- 다음 top-level 분류를 기준으로 파일 이동 후보를 확정한다.
  - `architecture`
  - `domain/room`
  - `domain/match`
  - `domain/tournament`
  - `integration/local`
  - `integration/supabase`
  - `http`
  - `ui`
  - `lib`
  - `deployment`
- 대상이 모호한 파일명은 실제 검증 대상이 드러나는 이름으로 바꿀 후보를 정한다. 예: `ids.test.ts`, `json.test.ts`, `numbers.test.ts`.
- `describe`·`test`명 규칙과 테스트명에서 드러내야 할 조건·기대 결과를 `docs/testing.md`에 기록한다.
- Node.js 24 내장 test runner의 coverage baseline을 수집하고, 실제 소스 집계 범위와 제외 대상을 확인한다.
- 핵심 비즈니스 로직의 초기 대상 후보를 `src/domain/`과 `src/server/room-application-service.ts`로 정하고, 실제 coverage 결과에 따라 Stage 4에서 확정한다.

### 검증

```bash
node --version
pnpm test
node --env-file-if-exists=.env --experimental-test-coverage --test "tests/**/*.test.ts"
rg --files tests | Sort-Object
rg -n "tests/.*\.test\.ts|tests/\*\.test\.ts" package.json .github docs
git diff --check
```

검증 결과에는 테스트 파일 수 68개, 기존 테스트 성공 여부, coverage 집계 대상·제외 대상, Stage 2에서 사용할 파일 매핑을 기록한다. 이 단계에서는 Next.js 서버를 시작하지 않는다.

### 커밋

```text
Task #109 Stage 1: 테스트 분류·명명 및 coverage 기준 문서화
```

`docs/testing.md`와 `mydocs/working/task_109_stage1.md`를 같은 커밋에 포함한다.

## Stage 2 — 디렉터리·파일명 재구성

### 산출물

- `tests/architecture/**/*.test.ts`
- `tests/domain/room/**/*.test.ts`
- `tests/domain/match/**/*.test.ts`
- `tests/domain/tournament/**/*.test.ts`
- `tests/integration/local/**/*.test.ts`
- `tests/integration/supabase/**/*.test.ts`
- `tests/http/**/*.test.ts`
- `tests/ui/**/*.test.ts`
- `tests/lib/**/*.test.ts`
- `tests/deployment/**/*.test.ts`
- `package.json`
- `.github/workflows/deploy-supabase.yml`
- `docs/architecture.md`
- `mydocs/working/task_109_stage2.md`

### 변경 내용

- Stage 1 매핑대로 `tests/` 루트의 테스트를 하위 디렉터리로 이동한다.
- 모호한 파일명은 대상 모듈·기능을 표현하도록 변경하되 기존 `*.test.ts` 확장자를 유지한다.
- 이동된 파일의 상대 import, fixture·문서·스크립트 경로를 갱신한다.
- `package.json`의 `test` 명령을 `tests` 하위 디렉터리를 재귀적으로 발견하는 방식으로 갱신한다.
- `.github/workflows/deploy-supabase.yml`의 migration·schema·deploy workflow 테스트 경로를 새 위치로 갱신한다.
- `docs/architecture.md`의 architecture boundary 테스트 경로와 실행 예시를 갱신한다.
- `tests/` 루트에는 테스트 파일이 남지 않도록 한다.

### 검증

```bash
pnpm test
pnpm lint
node --env-file-if-exists=.env --test "tests/integration/supabase/**/*.test.ts"
rg --files tests | Sort-Object
rg -n "tests/.*\.test\.ts|tests/\*\.test\.ts" package.json .github docs
git diff --check
```

이동 전 목록과 이동 후 목록을 정규화해 파일 수가 68개이고, 각 기존 파일이 정확히 한 번씩 대응하는지 확인한다. `pnpm test`가 실제로 하위 디렉터리 파일을 실행하는지 출력과 경로로 확인한다.

### 커밋

```text
Task #109 Stage 2: 테스트 디렉터리와 파일명 재구성
```

이동·이름 변경, 경로 갱신, `mydocs/working/task_109_stage2.md`를 같은 커밋에 포함한다.

## Stage 3 — 테스트명 구조화

### 산출물

- `tests/**/*.test.ts`
- `docs/testing.md`
- `mydocs/working/task_109_stage3.md`

### 변경 내용

- 각 테스트 파일에 대상 기능을 나타내는 `describe` 계층을 추가하거나 기존 구조를 정리한다.
- 각 `test` 이름을 조건·상태·기대 결과가 드러나는 문장으로 정비한다.
- 정상, 경계, 실패, 권한, 동시성, 복구 시나리오가 이름에서 구분되도록 한다.
- 테스트명 변경과 assertion 변경을 분리한다. assertion, fixture 값, mock 동작, 테스트 실행 범위는 변경하지 않는다.
- 테스트명 정적 검사 방법과 예시를 `docs/testing.md`에 보강한다.

### 검증

```bash
pnpm test
pnpm lint
rg -n "^(describe|test|it)\(" tests
rg -n "test\(\s*['\"](works|test|handles|does something)" tests
git diff --check
```

변경 전후의 test 호출 수와 테스트 실행 결과를 비교한다. 이름에 대상·조건·기대 결과가 없는 사례를 목록화하고 모두 해소하거나 정당한 예외를 Stage 보고서에 기록한다.

### 커밋

```text
Task #109 Stage 3: 테스트명 구조화
```

테스트명 변경, 문서 보강, `mydocs/working/task_109_stage3.md`를 같은 커밋에 포함한다.

## Stage 4 — Line·Branch coverage와 CI 기준 도입

### 산출물

수정:

- `package.json`
- `.github/workflows/verify.yml`
- `docs/testing.md`
- `mydocs/working/task_109_stage4.md`

신규:

- 별도 coverage 설정 파일이 Node 내장 runner로 해결되지 않을 때에만 최소 설정 파일

### 변경 내용

- Node.js 내장 test runner 기반 `test:coverage` 명령을 추가한다.
- 전체 coverage 명령은 Line 70% 이상·Branch 60% 이상을 임계값으로 검사한다.
- 핵심 coverage 명령은 Stage 1에서 확정한 핵심 모듈만 include하여 Line 90% 이상·Branch 80% 이상을 검사한다.
- 테스트 자체, 생성물, 설정 파일 등 제외 대상은 최소 범위로 지정하고 `docs/testing.md`에 이유를 기록한다.
- baseline이 목표보다 낮으면 임계값을 무단으로 낮추지 않고 현황·예외·단계적 상향 방안을 문서화한다. 기준을 완화해야 할 경우 구현계획서 변경 승인 대상으로 전환한다.
- `.github/workflows/verify.yml`에서 일반 검증에 coverage 기준을 포함한다.
- coverage 출력이 CI 로그에서 확인 가능하도록 명령과 reporter를 고정한다. 필요한 경우 CI artifact를 추가하되, 별도 서비스 연동은 범위에 넣지 않는다.

### 검증

```bash
pnpm test:coverage
pnpm test:coverage:core
pnpm lint
pnpm build
pnpm verify
git diff --check
```

임계값을 충족하는 성공 사례와 의도적으로 낮춘 임계값에서 실패하는 사례를 각각 확인한다. GitHub Actions workflow의 install, test, coverage, build 순서를 정적 검토한다. 서버 동작 변경은 없으므로 `pnpm dev -p 10109`와 `pnpm start -p 10109`는 실행하지 않으며, 변경으로 서버 검증이 필요해지면 해당 포트를 사용한다.

### 커밋

```text
Task #109 Stage 4: Line·Branch coverage CI 도입
```

coverage 실행 명령·CI 변경, 문서, `mydocs/working/task_109_stage4.md`를 같은 커밋에 포함한다.

## Stage 5 — 핵심 모듈 Mutation testing 및 통합 정리

### 산출물

- Mutation testing 설정 또는 재현 가능한 실행 스크립트
- `package.json`
- `docs/testing.md`
- `mydocs/working/task_109_stage5.md`

### 변경 내용

- Node.js 내장 test runner와 TypeScript 소스에 호환되는 Mutation testing 경로를 먼저 검증한다.
- 호환되는 최소 도구를 선택하고 핵심 모듈만 대상으로 지정한다. 후보 도구와 선택 근거, 추가 dependency·lockfile 변경 여부를 기록한다.
- 일반 `pnpm verify` 또는 PR 필수 gate에는 Mutation testing을 넣지 않는다.
- 반복 실행 가능한 `mutation` 명령과 결과 확인·해석 방법을 `docs/testing.md`에 기록한다.
- 실행 시간이 긴 경우 주기 실행 또는 수동 실행으로 운영하고, 전체 모듈로 확장하지 않는다.
- 전체 테스트·coverage·lint·build·workflow 경로를 통합 점검한다.

### 검증

```bash
pnpm test:mutation
pnpm test:coverage
pnpm test:coverage:core
pnpm lint
pnpm build
pnpm verify
git diff --check
git status --short
```

Mutation 결과에는 대상 모듈, 생성 mutant 수, 통과·실패·생존 mutant 수, 실행 시간을 기록한다. 도구가 Node 내장 runner와 호환되지 않아 대체 절차가 필요하면 구현계획서 갱신과 승인을 먼저 받는다.

### 커밋

```text
Task #109 Stage 5: 핵심 모듈 Mutation testing과 통합 검증
```

Mutation 설정·명령, 최종 문서, `mydocs/working/task_109_stage5.md`를 같은 커밋에 포함한다.

## 검증

- 각 Stage의 검증 명령을 단계 보고서 작성 전에 실행한다.
- 실패한 검증은 단계 완료로 처리하지 않고 같은 단계 안에서 복구한다.
- 테스트 파일 이동·이름 변경 전후 assertion과 전체 테스트 수를 비교한다.
- coverage 임계값을 충족하지 못하면 기준을 임의로 낮추지 않고 baseline·제외·단계적 상향 판단을 문서화한다.
- Mutation testing 도구를 바꾸거나 범위를 넓히는 계획 변경은 구현계획서 승인 후 진행한다.
- `pnpm verify`는 lint, test, build, coverage 검증을 포함하는 최종 명령으로 유지한다.
- 최종 PR 준비 전 `git status --short`가 빈 출력이고 `git diff --check`가 통과해야 한다.

## 커밋

- 각 Stage의 소스·설정·문서 산출물과 `mydocs/working/task_109_stage{N}.md`를 함께 커밋한다.
- 커밋 메시지는 다음 형식을 사용한다.
  - `Task #109 Stage 1: 테스트 분류·명명 및 coverage 기준 문서화`
  - `Task #109 Stage 2: 테스트 디렉터리와 파일명 재구성`
  - `Task #109 Stage 3: 테스트명 구조화`
  - `Task #109 Stage 4: Line·Branch coverage CI 도입`
  - `Task #109 Stage 5: 핵심 모듈 Mutation testing과 통합 검증`
- 구현계획서 자체는 별도 커밋으로 `Task #109: 구현계획서 작성` 메시지를 사용한다.

## 단계 의존성

- Stage 1은 테스트 매핑·규칙·coverage baseline을 확정해야 완료된다.
- Stage 2는 Stage 1의 파일 매핑과 문서 규칙 승인 후 진행한다.
- Stage 3은 Stage 2의 경로 변경과 전체 테스트 통과 확인·보고서 승인 후 진행한다.
- Stage 4는 Stage 3의 테스트명 구조화와 assertion 보존 검증·보고서 승인 후 진행한다.
- Stage 5는 Stage 4의 coverage 명령·임계값·CI 통합 검증·보고서 승인 후 진행한다.
- 각 Stage 사이에는 작업지시자의 다음 단계 승인 없이 진행하지 않는다.

## 위험과 대응

- **원격 기준 전진**: 작업 중 `origin/main`이 전진할 수 있다. 단계 구현 중에는 임의 rebase하지 않고, 최종 게시 직전에 최신 `origin/main` rebase와 전체 검증을 수행한다.
- **재귀 탐색 범위 오류**: `node --test tests`가 의도하지 않은 파일을 실행하거나 일부 파일을 누락할 수 있다. 파일 목록, 실행 출력, 경로 패턴을 함께 검증한다.
- **coverage 집계 범위 불명확**: Node runner의 include·exclude 해석에 따라 수치가 달라질 수 있다. baseline과 리포트 대상 파일을 확인하고 문서에 고정한다.
- **기준 미달을 숨기는 제외**: coverage 수치를 맞추기 위해 정당하지 않은 파일 제외를 추가하지 않는다. 제외는 생성·설정·테스트 코드 등 사유가 명확한 항목으로 제한한다.
- **Mutation 도구 호환성·비용**: Node 내장 runner와 TypeScript에 맞지 않거나 실행 시간이 길 수 있다. 핵심 모듈부터 검증하고, 일반 CI gate와 분리하며, 도구 변경은 승인 대상으로 둔다.
- **대규모 이름 변경 위험**: 테스트명 변경 중 assertion·mock·fixture가 바뀔 수 있다. Stage 2 이동과 Stage 3 이름 변경을 분리하고 각 단계의 diff와 실행 결과를 확인한다.

## 승인 요청 사항

- 수행계획서의 5단계 분할을 실제 구현 단위로 확정
- Stage 1에서 `docs/testing.md`와 baseline·분류 매핑을 먼저 확정
- Stage 2에서 테스트 파일을 지정된 관심사별 하위 디렉터리로 이동하고 직접 경로를 함께 갱신
- Stage 3에서 assertion을 유지한 채 `describe`·`test`명을 구조화
- Stage 4에서 Node 내장 Line·Branch coverage와 전체 70/60, 핵심 90/80 기준을 CI에 연결
- Stage 5에서 핵심 모듈 Mutation testing을 일반 CI gate와 분리해 운영
- 각 Stage 완료 후 보고서 작성·커밋·다음 단계 승인 순서 준수

승인되면 Stage 1 구현과 검증을 시작한다.
