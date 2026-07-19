# 단계 보고서

GitHub Issue: [#109](https://github.com/kdm1jkm/ttscore/issues/109)
구현계획서: [`task_109_impl.md`](../plans/task_109_impl.md)
Stage: 4

## 단계 목적

Node.js 내장 test runner의 Line·Branch coverage 임계값을 package script와 GitHub Actions 검증 흐름에 연결한다. 전체 코드에는 Line 70%·Branch 60%, 핵심 비즈니스 로직에는 Line 90%·Branch 80% 기준을 적용한다.

## 산출물

| 파일 | 변경 요약 |
|---|---|
| `package.json` | `test:coverage`, `test:coverage:core` 명령과 `verify`의 lint → coverage → build 순서를 추가했다. |
| `.github/workflows/verify.yml` | install 이후 lint, 전체 coverage, 핵심 coverage, build를 개별 단계로 고정했다. |
| `docs/testing.md` | coverage 명령, 임계값, CI 실행 순서와 핵심 범위를 문서화했다. |
| `mydocs/working/task_109_stage4.md` | Stage 4 구현·검증·잔여 위험을 기록했다. |

## 본문 변경 정도 / 본문 무손실 여부

제품 소스와 테스트 본문은 변경하지 않았다. `package.json`, workflow, 테스트 운영 문서에만 coverage 실행과 gate를 추가했으며, 기존 테스트 재귀 범위 `tests/**/*.test.ts`와 Stage 1에서 확정한 핵심 include 범위를 유지했다.

## 검증 결과

실행 명령:

```bash
pnpm test:coverage
pnpm test:coverage:core
pnpm lint
pnpm build
pnpm verify
git diff --check
```

결과:

- `pnpm test:coverage`: 통과. `298 passed, 0 failed`, 전체 Line 92.78%·Branch 88.05%로 70/60 기준 충족.
- `pnpm test:coverage:core`: 통과. `298 passed, 0 failed`, 핵심 Line 95.74%·Branch 88.99%로 90/80 기준 충족.
- `pnpm lint`: 통과. Biome 218개 파일 검사, 수정 사항 없음.
- `pnpm build`: 통과. Next.js production build와 TypeScript 검증 완료.
- `pnpm verify`: 통과. lint → 전체 coverage → 핵심 coverage → build 순서를 재현했다.
- `git diff --check`: 통과.
- 임계값 실패 검증: Line·Branch를 99%로 설정한 별도 명령이 exit code 1과 `92.78% line`, `88.16% branch` 미달 메시지를 반환했다.
- 정적 workflow 점검: install → lint → 전체 coverage → 핵심 coverage → build 순서를 확인했다.

## 잔여 위험

- Node.js 내장 coverage reporter는 실행된 모듈을 집계하므로 전체 수치는 테스트 import 변화에 따라 달라질 수 있다. 핵심 gate는 지정된 domain과 application service include 범위로 고정했다.
- Mutation testing은 Stage 5에서 핵심 모듈에 선택 적용하며, 현재 CI gate에는 포함하지 않았다.

## 다음 단계 영향

- Stage 5는 `pnpm test:coverage:core`와 현재 핵심 include 범위를 기준으로 mutation testing 대상을 검증한다.
- Mutation testing은 일반 CI의 Line·Branch gate와 분리된 명령으로 운영한다.

## 승인 요청

- Stage 4 산출물과 검증 결과를 승인하면 Stage 5 핵심 모듈 Mutation testing 및 통합 정리로 진행한다.
