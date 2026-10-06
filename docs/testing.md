# 테스트 가이드

이 문서는 TTScore 테스트의 위치, 파일명, 테스트명, 실행 방법과 coverage 운영 기준을 정의한다. 테스트를 추가하거나 옮길 때 이 문서를 기준으로 삼는다.

## 실행 기준

- Node.js 24.x에서 `pnpm test`로 전체 테스트를 실행한다.
- 테스트 파일은 source 소유권과 실행 경계에 대응하는 하위 디렉터리에 둔다.
- 파일·테스트·suite 수와 coverage 측정값은 쉽게 바뀌므로 영구 문서가 아니라 해당 task 보고서에 기록한다.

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
| `tests/domain/tournament/` | 독립적인 탁구 경기 규칙의 통합 계약 | scoring, serve, standings |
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

Task #196에서 제거한 루트 1줄 wrapper는 재귀 glob이 이미 수집한 같은 파일을 다시 import하고 있었다. 정확한 전후 수집 수치는 [`task_196_stage5.md`](../mydocs/working/task_196_stage5.md)에 보존한다.

## 점수 동기화 검증

상세 점수는 고정 증감 연산의 ID 합집합으로 수렴한다. 단순 문자열·SQL 본문 비교 대신 도메인 계약, 실제 RPC와 실제 화면을 함께 확인한다.

- 도메인·서비스 테스트는 연산 순서·중복·동일 ID 변조·CAS 충돌·batch 원자성·핸디캡 단일 반영·완료 후 재전송을 검증한다. local pending과 remote tentative를 구분하고, DB refresh·generation 변경·역순 canonical 응답의 점수와 pending 상태도 확인한다.
- 실제 Supabase 검증은 기존 로컬 실행 환경에서 `pnpm supabase:verify -- -p <검증용-project>`를 사용한다. 구버전 조회가 row를 쓰지 않는지, 실제 점수 migration과 최초 v5 CAS가 점수·revision·소유권을 보존하는지, 별도 서비스 인스턴스의 같은 연산 재전송이 한 번만 저장되는지 확인한다. SQL 문자열 assertion은 이 동작 검증을 대신하지 않는다.
- 두 편집 화면과 읽기 화면에서 기준 5의 독립 `+1/+1`이 7로, 5→10 정정과 독립 `+1`이 11로 수렴하는지 확인한다. 세트 편집은 A 5→10·B 3→4와 독립 A `+1`이 A 11·B 4가 되어야 한다. 이미 다른 기기의 승인을 받았더라도 편집 원본의 증감을 다시 계산하지 않는다.
- 초기화는 필드 삭제가 아닌 숫자 0이다. 0의 독립 `-1/+1`과 99의 `+1/-1`이 각각 0과 99로 수렴하는지 확인하며, 두 기기의 동시 초기화로 생긴 음수 잔여 합계를 지우지 않는다. 좌우 교환·빠른 연속 입력·서브 변경·winner-only·읽기 전용 접근도 실제 화면에서 확인한다.
- 한 편집 화면을 offline으로 전환해 저장 실패 안내와 자신의 optimistic rollback을 확인한다. 다른 화면의 저장·Broadcast를 놓친 뒤 재연결과 foreground refresh로 DB 숫자가 복구되는지 확인한다. 경기 완료·정정·순위·Competition phase invalidation은 실제 서버 조합과 private 채널로 검증한다.
- 반복 입력에서는 승인 ID 수, 저장 문서와 authoritative event의 바이트 크기를 함께 측정한다. 임시 브라우저·서버·검증 스크립트를 정리하고 결과에는 성공 여부와 크기만 기록하며 access code·JWT·사용자 데이터는 남기지 않는다.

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

측정값은 해당 task 보고서에 남긴다. 영구 문서는 threshold와 실행 범위만 유지한다.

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

`.github/workflows/verify.yml`, `docs/architecture.md` 등 특정 테스트 경로를 참조하는 파일은 이동과 같은 변경에서 갱신한다.
