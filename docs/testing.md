# 테스트 가이드

이 문서는 TTScore 테스트의 위치, 파일명, 테스트명, 실행 방법과 coverage 운영 기준을 정의한다. 테스트를 추가하거나 옮길 때 이 문서를 기준으로 삼는다.

## 현재 기준

- 테스트 파일: 104개
- 테스트 케이스: 504개
- 테스트 suite: 84개
- 테스트 실행: `pnpm test`
- 현재 기준 실행 결과: 504 passed, 0 failed
- Node.js: 24.x

Task #196의 구조화 결과 모든 테스트 파일은 source 소유권과 실행 경계에 대응하는 하위 디렉터리에 배치되어 있다. Stage 6에서 실제 UI와 Tailwind 표현 계층 사이의 경계를 검사하는 architecture test 1개를 추가했으며, 나머지 테스트 assertion과 제품 동작은 구조 변경의 대상이 아니다.

## 디렉터리 구조

테스트 위치는 파일명 접두사를 반복하는 flat 구조보다 실행 경계와 책임을 먼저 드러내야 한다.

| 경로 | 책임 | 예시 대상 |
|---|---|---|
| `tests/architecture/` | 의존성 방향과 클라이언트·서버 경계 | architecture, client component boundary |
| `tests/app/` | route 조합, form 경계와 route-local 표시 모델 | create, resource form, rendering strategy |
| `tests/domain/room/` | 경기방 도메인 모델·문서·이벤트·권한·순위·실시간 | `room-*` domain tests |
| `tests/domain/match/` | 경기 입력·점수·세트·승자 전용 흐름과 표시 모델 | `match-*`, score, winner-only |
| `tests/domain/competition/` | 대회 문서·DSL·실행 graph·진출 규칙 | competition DSL, advancement, room plan |
| `tests/domain/event/` | 행사 문서와 행사·대회 Realtime 계약 | event document, realtime envelope |
| `tests/domain/resource/` | 둘 이상의 aggregate가 공유하는 순수 계약 | ownership |
| `tests/server/room/`, `tests/server/competition/`, `tests/server/event/` | application service와 server projector | transaction, snapshot projection |
| `tests/integration/local/` | local env, Docker Compose, local-up, port selection, final 검증 | `local-*`, Docker, env |
| `tests/integration/supabase/` | schema, migration, deploy workflow, realtime publish | `supabase-*`, realtime publish |
| `tests/http/` | route, CSP, origin, request origin, rate limit | health, origin, CSP |
| `tests/ui/` | UI 경계, 색상·문구, 접근 UI, 탭, fullscreen, UX acceptance | UI and acceptance tests |
| `tests/lib/` | 독립 유틸리티와 공통 표시 규칙 | ID, JSON, numbers, ordering |
| `tests/deployment/` | 배포 문서·환경 예시·배포 계약 | deployment and Compose contracts |
| `tests/support/`, `tests/fixtures/` | 여러 테스트가 공유하는 store와 fixture | memory aggregate stores, paste flow |

새 테스트는 기존 디렉터리의 책임에 맞춰 배치한다. 둘 이상의 책임에 걸친 테스트는 직접 import하는 주된 모듈과 실행 경계를 기준으로 선택하고, 임의의 `misc/` 또는 `other/` 디렉터리는 만들지 않는다.

## 파일명 규칙

- 파일명은 대상 모듈 또는 기능을 표현하는 소문자 kebab-case를 사용한다.
- 모든 테스트 파일의 접미사는 `.test.ts`로 통일한다.
- 파일명만 보고 테스트 대상과 대략적인 실행 범위를 파악할 수 있어야 한다.
- `test.ts`, `misc.test.ts`, `works.test.ts`처럼 의미 없는 이름은 사용하지 않는다.
- 기존 이름이 너무 넓으면 실제 대상이 드러나는 이름으로 바꾼다. 예를 들어 `ids.test.ts`는 room code·UUID 검증 대상이 드러나는 이름으로, `json.test.ts`는 JSON parsing 대상이 드러나는 이름으로 정비한다.
- 파일을 이동하거나 이름을 바꿀 때 상대 import, fixture, 문서, workflow의 경로를 함께 갱신한다.

권장 형태:

```text
tests/<area>/<feature>.test.ts
tests/<area>/<sub-area>/<feature>.test.ts
```

## 테스트명 규칙

테스트명은 테스트 대상, 조건·상태, 기대 결과를 읽을 수 있어야 한다.

- `describe`는 대상 모듈 또는 기능을 표현한다.
- `test`는 조건·상태와 기대 결과를 표현한다.
- 각 테스트 파일은 하나의 최상위 `describe`로 파일의 주제를 감싼다. 디렉터리 책임은 경로에, 기능 주제는 `describe`에, 시나리오는 `test`에 둔다.
- 정상, 경계, 실패, 권한, 동시성, 복구 시나리오는 이름에서 구분한다.
- assertion을 설명하는 이름보다 관찰 가능한 동작과 결과를 설명한다.
- 이름을 바꾸더라도 assertion, fixture, mock, 실행 범위를 함께 바꾸지 않는다.

권장 형태:

```ts
describe("room access", () => {
  test("when the viewer code is used, rejects every room mutation", () => {
    // assertion
  });
});
```

기존 테스트명이 이미 대상과 결과를 잘 설명하면 문장을 불필요하게 바꾸지 않는다. 구조화의 목적은 표현을 통일하고 검색 가능성을 높이는 것이지, 테스트 문구를 기계적으로 번역하거나 길게 만드는 것이 아니다.

## 테스트 실행

테스트 명령은 하위 디렉터리를 포함하도록 재귀 glob을 사용한다. Node.js 24 test runner에서는 디렉터리 경로를 `--test`에 직접 전달하기보다 재귀 glob을 사용한다.

```bash
pnpm test
node --env-file-if-exists=.env --test "tests/**/*.test.ts"
```

커버리지 실행에서 사용하는 재귀 glob과 일반 테스트 실행 범위는 일치해야 한다. 테스트를 이동한 뒤에는 `tests/` 루트에 `*.test.ts`가 남지 않았는지 확인한다.

Task #196에서 제거한 루트 1줄 wrapper는 재귀 glob이 이미 수집한 같은 파일을 다시 import해 40개 테스트를 중복 실행하고 있었다. wrapper 제거 전 543개·90 suite와 제거 후 고유 503개·84 suite의 차이는 중복 실행분이며, 실제 테스트 파일이나 assertion은 삭제하지 않았다.

## Coverage 실행

`package.json`의 coverage 명령은 Node.js 내장 test runner의 임계값 검사와 동일한 재귀 테스트 범위를 사용한다.

```bash
pnpm test:coverage       # 전체 Line 70% 이상, Branch 60% 이상
pnpm test:coverage:core  # 핵심 Line 90% 이상, Branch 80% 이상
```

`pnpm verify`와 GitHub Actions `Verify` workflow는 lint, 전체 coverage, 핵심 coverage, build 순서로 실행한다. Node runner가 coverage 표를 CI 로그에 출력하므로 별도 coverage 서비스나 artifact는 추가하지 않는다. 전체 기준은 기본 gate이고, 핵심 기준은 `src/domain/**/*.ts`와 `src/server/room/application-service.ts`에만 적용한다.

## Coverage 운영 기준

### 지표와 초기 기준

CI는 다음 두 지표를 사용한다.

- Line coverage: 실행된 코드 줄의 비율
- Branch coverage: 조건·분기의 실행 비율

초기 기준은 전체 코드에 대해 Line 70% 이상·Branch 60% 이상이다. 핵심 비즈니스 로직은 별도 범위로 Line 90% 이상·Branch 80% 이상을 목표로 한다. 이 수치는 assertion 품질을 대체하지 않으며, 숫자를 맞추기 위한 무의미한 테스트나 과도한 source exclusion은 허용하지 않는다.

Stage #109 baseline:

| 범위 | Line | Branch | Functions |
|---|---:|---:|---:|
| 전체 실행 코드 | 92.78% | 88.16% | 92.72% |
| `src/domain/**/*.ts` + `src/server/room/application-service.ts` | 95.74% | 88.99% | 96.23% |

최신 `origin/main` 리베이스 후 통합 재검증 결과:

| 범위 | Line | Branch | Functions |
|---|---:|---:|---:|
| 전체 실행 코드 | 92.70% | 87.69% | 93.25% |
| `src/domain/**/*.ts` + `src/server/room/application-service.ts` | 95.26% | 88.55% | 96.49% |

리베이스 과정에서 `origin/main`의 테스트 변경이 포함되어 테스트 케이스가 298개에서 323개로 증가했다. Stage baseline은 단계 실행 당시 수치로 보존하고, 위 최신 수치를 PR 준비 시점의 현재 기준으로 사용한다.

Task #196 테스트 재배치 후 현재 기준:

| 범위 | Line | Branch | Functions |
|---|---:|---:|---:|
| 전체 실행 코드 | 91.25% | 84.37% | 90.93% |
| `src/domain/**/*.ts` + `src/server/room/application-service.ts` | 94.67% | 87.44% | 95.63% |

baseline 측정 명령:

```bash
node --env-file-if-exists=.env \
  --experimental-test-coverage \
  --test "tests/**/*.test.ts"
```

핵심 범위 확인 명령:

```bash
node --env-file-if-exists=.env \
  --experimental-test-coverage \
  --test-coverage-include="src/domain/**/*.ts" \
  --test-coverage-include="src/server/room/application-service.ts" \
  --test "tests/**/*.test.ts"
```

### 범위와 제외

- coverage include·exclude는 실제 제품 실행 코드와 테스트의 import 관계를 기준으로 최소 설정한다.
- 테스트 코드 자체, 생성물, 도구 설정처럼 제품 동작을 나타내지 않는 파일은 정당한 사유를 기록한 뒤 제외할 수 있다.
- coverage 기준 미달을 숨기기 위한 광범위한 디렉터리 제외는 허용하지 않는다.
- baseline이 기준보다 낮아질 경우 원인, 정당한 제외, 단계적 상향 방안을 작업 문서에 기록하고 기준을 임의로 낮추지 않는다.

## Mutation testing

Mutation testing은 전체 코드와 모든 PR의 필수 gate가 아니다. 현재는 추가 dependency나 lockfile 변경 없이 Node.js 표준 `child_process`, ESM loader와 저장소의 TypeScript parser로 만든 최소 runner를 핵심 모듈에 선택 적용한다.

```bash
pnpm test:mutation
```

runner는 다음 네 모듈에서 비교 연산자와 boolean literal을 최대 8개씩 선택해 mutant를 만든다.

- `src/domain/room/scoring.ts`
- `src/domain/room/model.ts`
- `src/domain/match/result-validation.ts`
- `src/server/room/application-service.ts`

실제 소스 파일은 덮어쓰지 않고 loader가 자식 test runner에 mutant를 주입한다. 결과의 `Killed`는 테스트가 mutant를 검출했다는 뜻이고, `Survived`는 해당 변형을 검출하지 못한 테스트 공백 후보이며, `Errors`는 실행 절차 오류다. 출력에는 대상 모듈, 생성 mutant 수, killed·survived·error 수, mutation score, 실행 시간이 포함된다. 이 명령은 일반 `pnpm verify`와 GitHub Actions PR gate에서 분리해 주기 실행 또는 수동 실행으로 운영한다.

- 일반 `pnpm verify`와 분리한다.
- 도구 선택은 Node.js 내장 test runner와 TypeScript 소스 호환성, 실행 시간, 결과 해석 가능성을 기준으로 한다.
- 대상 모듈, 생성 mutant 수, 통과·실패·생존 mutant 수, 실행 시간을 결과에 남긴다.
- 전체 Path coverage, Condition coverage, MC/DC를 일반 CI 기준으로 추가하지 않는다.

## 경로 변경 점검

테스트를 이동하거나 이름을 바꿀 때 다음을 확인한다.

```bash
rg --files tests | Sort-Object
rg -n "tests/.*\.test\.ts|tests/\*\.test\.ts" package.json .github docs
pnpm test
git diff --check
```

`.github/workflows/deploy-supabase.yml`, `docs/architecture.md` 등 특정 테스트 경로를 참조하는 파일은 이동과 같은 변경에서 갱신한다.
