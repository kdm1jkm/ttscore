# 단계 보고서

GitHub Issue: [#109](https://github.com/kdm1jkm/ttscore/issues/109)
구현계획서: [`task_109_impl.md`](../plans/task_109_impl.md)
Stage: 5

## 단계 목적

핵심 비즈니스 로직에 한정한 Mutation testing 경로를 추가하고, 일반 Line·Branch coverage·lint·build 검증과 분리된 반복 실행 절차를 마련한다. 전체 CI와 PR 필수 gate에는 Mutation testing을 포함하지 않는다.

## 산출물

| 파일 | 변경 요약 |
|---|---|
| `scripts/mutation-core.mjs` | TypeScript AST로 비교 연산자·boolean literal mutant를 선택하고, 자식 Node test runner를 실행해 killed·survived·error·score·실행 시간을 출력한다. |
| `scripts/mutation-loader.mjs` | 실제 소스 파일을 덮어쓰지 않고 지정된 핵심 모듈에 단일 mutant를 ESM loader로 주입한다. |
| `package.json` | `pnpm test:mutation` 명령을 추가했다. 기존 `verify`와 coverage·CI gate 순서는 변경하지 않았다. |
| `docs/testing.md` | 대상 모듈, mutant 선택 범위, 결과 해석과 주기·수동 실행 정책을 기록했다. 추가 dependency·lockfile 변경은 없다. |
| `mydocs/working/task_109_stage5.md` | Stage 5 구현·검증·잔여 위험을 기록했다. |

## 본문 변경 정도 / 본문 무손실 여부

제품 소스와 테스트 본문은 변경하지 않았다. Mutation runner는 자식 프로세스의 loader 단계에서만 변형을 주입하며 실행 종료 후 작업 트리의 원본 파일을 수정하지 않는다. `git status` 확인 결과 대상 `src/domain`·`src/server`에는 변경이 없다.

## 검증 결과

실행 명령:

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

결과:

- `pnpm test:mutation`: 통과. 대상 4개 모듈, mutant 32개(모듈별 최대 8개), killed 29개, survived 3개, error 0개, mutation score 90.63%, 실행 시간 39.42초.
- survived 후보: `src/domain/room-model.ts`의 line 42, 130, 134에서 `=== → !==` 변형 3개. 현재는 테스트 공백 후보로 기록하며 일반 gate 실패로 처리하지 않는다.
- `pnpm test:coverage`: 통과. `298 passed, 0 failed`, 전체 Line 92.78%·Branch 88.16%.
- `pnpm test:coverage:core`: 통과. `298 passed, 0 failed`, 핵심 Line 95.74%·Branch 88.99%.
- `pnpm lint`: 통과. Biome 220개 파일 검사, 수정 사항 없음.
- `pnpm build`: 통과. Next.js production build와 TypeScript 검증 완료.
- `pnpm verify`: 통과. lint → 전체 coverage → 핵심 coverage → build 순서를 재현했다.
- `git diff --check`: 통과.
- `git status --short`: 보고서 작성 전 변경은 `docs/testing.md`, `package.json`, Mutation runner 2개로 제한되며 제품 source 변경은 없다.

## 잔여 위험

- 현재 4개 핵심 모듈에서 모듈별 8개 mutant만 선택하므로 가능한 모든 변형을 검사하지 않는다. survived 3개는 후속 테스트 보강 후보이다.
- 사내 최소 runner는 비교 연산자와 boolean literal 중심이며, 전체 mutation framework의 모든 연산자·리포트·병렬 실행 기능을 제공하지 않는다.
- Mutation testing은 실행 시간이 약 40초이므로 일반 PR gate가 아닌 주기·수동 검증으로 유지한다.

## 다음 단계 영향

- 구현 단계는 모두 완료되었으며, 다음 단계는 최종 보고서 작성·최신 main rebase·통합 검증·PR 준비다.
- 최종 보고서에는 Stage 1~5 커밋과 coverage baseline, Mutation 결과 및 survived 후보를 함께 연결한다.

## 승인 요청

- Stage 5 산출물과 전체 검증 결과를 승인하면 최종 보고서 및 PR 준비 절차로 진행한다.
