# 단계 보고서 — Task #148 Stage 4

GitHub Issue: [#148](https://github.com/kdm1jkm/ttscore/issues/148)
구현계획서: [task_148_impl.md](../plans/task_148_impl.md)
Stage: 4

## 단계 목적

Stage 4는 Stage 1~3 조사 결과를 최종 보고서로 정리하고, origin/main 병합 후 새로 반영된 PR과 전체 오류 가능 범위를 다시 검증하는 단계다.

작업지시자의 추가 지시로 `Deploy Supabase migrations` 중심 조사를 넘어서 다음 범위까지 확대했다.

- GitHub Actions 전체 workflow의 main/push/merge non-success
- deployments/statuses 전체의 failure/error/inactive 구분
- `mydocs/` 보고서의 MISS/PENDING/검증 한계/잔여 위험
- PR/Issue 문서상 post-merge 운영 smoke 실패와 잠복 위험

## 산출물

| 파일 | 변경 요약 |
|---|---|
| `mydocs/report/task_148_report.md` | 실제 오류 4계열, 잠복 위험 5계열, 제외 사례 표로 재작성 |
| `mydocs/working/task_148_stage4.md` | Stage 4 검증과 확대 재조사 결과 기록 |

## 본문 변경 정도 / 본문 무손실 여부

- 본문 신규 작성만 수행했다.
- Stage 1~3 보고서는 보존했다.
- 최초 migration 중심 최종 보고서는 전체 범위 재조사 결과에 맞게 대체했다. 대체 사유는 누락 범위 보정이며, 최종 보고서에 명시했다.

## 최종 조사 결과 요약

### 실제 오류 4계열

| # | 사례 | 근거 | 현재 상태 |
|---:|---|---|---|
| 1 | PR #131 / Task #128 production `Deploy Supabase migrations` failure | run `29686810215`, deployment `5510576801` failure | Task #134 / PR #135로 복구 완료, run `29689284803` success |
| 2 | PR #147 / Task #28 production `Deploy Supabase migrations` failure | run `29935079818`, deployment `5558492594` failure | Task #149 / PR #152로 복구 완료, run `30016333287`, deployment `5574277698` success |
| 3 | 직접 main push `Verify` failure | run `28852969292`, SHA `4216ae9a40c24bdeb9fea73dc0a449b23593e24c` | 이후 main `Verify` success. PR merge 매핑 없음 |
| 4 | Task #140 운영 Realtime two-browser smoke MISS | `mydocs/report/task_140_report.md`의 상세 점수·세트 점수만 no-refresh 갱신 실패 | 미완료/부분. 설정·secret·Supabase 정책 확인과 재-smoke 후속 후보 |

### 잠복 위험 5계열

| # | 사례 | 판정 |
|---:|---|---|
| 1 | Task #120 `/create` 실제 Supabase pending/error/success 및 유효 room 진입 미확인 | 잠복 위험 |
| 2 | Task #28 외부 LLM paste E2E, Event/Competition Realtime/revision recovery 미자동화 | 잠복 위험 |
| 3 | Task #137 production CSP/hydration·Realtime 검증 한계 | 일부 수정 완료 + 잠복 위험 |
| 4 | Task #145 pnpm workspace script 실패 우회, hosted Realtime latency/Broadcast 미계측 | 잠복 위험 |
| 5 | Task #150 semantic merge conflict 절차 위험 | 절차 개선 완료, 실제 production failure 아님 |

### 제외

- PR 내부 Verify failure 7건은 각 PR branch 내부 failure이며 후속 PR/main run success로 수렴했다.
- 최근 200개 cancelled/skipped workflow run은 발견되지 않았다.
- Copilot workflow의 main/push/merge non-success는 발견되지 않았다.
- deployment `inactive`는 success 뒤 superseded 상태로 failure/error와 분리했다.
- 성공한 production/main deployment 9건은 제외했다.

## 검증 결과

실행·확인한 명령과 근거:

```bash
git diff --check
git status --short
git fetch origin
git merge origin/main
gh workflow list --all
gh run list --branch main --limit 200
gh run list --status failure --limit 200
gh run list --status cancelled --limit 200
gh run list --status skipped --limit 200
gh run view 28852969292 --json databaseId,name,displayTitle,headSha,conclusion,jobs,url
gh run view 28852969292 --log-failed
gh run view 29935079818 --json databaseId,name,displayTitle,headSha,conclusion,jobs,url
gh run view 29686810215 --json databaseId,name,displayTitle,headSha,conclusion,jobs,url
gh api repos/kdm1jkm/ttscore/deployments?per_page=20
gh api repos/kdm1jkm/ttscore/deployments/5574277698/statuses
gh api repos/kdm1jkm/ttscore/deployments/5558492594/statuses
gh api repos/kdm1jkm/ttscore/deployments/5510576801/statuses
node --env-file-if-exists=.env --test tests/integration/supabase/supabase-migrations.test.ts tests/integration/supabase/supabase-schema.test.ts tests/integration/supabase/supabase-deploy-workflow.test.ts tests/deployment/deployment-docs.test.ts
git add mydocs/report/task_148_report.md mydocs/working/task_148_stage4.md
git commit -m "Task #148: origin/main 병합 후 조사 재검토"
```

결과:

- OK — `git diff --check` 통과.
- OK — `origin/main`을 merge commit `90889417`로 병합했다. rebase와 squash는 사용하지 않았다.
- OK — 병합 후 PR #152 / Task #149 merge `b6ac1f545f27380f36fd159b3baeb4bd613de8fb`, run `30016333287`, deployment `5574277698` success 확인.
- OK — 전체 workflow는 `Deploy Supabase migrations`, `Verify`, `Copilot` 3개로 확인.
- OK — main branch/push non-success는 3건으로 확인: migration failure 2건, Verify failure `28852969292` 1건.
- OK — deployment failure/error는 production failure 2건만 확인. `error`는 발견되지 않았다.
- OK — 최근 200개 cancelled/skipped workflow run은 발견되지 않았다.
- OK — 문서상 운영 smoke 실제 MISS로 Task #140 Realtime 계열을 추가 분류했다.
- OK — 문서상 MISS/PENDING/잔여 위험을 잠복 위험 표로 분리했다.
- OK — target Node test 41개 통과, fail 0.
- OK — 재검토 커밋 `0175069d` 이후 보고서 표현 정리 커밋 `26941c70`을 작성했다.

## 잔여 위험

- 이번 task는 조사 task다. PR #131/#147 migration failure와 Task #140 운영 Realtime MISS를 직접 수정하지 않는다.
- GitHub API에서 접근 가능한 Actions/deployment 이력과 저장소 문서 기준이다. 삭제된 run, 외부 배포 플랫폼 내부 로그, Supabase Dashboard/배포 콘솔 비공개 설정은 직접 확인하지 못했다.
- Task #140 Realtime MISS가 현재 운영에서 재현되는지는 이번 Stage 4에서 새 smoke로 확인하지 않았다.

## 다음 단계 영향

- Stage 4가 마지막 단계다.
- 작업지시자 지시에 따라 후속 수정·재검증 task를 Issue #153~#157로 등록했다.
  - [#153](https://github.com/kdm1jkm/ttscore/issues/153): 운영 Realtime smoke MISS 재현 및 설정 정합화
  - [#154](https://github.com/kdm1jkm/ttscore/issues/154): 배포 환경 `/create` Supabase 생성 상태 smoke
  - [#155](https://github.com/kdm1jkm/ttscore/issues/155): Event·Competition LLM paste E2E와 Realtime 회귀 검증
  - [#156](https://github.com/kdm1jkm/ttscore/issues/156): production CSP·hydration 및 no-refresh Realtime 재확인
  - [#157](https://github.com/kdm1jkm/ttscore/issues/157): pnpm workspace script 호환성과 hosted Realtime 계측
- PR 게시 절차로 진행할 수 있다.

## 승인 요청

- Stage 4 산출물, 전체 범위 최종 조사 보고서, 후속 Issue 등록 결과를 기준으로 PR을 게시한다.
