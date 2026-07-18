# Task #101 Stage 2 — 최종 보고·cleanup의 squash 절차 적용

GitHub Issue: [#101](https://github.com/kdm1jkm/ttscore/issues/101)
구현계획서: [`task_101_impl.md`](../plans/task_101_impl.md)
Stage: 2

## 단계 목적

최종 보고·PR 게시·merge를 담당하는 `task-final-report`와 PR merge 후 부산물을 정리하는 `pr-merge-cleanup`을 Stage 1의 squash 계약에 맞게 갱신한다. 승인된 head SHA, squash subject/body, `MERGED`·`mergeCommit` 확인과 squash 이력에서의 local branch cleanup 조건을 실행 절차에 반영했다.

## 산출물

| 파일 | 변경 요약 |
|---|---|
| `mydocs/skills/task-final-report/SKILL.md` | squash merge 명령, `--match-head-commit`, subject/body 규칙, squash 결과 commit 검증으로 갱신 |
| `mydocs/skills/pr-merge-cleanup/SKILL.md` | squash source branch의 조상 검사 차이와 조건부 `git branch -D` cleanup 경계 추가 |

## 본문 변경 정도 / 본문 무손실 여부

제품 소스와 기존 작업 기록은 수정하지 않았다. 기존 최종 보고·PR 검증·worktree 보존·이슈 close 순서는 유지하고, merge commit 강제 및 squash 금지 문구만 squash 정책에 맞게 교체했다. local branch 삭제는 PR `MERGED`, `mergeCommit`, 승인 head SHA, `main` 복귀를 확인한 경우로 제한했다.

## 검증 결과

실행 명령:

```bash
rg -n -i "squash|merge commit|gh pr merge|branch -d|branch -D|MERGED|mergeCommit|headRefOid" mydocs/skills/task-final-report/SKILL.md mydocs/skills/pr-merge-cleanup/SKILL.md
git diff --check
```

결과:

- OK — `task-final-report`가 `--squash`, `--match-head-commit`, task/release subject, squash body, `mergeCommit` 확인을 안내한다.
- OK — `pr-merge-cleanup`이 squash 후 `git branch -d` 조상 검사 차이와 조건부 `git branch -D` 사용 경계를 안내한다.
- OK — `MERGED`·`mergeCommit`·승인 head SHA·`main` 복귀 확인 전 강제 삭제 금지 문구가 존재한다.
- OK — `git diff --check`가 경고 없이 통과했다.
- SKIP — 실제 merged PR이나 타 worktree를 변경하지 않는 문서 task이므로 branch cleanup 실행 검증은 수행하지 않았다.

## 잔여 위험

- 실제 squash merge 후에는 local branch tip이 merge 직전 승인 head와 같은지 확인하지 않으면 조건부 `-D` 삭제를 실행해서는 안 된다.
- 다른 worktree가 대상 branch를 체크아웃한 경우 Git이 삭제를 거부할 수 있으며, 해당 worktree를 제거하거나 강제 checkout하지 않고 상태를 보고해야 한다.

## 다음 단계 영향

- Stage 3은 PR 처리 entrypoint와 PR 템플릿을 점검해 subject/body 안내와 전체 운영 문서가 서로 같은 규칙을 가리키는지 확인한다.
- Stage 3 최종 검색에서는 `--merge`·`--rebase` 사용 금지와 `--squash` 표준이 문서별로 모순 없이 남아 있는지 분류한다.

## 승인 요청

- Stage 2 산출물과 검증 결과를 승인하면 Stage 3의 PR entrypoint·템플릿 점검과 전체 문서 일관성 검증으로 진행한다.
