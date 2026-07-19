# Task #118 Stage 6 보고서

GitHub Issue: [#118](https://github.com/kdm1jkm/ttscore/issues/118)
구현계획서: [`task_118_impl.md`](../plans/task_118_impl.md)
Stage: 6

## 단계 목적

GitHub Actions의 Verify workflow에서 Docker 기반 local Supabase 기동을 제거해 CI 실행 시간을 줄이고, 실제 DB·Realtime 검증은 로컬 또는 별도 통합 환경에서 수행하도록 역할을 분리한다.

## 산출물

| 파일 | 변경 요약 |
|---|---|
| `.github/workflows/verify.yml` | `env:local`, `supabase:up`, `supabase:verify`, `supabase:down` 단계 제거 |
| `tests/integration/supabase/supabase-verify-workflow.test.ts` | CI가 local Supabase에 의존하지 않는다는 계약 검증으로 변경 |
| `mydocs/plans/task_118_impl.md` | Stage 6 범위·검증·의존성 기록 |
| `mydocs/working/task_118_stage6.md` | 단계 결과 기록 |

## 본문 변경 정도 / 본문 무손실 여부

애플리케이션 저장·Broadcast 구현과 `scripts/verify-local-supabase.mjs`는 변경하지 않았다. 파티션 없는 실제 저장 검증 경로는 보존하되, GitHub Actions 표준 Verify workflow에서만 실행하지 않도록 분리했다.

## 검증 결과

실행 명령:

```bash
pnpm exec node --test tests/integration/supabase/supabase-verify-workflow.test.ts
pnpm test
pnpm lint
git diff --check
```

결과:

- OK — Verify workflow 계약 테스트 2개가 `pnpm env:local`, `pnpm supabase:up`, `pnpm supabase:verify`, `pnpm supabase:down` 미포함과 `pnpm verify` 실행을 확인했다.
- OK — `pnpm test`: 326개 통과, 실패 0개.
- OK — `pnpm lint` 통과.
- OK — `git diff --check` 통과.

## 잔여 위험

- 표준 CI에서는 실제 Realtime 파티션 생성과 파티션 없는 저장을 실행하지 않으므로, 해당 회귀 시나리오는 로컬 또는 별도 통합 환경에서 주기적으로 수행해야 한다.
- 저장 RPC의 파티션 독립성은 migration·schema·계약 테스트로 계속 확인한다.

## 다음 단계 영향

- PR #123의 workflow 변경과 Stage 6 보고서를 포함해 Verify Check를 다시 확인한다.
- 운영 migration 적용은 PR merge 후 기존 배포 workflow의 승인 조건을 따른다.

## 승인 요청

- Stage 6 결과를 검토하고 갱신된 PR #123의 merge 여부를 승인해 주십시오.
