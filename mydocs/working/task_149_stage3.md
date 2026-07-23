# Task #149 Stage 3 보고서

GitHub Issue: [#149](https://github.com/kdm1jkm/ttscore/issues/149)
구현계획서: [`task_149_impl.md`](../plans/task_149_impl.md)
Stage: 3

## 단계 목적

Stage 3은 확정된 canonical migration history를 공식 운영 문서에 반영하고, production에서 `20260719153000` 이후 pending migration만 정상 workflow로 재실행해야 한다는 기준을 기록하는 단계다.

## 산출물

| 파일 | 변경 요약 |
|---|---|
| `docs/deployment.md` | 신규 프로젝트 canonical migration 목록을 9개 version으로 갱신하고, Task #149 production 재실행 기준과 최신 14인자 decoupled RPC 계약을 문서화했다. |
| `tests/deployment/deployment-docs.test.ts` | 9개 reviewed migration boundary와 Task #149 재실행 기준이 문서에 남아 있는지 검증하도록 갱신했다. |

## 본문 변경 정도 / 본문 무손실 여부

공식 운영 문서의 Supabase migration 절차 중 version 목록, baseline 표, production 재실행 기준, 최신 RPC 설명만 부분 수정했다. 기존 자격 증명 비노출, backup, `migration repair` 제한, `--include-all`·`db reset` 금지 정책은 유지했다.

## 검증 결과

실행 명령:

```bash
node --env-file-if-exists=.env --test tests/deployment/deployment-docs.test.ts tests/integration/supabase/supabase-deploy-workflow.test.ts && git diff --check
```

결과:

- OK: `.env not found. Continuing without it.` 후 `tests 9`, `pass 9`, `fail 0`.
- OK: `git diff --check` 경고 없이 통과.

## 잔여 위험

- production workflow 실제 재실행 결과는 PR merge 후 GitHub Actions에서만 확인할 수 있다. 이번 Stage는 문서와 정적 workflow 계약까지 검증했다.

## 다음 단계 영향

- Stage 4에서 local Supabase fresh apply, `pnpm supabase:verify`, lint/build, 관련 Node test를 통합 검증한다.

## 승인 요청

- 작업지시자가 이미 "stage 4까지 승인"을 명시했으므로, Stage 3 산출물과 검증 결과를 기록하고 Stage 4로 진행한다.
