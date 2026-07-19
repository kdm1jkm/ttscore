# 단계 보고서

GitHub Issue: [#109](https://github.com/kdm1jkm/ttscore/issues/109)
구현계획서: [`task_109_impl.md`](../plans/task_109_impl.md)
Stage: 1

## 단계 목적

테스트 68개 파일의 현재 인벤토리와 실행 범위를 확인하고, 관심사별 디렉터리·파일명·테스트명 규칙과 Line·Branch coverage 운영 기준을 확정한다. 다음 단계에서 파일을 이동할 때 사용할 재귀 테스트 실행 패턴과 직접 경로 참조도 확인한다.

## 산출물

| 파일 | 변경 요약 |
|---|---|
| `docs/testing.md` | 테스트 디렉터리 계층, 파일명·테스트명 규칙, 실행 명령, 전체·핵심 coverage 기준, Mutation testing 운영 원칙을 공식 기여자 문서로 정리했다. |
| `mydocs/working/task_109_stage1.md` | Stage 1의 baseline, 검증 결과, 잔여 위험과 다음 단계 영향을 기록한다. |

## 본문 변경 정도 / 본문 무손실 여부

`docs/testing.md`는 기존 문서를 이동하거나 덮어쓰지 않고 새로 작성한 공식 테스트 가이드다. 제품 코드, 테스트 assertion, 기존 테스트 파일은 변경하지 않았다. 의존성 설치는 누락된 `node_modules`를 복원하기 위한 작업이며 lockfile과 추적 파일은 변경하지 않았다.

## 검증 결과

실행 명령:

```bash
node --version
pnpm test
node --env-file-if-exists=.env --experimental-test-coverage --test "tests/**/*.test.ts"
rg --files tests | Sort-Object
rg -n "tests/.*\\.test\\.ts|tests/\\*\\.test\\.ts" package.json .github docs
git diff --check
```

결과:

- `node --version`: OK — `v24.18.0`.
- `pnpm test`: OK — 총 298개, 통과 298개, 실패 0개.
- 전체 coverage: OK — Line 92.78%, Branch 88.16%, Functions 92.72%.
- `rg --files tests | Sort-Object`: OK — 현재 root에 있는 테스트 파일 68개를 확인했다.
- 경로 검색: OK — 현재 `package.json`의 `tests/*.test.ts`, Supabase workflow의 개별 root 경로, `docs/architecture.md`의 architecture 테스트 경로를 확인했다. 이 경로들은 Stage 2에서 갱신한다.
- `git diff --check`: OK — 경고 없음.

추가로 핵심 baseline을 다음 범위로 측정했다.

```bash
node --env-file-if-exists=.env \
  --experimental-test-coverage \
  --test-coverage-include="src/domain/**/*.ts" \
  --test-coverage-include="src/server/room-application-service.ts" \
  --test "tests/**/*.test.ts"
```

- 핵심 범위: OK — Line 95.74%, Branch 88.99%, Functions 96.23%.

초기 구현계획서의 `--test tests`는 Node.js 24에서 디렉터리 모듈로 해석되어 실패했다. 실제 지원되는 `--test "tests/**/*.test.ts"`로 수정하고, 구현계획서 검증 명령 보정 커밋 `1df1cf1`에 반영한 뒤 동일 Stage 검증을 다시 통과시켰다.

## 잔여 위험

- `package.json`은 아직 root 파일만 대상으로 하는 `tests/*.test.ts`를 사용한다.
- Supabase workflow와 architecture 문서에 root 테스트 경로가 남아 있다.
- 파일명별 정확한 하위 디렉터리 매핑은 문서에 정의한 분류를 기준으로 Stage 2에서 적용해야 한다.
- coverage baseline은 Stage 4에서 설정 파일과 임계값으로 고정하기 전의 측정값이다.
- 실행 시 `.env not found. Continuing without it.` 경고가 출력되지만, 현재 테스트는 환경파일 없이 모두 통과했다.

## 다음 단계 영향

- Stage 2는 `tests/**/*.test.ts` 재귀 glob을 기준으로 `package.json` 테스트 명령을 갱신한다.
- Stage 2는 현재 확인한 `package.json`, `.github/workflows/deploy-supabase.yml`, `docs/architecture.md`의 직접 경로를 새 디렉터리로 갱신한다.
- Stage 2는 68개 파일의 이동 전후 목록과 `pnpm test` 결과를 비교해야 한다.
- 핵심 coverage 대상 후보는 `src/domain/**/*.ts`와 `src/server/room-application-service.ts`이며, Stage 4에서 최종 확정한다.

## 승인 요청

- Stage 1 산출물과 검증 결과를 승인하면 Stage 2 디렉터리·파일명 재구성으로 진행한다.
