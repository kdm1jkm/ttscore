# 단계 보고서 — Task #117 Stage 2 Git·task·PR 매뉴얼의 merge 흐름 동기화

GitHub Issue: [#117](https://github.com/kdm1jkm/ttscore/issues/117)
구현계획서: [`task_117_impl.md`](../plans/task_117_impl.md)
Stage: 2

## 단계 목적

Stage 1에서 변경한 Skill의 기준을 세 운영 매뉴얼에 반영한다. 새 작업은 fetch 직후 `origin/main`에서 만들고, 최초 PR 게시 직전 및 실제 PR merge 충돌 시에는 `origin/main`을 merge한 뒤 검증·일반 push·새 head 승인 재확인을 수행하도록 매뉴얼의 본문·다이어그램·명령 예시·FAQ를 동기화했다.

## 산출물

| 파일 | 변경 요약 |
|---|---|
| `mydocs/manual/task_workflow_guide.md` | task 시작 기준, 최초 PR 직전 merge, 실제 충돌 시 merge·일반 push·재승인 절차를 갱신하고 Skill 호출 안내를 정합화 |
| `mydocs/manual/git_workflow_guide.md` | workflow 다이어그램, 브랜치 원칙, 메인테이너 명령, 최신화 FAQ와 PR 충돌 FAQ를 merge 흐름으로 변경 |
| `mydocs/manual/pr_command_guide.md` | 최초 PR 생성과 실제 충돌 head 갱신 명령을 `git merge origin/main` 및 일반 push로 변경 |
| `mydocs/working/task_117_stage2.md` | Stage 2 구현·검증 결과 기록 |

## 본문 변경 정도 / 본문 무손실 여부

세 매뉴얼의 기존 branch naming, publish/task 분리, 승인된 head SHA, squash merge, `--match-head-commit`, Issue 자동 종료, PR 본문 링크, `pr-merge-cleanup` 인계와 worktree 보존 규칙은 유지했다. rebase 기반 실행 명령과 `--force-with-lease` 갱신만 merge commit·일반 push 기준으로 바꿨다. `--rebase` merge 방식 금지 문구와 외부 fork workflow는 보존했으며, 활성 rebase 실행 지침이 없는 `pr_process_guide`는 수정하지 않았다.

## 검증 결과

실행 명령:

```powershell
rg -n -C 2 -i "git rebase|rebase --continue|git merge origin/main|git merge --continue|publish/task|force-with-lease|--squash|match-head-commit|pr-merge-cleanup" mydocs/manual/task_workflow_guide.md mydocs/manual/git_workflow_guide.md mydocs/manual/pr_command_guide.md
rg -n -i "fetch.*origin|origin/main.*local/task|local/task.*origin/main|merge origin/main|push origin local/task|승인.*head|충돌" mydocs/manual/task_workflow_guide.md mydocs/manual/git_workflow_guide.md mydocs/manual/pr_command_guide.md
git diff --check
```

결과:

- OK — 세 매뉴얼에 `fetch origin` 직후 `origin/main` 기준 `local/task` 생성, 최초 PR 직전 `git merge origin/main`, 실제 충돌 시 merge·`git merge --continue`·일반 push·새 head 재승인 순서가 확인됐다.
- OK — `git rebase`, `git rebase --continue`, `force-with-lease` 실행 참조가 변경 대상 세 매뉴얼에서 검색되지 않았다.
- OK — squash merge, `--match-head-commit`, `pr-merge-cleanup`, 승인 head와 충돌 관련 기준이 유지됐다.
- OK — `--rebase` merge 방식 금지 문구는 의도된 보호 규칙으로 남아 있다.
- OK — `git diff --check`가 경고 없이 통과했다.

## 잔여 위험

- 활성 Skill·매뉴얼 외의 과거 `mydocs/working/`·`mydocs/plans/` 기록에는 rebase 용어가 남아 있지만, 이번 task 범위상 역사적 추적성을 위해 보존한다.
- Stage 3에서 활성 규칙 전체를 다시 검색해 다른 Skill·매뉴얼에 실행 지침이 남아 있지 않은지 확인해야 한다.

## 다음 단계 영향

- Stage 3은 활성 `mydocs/skills`와 `mydocs/manual` 전체를 대상으로 rebase 실행 명령과 force 갱신 참조를 교차 검증한다.
- `pr_process_guide`와 `pr-merge-cleanup`은 Stage 3에서 범위 밖 유지와 기존 cleanup 안전 조건을 확인한다.

## 승인 요청

- Stage 2 산출물과 검증 결과를 승인하면 Stage 3 활성 규칙 통합 검증으로 진행한다.
