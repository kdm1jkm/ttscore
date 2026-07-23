# Task #149 Stage 4 보고서

GitHub Issue: [#149](https://github.com/kdm1jkm/ttscore/issues/149)
구현계획서: [`task_149_impl.md`](../plans/task_149_impl.md)
Stage: 4

## 단계 목적

Stage 4는 Stage 1~3 산출물을 빈 local Supabase와 프로젝트 통합 검증으로 확인하고, migration fresh apply와 최종 정적 검증이 모두 통과하는지 기록하는 단계다.

## 산출물

| 파일 | 변경 요약 |
|---|---|
| `mydocs/working/task_149_stage4.md` | local Supabase fresh apply, `supabase:verify`, lint/build, 컨테이너 종료 결과를 기록했다. |

## 본문 변경 정도 / 본문 무손실 여부

보고서 작성만 수행했다. Stage 4에서 제품 코드, SQL, 공식 문서 본문은 추가 수정하지 않았다.

## 검증 결과

실행 명령:

```bash
node --env-file-if-exists=.env --test tests/integration/supabase/supabase-migrations.test.ts tests/integration/supabase/supabase-schema.test.ts tests/integration/supabase/supabase-deploy-workflow.test.ts tests/deployment/deployment-docs.test.ts
corepack pnpm install --frozen-lockfile
corepack pnpm supabase:up -- -p ttscore-supabase-149
corepack pnpm supabase:verify -- -p ttscore-supabase-149
corepack pnpm supabase:down -- -p ttscore-supabase-149
corepack pnpm lint
corepack pnpm build
git diff --check
git status --short
docker ps --filter name=ttscore-supabase-149 --format {{.Names}}
```

결과:

- OK: Node test 4개 파일 실행 결과 `tests 41`, `pass 41`, `fail 0`.
- OK: 기본 `pnpm`이 9.15.3이라 `pnpm install --frozen-lockfile`은 lockfile override mismatch로 실패했다. `packageManager`에 맞춰 `corepack pnpm install --frozen-lockfile`을 실행했고 pnpm 11.7.0으로 dependency 설치가 통과했다.
- OK: `corepack pnpm supabase:up -- -p ttscore-supabase-149`가 DB/Auth/REST/Realtime/Kong/migrate 컨테이너를 생성하고 health check를 통과했다.
- OK: `corepack pnpm supabase:verify -- -p ttscore-supabase-149`가 JSONB v1 -> v4 compatibility, Event·Competition atomic creation, immutable ownership, parent membership, IDOR boundaries, runtime room atomicity, rollback, Realtime partition-independent room saves, anonymous auth, receive-only Realtime 검증을 통과했다.
- OK: `corepack pnpm supabase:down -- -p ttscore-supabase-149`가 모든 `ttscore-supabase-149-*` 컨테이너와 network를 제거했다.
- OK: `corepack pnpm lint` 결과 `Checked 293 files in 53ms. No fixes applied.`
- OK: `corepack pnpm build` 결과 Next.js 16.2.10 production build가 compile, TypeScript, static page generation을 통과했다.
- OK: `git diff --check` 경고 없이 통과.
- OK: `git status --short` 출력 없음.
- OK: `docker ps --filter name=ttscore-supabase-149 --format {{.Names}}` 출력 없음.

## 잔여 위험

- production `Deploy Supabase migrations` workflow dry-run/apply/final list는 `main` merge 후 GitHub Actions에서만 확인할 수 있다. 이번 Stage는 local fresh apply와 정적 workflow 계약까지 검증했다.
- `.env.local`과 `node_modules/`는 검증 과정에서 생성됐지만 gitignored 상태이며 `git status --short`에는 나타나지 않았다.

## 다음 단계 영향

- Stage 4까지 승인된 범위는 완료됐다. 이후에는 최종 결과보고서 작성, 최종 커밋, PR 게시를 위해 `task-final-report` 절차가 필요하다.

## 승인 요청

- Stage 4 산출물과 검증 결과를 승인하면 최종 결과보고서와 PR 게시 단계로 진행한다.
