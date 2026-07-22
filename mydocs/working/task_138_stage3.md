# Task #138 Stage 3 — 통합 정책 검증과 최종 보고 준비

GitHub Issue: [#138](https://github.com/kdm1jkm/ttscore/issues/138)
구현계획서: [`task_138_impl.md`](../plans/task_138_impl.md)
Stage: 3

## 단계 목적

Stage 1~2에서 변경한 Hyper-Waterfall 정책이 활성 진입점, Skill, 매뉴얼, PR 템플릿 사이에서 일관되는지 최종 검증한다. PR 직전 상태에서 남길 최종 보고서의 검증 근거도 함께 고정한다.

## 산출물

| 파일 | 변경 요약 |
|---|---|
| `mydocs/manual/task_workflow_guide.md` | 저장소 로컬 정책 검증 명령을 현재 환경에서 동작하는 `git grep` 기준으로 보정 |
| `mydocs/working/task_138_stage3.md` | 활성 정책 검색과 최종 검증 결과 기록 |
| `mydocs/report/task_138_report.md` | Task #138 최종 결과 보고서 작성 |

## 본문 변경 정도 / 본문 무손실 여부

Stage 3의 매뉴얼 본문 변경은 검증 명령 예시만 `rg`에서 `git grep`으로 바꾼 보정이다. 정책 의미는 Stage 2에서 확정한 예외적 `origin/main` merge와 merge commit 기준을 유지했다.

## 검증 결과

실행 명령:

```bash
git grep -n -i -e "git rebase origin/main" -e "git pull --rebase" -e "gh pr merge .*--squash" -e "gh pr merge .*--rebase" -e "git merge origin/main" -e "gh pr merge .*--merge" -- AGENTS.md mydocs/skills mydocs/manual .github/pull_request_template.md
git grep -n -i -e "--squash" -e "--rebase" -e "squash merge" -e "squash commit" -e "squash body" -- AGENTS.md mydocs/skills mydocs/manual .github/pull_request_template.md
git diff --check
git status --short --branch
```

결과:

- OK — 활성 `gh pr merge` 실행 경로는 `--merge --match-head-commit`으로 확인됐다.
- OK — `git merge origin/main` 실행 예시는 작업지시자 요청, 실제 충돌, 진행 불가능 상황의 예외 경로에만 남아 있다.
- OK — `git rebase origin/main`, `git pull --rebase`, `--squash`, `--rebase`는 금지·대조·검색 문맥으로만 남아 있다.
- OK — `git diff --check` 출력 없음.
- OK — QA 중 생긴 untracked `.omo/` run-continuation artifact를 제거했다.
- 참고 — Markdown LSP 서버가 없어 `.md` diagnostics는 실행할 수 없었다.

## 잔여 위험

- 실제 GitHub PR merge 가능 상태와 `mergeCommit` 생성 확인은 PR 게시·merge 승인 이후 외부 상태이므로 이번 PR 직전 검증에는 포함하지 않는다.

## 다음 단계 영향

- 최종 보고서 커밋 후 작업지시자가 PR 게시를 승인하면 `task-final-report`의 게시 절차에 따라 push와 PR 생성을 진행한다.

## 승인 요청

- 작업지시자가 PR 직전까지 진행을 승인했으므로 최종 보고서 커밋까지 완료하고 PR 생성 직전에 멈춘다.
