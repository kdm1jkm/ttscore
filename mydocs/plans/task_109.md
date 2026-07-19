# 수행계획서

GitHub Issue: [#109](https://github.com/kdm1jkm/ttscore/issues/109)

## 목적

`tests/` 루트에 흩어진 68개 테스트를 관심사별 디렉터리로 재구성하고, 파일명과 테스트명을 일관된 규칙으로 정비한다. 테스트 탐색 명령과 CI를 하위 디렉터리 구조에 맞게 갱신하되 테스트 assertion과 제품 동작은 보존한다.

Line coverage와 Branch coverage를 기존 Node.js 내장 test runner 기반 CI 검증에 추가한다. 전체 코드에는 Line 70% 이상·Branch 60% 이상을 초기 기준으로 적용하고, 핵심 비즈니스 로직에는 Line 90% 이상·Branch 80% 이상을 목표로 별도 관리한다. Mutation testing은 전체 CI에 강제하지 않고 핵심 모듈에 한정한 주기 검증 절차로 마련한다.

## 배경

현재 `tests/`에는 68개 `*.test.ts` 파일이 루트에 직접 배치되어 있어 테스트 대상과 실행 범위를 한눈에 파악하기 어렵다. 파일명은 대체로 kebab-case지만 `ids.test.ts`, `json.test.ts`, `numbers.test.ts`처럼 대상이 넓거나 모호한 이름도 있고, 테스트명도 파일마다 대상·조건·기대 결과를 드러내는 정도가 다르다.

현재 `package.json`의 테스트 명령은 `tests/*.test.ts`만 지정하고, `.github/workflows/deploy-supabase.yml`과 `docs/architecture.md`에도 루트 파일 경로가 직접 기록되어 있다. `.github/workflows/verify.yml`은 `pnpm verify`를 실행하지만 coverage 기준은 없다.

Node.js 24.18.0의 내장 test runner가 `--experimental-test-coverage`, `--test-coverage-lines`, `--test-coverage-branches`, `--test-coverage-exclude` 옵션을 제공하므로, 우선 별도 coverage 수집 의존성을 추가하지 않고 기존 실행 기반을 확장한다. Mutation testing은 Node 내장 runner와의 호환성·실행 비용을 핵심 모듈에 한정해 확인한다.

## 범위

### 포함

- 68개 테스트 파일의 대상 모듈·관심사·실행 경계를 목록화하고 이동 매핑을 확정한다.
- 다음 방향의 하위 디렉터리 계층을 적용한다.
  - `tests/architecture/`: 의존성 방향과 클라이언트·서버 경계
  - `tests/domain/room/`: 경기방 도메인 모델·문서·이벤트·권한·순위·실시간 모델
  - `tests/domain/match/`: 경기 입력·점수·세트·승자 전용 흐름과 표시 모델
  - `tests/domain/tournament/`: 대회 진행과 점수 규칙
  - `tests/integration/local/`: local env, Docker Compose, local-up, port selection, final 검증
  - `tests/integration/supabase/`: schema, migration, deploy workflow, realtime publish
  - `tests/http/`: health route, CSP, origin, request origin, rate limit
  - `tests/ui/`: UI 경계, 색상·문구, 접근 UI, 탭, fullscreen, UX acceptance
  - `tests/lib/`: ID, JSON, 숫자, 순서·표시용 독립 유틸리티
  - `tests/deployment/`: 배포 문서·환경 예시·배포 계약 검증
- 위 계층을 기준으로 파일명을 재검토하고, 대상이 모호한 파일은 실제 모듈·기능이 드러나는 소문자 kebab-case로 이름을 정비한다. 모든 테스트 파일은 `*.test.ts`를 유지한다.
- 테스트명을 `describe`와 `test` 계층으로 구조화한다.
  - `describe`는 대상 모듈·기능을 표현한다.
  - `test`는 조건·상태와 기대 결과를 표현한다.
  - 정상·경계·실패·권한·동시성·복구 시나리오를 이름에서 구분할 수 있게 한다.
- 하위 디렉터리의 모든 테스트를 탐색하도록 `package.json`의 test 스크립트와 필요한 직접 경로 참조를 갱신한다.
- 상대 import, fixture 경로, 스크립트 경로를 파일 이동에 맞게 갱신한다.
- `.github/workflows/deploy-supabase.yml`, `docs/architecture.md` 등 루트 테스트 경로를 참조하는 항목을 갱신한다.
- Line·Branch coverage 수집, 리포트, 임계값 검증 명령을 추가한다.
- `.github/workflows/verify.yml`에서 coverage 기준을 검증하도록 연결한다.
- 전체 기준은 초기 CI gate로 Line 70% 이상·Branch 60% 이상을 설정한다.
- 핵심 비즈니스 로직의 대상 파일, 제외 파일, Line 90% 이상·Branch 80% 이상 목표를 문서와 설정에 명시한다. 현재 baseline이 미달하면 근거를 남긴 단계적 상향 방안을 사용한다.
- 핵심 비즈니스 로직에 한정한 Mutation testing 도구·설정·실행 명령과 주기 검증 절차를 마련한다.
- 테스트 구조·명명·coverage 실행 방법을 기여자용 공식 문서에 기록한다.

### 제외

- 제품 코드의 동작 변경
- 테스트 assertion의 의미 변경, 테스트 범위의 임의 축소, 실패 테스트의 무시
- 테스트 프레임워크 교체
- 전체 코드에 대한 Mutation testing 강제 또는 CI 필수 gate화
- 전체 Path coverage, Condition coverage, MC/DC를 필수 지표로 추가
- 테스트 실행 시간 최적화를 위한 별도 구조 개편
- Next.js 서버 동작 변경 및 기능 UI 변경

## 설계 방향

- 테스트 위치는 파일명 접두사만 반복하는 flat 구조를 피하고, 먼저 실행 경계와 책임을 나타내는 디렉터리를 선택한 뒤 파일명으로 세부 대상을 표현한다.
- `room-*`처럼 범위가 넓은 기존 파일은 assertion을 임의로 분해하지 않는다. 이동 단계에서는 우선 책임이 명확한 위치로 옮기고, 파일 분할이 필요한 경우 테스트 의미 보존 여부를 별도로 검증한다.
- 파일명은 대상 모듈 또는 기능을 직접 표현하는 소문자 kebab-case와 `.test.ts` 접미사를 사용한다. `test.ts`, `misc.test.ts` 같은 의미 없는 이름은 허용하지 않는다.
- 테스트명은 `describe("대상")` 아래 `test("조건에서 기대 결과")` 형태를 기본으로 하며, 기존 영어 테스트명의 의미와 assertion은 유지하면서 구조만 정비한다.
- 테스트 실행은 Node.js 내장 test runner의 디렉터리 재귀 탐색을 사용한다. 실행 범위가 의도치 않게 넓어지지 않도록 `tests` 하위의 `*.test.ts` 규칙을 검증한다.
- coverage는 Node.js 내장 runner의 Line·Branch coverage와 임계값 옵션을 우선 사용한다. 보고 형식이나 파일별 기준이 부족할 때만 최소 추가 도구를 검토하며, 도구 선택 근거를 단계 보고서에 남긴다.
- coverage 대상은 실제 제품 소스와 테스트가 import하는 실행 코드로 명시한다. 설정·생성물·테스트 자체 등 제외 대상은 무분별한 제외를 피하고 문서에 사유를 기록한다.
- 전체 Line·Branch 기준은 CI의 빠른 회귀 신호로 사용하고, 핵심 도메인 모듈의 높은 목표는 별도 측정 단위로 관리한다. 숫자만 높이기 위해 assertion을 약화하거나 소스 제외 범위를 넓히지 않는다.
- Mutation testing은 `src/domain/` 및 핵심 application service 등 변경 영향이 큰 모듈부터 선택 적용한다. 실행 비용이 큰 mutation 검증은 일반 PR gate와 분리하고 주기 실행 결과를 기록한다.
- 테스트 구조·명명·coverage 운영 규칙은 기여자가 반복 참조할 수 있으므로 `docs/testing.md`에 공식화한다. Issue별 판단·단계 결과는 `mydocs/`에만 남긴다.

## 문서 위치 판단

| 파일 | 분류 | 대상 독자 | 선택 위치 | 대안 위치 | 선택 이유 |
|---|---|---|---|---|---|
| `docs/testing.md` | 공식 기여자 문서 | 기여자·유지보수자 | `docs/testing.md` | `mydocs/manual/`, `mydocs/tech/` | 테스트 디렉터리, 명명 규칙, 실행·coverage 기준은 이 저장소에서 반복 참조할 공식 개발 문서이므로 기존 공식 문서 루트인 `docs/`에 둔다. `mydocs/manual/`은 Hyper-Waterfall 운영 규칙용이고 `mydocs/tech/`는 조사·판단 초안용이므로 대안으로 선택하지 않는다. |
| `mydocs/plans/task_109.md` 및 후속 보고서 | 작업 산출물 | 작업지시자·다음 세션 AI | `mydocs/plans/`, `mydocs/working/`, `mydocs/report/` | `docs/` | Issue별 승인·단계 결과·최종 결과는 공식 제품 문서가 아니라 Hyper-Waterfall 작업 기억이므로 `mydocs/`에 둔다. |

## 예상 변경 파일

신규:

- `mydocs/plans/task_109.md`
- `docs/testing.md`
- coverage 또는 Mutation testing을 별도 설정 파일로 선택할 경우 해당 설정 파일

수정:

- `tests/**/*.test.ts` — 디렉터리 이동, 파일명 정비, 테스트명 구조화
- `package.json` — 재귀 테스트 실행, coverage·mutation 명령
- `pnpm-lock.yaml` — 추가 도구를 선택할 경우에만
- `.github/workflows/verify.yml` — coverage 기준 검증
- `.github/workflows/deploy-supabase.yml` — Supabase 테스트 경로 갱신
- `docs/architecture.md` — 테스트 경로와 실행 명령 갱신

이번 task 산출물:

- `mydocs/plans/task_109.md`
- `mydocs/plans/task_109_impl.md`
- `mydocs/working/task_109_stage{N}.md`
- `mydocs/report/task_109_report.md`

## 잠정 단계

- **Stage 1 — 테스트 인벤토리·분류 및 규칙 확정**
  - 68개 파일과 테스트명을 목록화하고 디렉터리·파일명·테스트명 매핑을 확정한다.
  - 현재 테스트 통과 결과와 Node 내장 coverage baseline을 측정하고 핵심 비즈니스 모듈·제외 대상을 정한다.
  - `docs/testing.md`에 규칙 초안을 작성한다.
  - 검증: 파일 목록 대조, `pnpm test`, coverage baseline, `git diff --check`.
- **Stage 2 — 디렉터리·파일명 재구성**
  - 확정된 매핑에 따라 테스트를 이동·이름 변경하고 상대 import·fixture·workflow·문서 경로를 갱신한다.
  - `package.json` 테스트 탐색을 하위 디렉터리 기준으로 바꾼다.
  - 검증: 이동 전후 파일 수·목록 비교, `pnpm test`, Supabase 관련 직접 실행, lint.
- **Stage 3 — 테스트명 구조화**
  - 테스트 파일의 `describe`·`test` 계층과 조건·기대 결과 명명을 정비한다.
  - assertion 결과와 테스트 수가 변하지 않는지 확인한다.
  - 검증: 테스트명 구조 검사, `pnpm test`, 주요 domain·UI 테스트 재실행, lint.
- **Stage 4 — Line·Branch coverage와 CI 기준 도입**
  - Node 내장 coverage 실행 명령, 리포트, 전체·핵심 모듈 기준을 추가한다.
  - `pnpm verify` 및 `.github/workflows/verify.yml`에 coverage 검증을 연결한다.
  - 검증: coverage threshold 성공·실패 경계 확인, `pnpm test`, `pnpm lint`, `pnpm build`, CI workflow 정적 확인.
- **Stage 5 — 핵심 모듈 Mutation testing 및 통합 정리**
  - 핵심 모듈 대상 Mutation testing 명령·설정·주기 실행 절차를 추가하고 결과 해석 방법을 문서화한다.
  - 전체 테스트, coverage, lint, build, CI 경로를 통합 검증하고 최종 규칙 문서를 확정한다.
  - 검증: mutation 명령, `pnpm verify`, `pnpm build`, `git diff --check`, clean working tree.

## 검증 계획

### 단계별 검증

- Stage 1
  - `pnpm test`
  - Node 내장 coverage baseline 명령
  - 68개 테스트 파일 목록 및 대상 매핑 비교
- Stage 2
  - `pnpm test`
  - Supabase migration·schema·deploy workflow 관련 테스트 직접 실행
  - `pnpm lint`
  - 이동 전후 `*.test.ts` 목록 비교
- Stage 3
  - `pnpm test`
  - `describe`·`test` 명명 규칙 정적 검사
  - 핵심 room·match 테스트 직접 실행
- Stage 4
  - Line·Branch threshold가 적용된 coverage 명령
  - `pnpm lint`
  - `pnpm build`
  - `pnpm verify`
  - `.github/workflows/verify.yml`의 coverage 단계 검토
- Stage 5
  - 핵심 모듈 Mutation testing 명령
  - `pnpm verify`
  - `pnpm build`
  - `git diff --check`
  - GitHub Actions 검증 경로 확인

Next.js 서버를 직접 확인해야 하는 변경이 생길 경우 Issue #109 전용 포트 `10109`를 사용한다.

- `pnpm dev -p 10109`
- `pnpm start -p 10109`

현재 계획의 중심은 테스트 실행·CI 구조이며 서버 동작 변경은 제외하므로, 실제 서버 검증이 불필요하면 해당 명령은 실행하지 않고 검증 한계에 기록한다. 실행할 경우 종료 결과와 포트 충돌 여부를 함께 기록한다.

### 통합 검증

- 모든 `*.test.ts`가 정의된 하위 디렉터리에 있고 `tests/` 루트에 테스트 파일이 없다.
- `pnpm test`가 전체 테스트를 발견하고 기존 assertion을 통과시킨다.
- Line 70% 이상·Branch 60% 이상의 전체 coverage CI 기준이 검증된다.
- 핵심 비즈니스 로직의 Line 90% 이상·Branch 80% 이상 목표와 적용 대상이 확인된다.
- 핵심 모듈 Mutation testing을 주기적으로 실행할 수 있다.
- `pnpm verify`와 GitHub Actions 검증 흐름이 성공한다.
- `git status --short`가 PR 준비 전 빈 출력이다.
- `git diff --check`가 경고 없이 통과한다.

## 리스크

- **테스트 경로 누락**: 파일 이동 후 `package.json`, Supabase workflow, 공식 문서의 직접 경로가 남으면 일부 테스트가 CI에서 빠질 수 있다. 이동 전후 목록 비교와 `rg` 경로 검색을 수행한다.
- **상대 import·fixture 경로 오류**: 하위 디렉터리 이동으로 상대 경로가 깨질 수 있다. 모든 이동 파일을 `pnpm test`로 실행하고 실패 시 해당 단계에서 복구한다.
- **테스트명 일괄 변경의 의미 손실**: bulk rewrite가 assertion이나 조건을 바꿀 수 있다. 테스트명 변경과 assertion 변경을 분리하고 diff를 검토한다.
- **coverage baseline 미달**: 기존 코드의 전체 또는 핵심 기준이 즉시 충족되지 않을 수 있다. 기준 산정 근거를 남기고, 생성 코드·설정 코드 등 정당한 제외와 단계적 상향만 허용한다.
- **coverage 도구의 실행 범위 오판**: Node runner가 import된 실행 코드나 native 모듈을 다르게 집계할 수 있다. 실제 리포트를 확인하고 include·exclude 범위를 최소화한다.
- **Mutation testing 실행 비용**: 핵심 모듈 전체를 돌리면 로컬·CI 시간이 과도하게 늘 수 있다. 핵심 모듈을 좁히고 일반 CI gate와 분리한다.
- **문서 위치 오해**: 테스트 규칙을 `mydocs/manual/`에 두면 제품 저장소 기여자 문서와 Hyper-Waterfall 운영 문서가 섞인다. 공식 규칙은 `docs/testing.md`, 작업 맥락은 `mydocs/`로 분리한다.

## 승인 요청 사항

- `tests/architecture`, `tests/domain`, `tests/integration`, `tests/http`, `tests/ui`, `tests/lib`, `tests/deployment` 중심의 디렉터리 계층
- 대상 모듈을 드러내는 kebab-case 파일명과 `describe`·`test` 기반 테스트명 규칙
- Node.js 내장 test runner 기반 Line·Branch coverage 도입
- 전체 Line 70%·Branch 60%, 핵심 로직 Line 90%·Branch 80% 기준 및 baseline·단계적 상향 방식
- 핵심 모듈에 한정하고 일반 CI gate와 분리하는 Mutation testing 운영
- 기여자용 공식 문서 위치를 `docs/testing.md`로 선택하는 판단
- 위 5단계 작업 순서

승인되면 `task_109_impl.md`에서 각 단계의 산출물, 검증 명령, 커밋 메시지를 구체화한다.
