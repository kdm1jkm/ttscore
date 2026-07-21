# Task #140 Stage 1 보고서

GitHub Issue: [#140](https://github.com/kdm1jkm/ttscore/issues/140)
구현계획서: [`task_140_impl.md`](../plans/task_140_impl.md)
Stage: 1

## 단계 목적

운영 Realtime smoke 전에 Task #136 배포 후 확인 전제가 되는 이슈·PR 상태, 배포 환경 변수 이름 기준, Supabase·배포 콘솔 접근 가능 여부를 비밀값 없이 확인한다. 이번 단계에서는 운영 SQL, migration repair, public channel 설정, secret 값을 변경하거나 조회하지 않는다.

## 산출물

| 파일 | 변경 요약 |
|---|---|
| `mydocs/working/task_140_stage1.md` | 운영 사전 조건 확인 결과와 blocked 항목을 sanitized 형태로 기록 |

## 본문 변경 정도 / 본문 무손실 여부

문서 산출물만 신규 작성했다. 제품 코드, migration, 공식 운영 문서, 운영 설정은 변경하지 않았다.

## 검증 결과

실행 명령:

```powershell
gh issue view 140 --repo kdm1jkm/ttscore --json number,state,title,url
gh pr view 141 --repo kdm1jkm/ttscore --json number,state,mergedAt,mergeCommit,headRefOid,baseRefName,headRefName,url
gh variable list --repo kdm1jkm/ttscore
gh secret list --repo kdm1jkm/ttscore
vercel --version
pnpm exec supabase --version
git status --short
git diff --check
```

결과:

- OK: Issue #140은 `OPEN` 상태이며 제목은 운영 Realtime smoke 확인 task다.
- OK: 선행 Task #136 PR #141은 `MERGED` 상태이고 base는 `main`, head는 `publish/task136`이다.
- OK: `.env.example`과 [배포 문서](../../docs/deployment.md)는 배포 런타임 이름을 `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SECRET_KEY`로 요구한다.
- OK: GitHub repository variable `SUPABASE_MIGRATIONS_ENABLED`는 `true`로 조회됐다.
- BLOCKED: Supabase Dashboard 접근을 이 세션에서 자동화할 수 없어 Anonymous Sign-ins 활성 여부, private Realtime 유지, public channel 비활성, `authenticated room:%` Broadcast receive-only 정책은 직접 확인하지 못했다.
- BLOCKED: `vercel` CLI가 PATH에 없어 배포 플랫폼 production 환경 변수 대상, 최근 재배포 반영 여부를 CLI로 확인하지 못했다.
- BLOCKED: `pnpm exec supabase --version`은 현재 workspace에서 executable을 찾지 못해 Supabase CLI 기반 원격 상태 확인으로 진행하지 않았다.
- INCONCLUSIVE: `gh secret list`는 출력이 없었다. secret 값은 조회하지 않았고, repository/environment secret 존재 여부도 이 출력만으로 단정하지 않는다.
- OK: `git diff --check`는 경고 없이 통과했다.
- 참고: `git status --short`에는 에이전트 실행 산출물 `.omo/`와 이 Stage 보고서만 표시됐다. `.omo/`는 stage하지 않는다.

## 잔여 위험

- Supabase Dashboard와 배포 플랫폼 콘솔 접근 권한이 없으면 운영 Auth/Reatime/secret 적용 정합성은 자동 확인할 수 없다.
- Stage 2 smoke가 성공하면 실사용 경로의 결과로 일부 전제를 간접 확인할 수 있지만, Dashboard 설정 자체의 명시 확인을 대체하지는 않는다.

## 다음 단계 영향

- Stage 2는 운영 두 브라우저 smoke를 진행하되, 사전 조건의 직접 확인 불가 항목을 최종 보고서에 BLOCKED로 유지한다.
- smoke 실패 시 저장 성공과 Realtime delivery 실패를 분리하고, 운영 설정 직접 변경 없이 별도 승인 필요 범위로 보고한다.

## 승인 요청

- Stage 1 산출물과 검증 결과를 승인하면 Stage 2 운영 두 브라우저 Realtime smoke로 진행한다.
