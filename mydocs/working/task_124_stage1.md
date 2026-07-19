# 단계 보고서

GitHub Issue: [#124](https://github.com/kdm1jkm/ttscore/issues/124)
구현계획서: [`task_124_impl.md`](../plans/task_124_impl.md)
Stage: 1

## 단계 목적

`pr-merge-cleanup` Skill의 merge 후 정리 경로를 GitHub의 `publish/task{N}` 자동 삭제 정책과 worktrunk의 local task worktree·브랜치 정리 방식에 맞게 표준화했다. Stage 2에서 전역 운영 규칙과 브랜치 매뉴얼을 같은 기준으로 정합화할 수 있도록 명령·안전성·보존 대상의 기준을 먼저 확정했다.

## 산출물

| 파일 | 변경 요약 |
|---|---|
| `mydocs/skills/pr-merge-cleanup/SKILL.md` | publish 원격 브랜치 직접 삭제를 제거하고 `wt list` 확인 및 `wt remove local/task{N} --foreground` 기반의 local task cleanup, worktrunk 안전성 검사, 실패 시 강제 삭제 금지, 검증 기준을 반영했다. |
| `mydocs/working/task_124_stage1.md` | Stage 1 구현·검증 결과를 기록했다. |

## 본문 변경 정도 / 본문 무손실 여부

기존 Issue·PR 자동 종료 확인과 cleanup 선행 조건은 유지했다. 기존의 원격 publish 삭제, `git branch -D`, detached fallback, 전체 worktree 보존 전제처럼 새 정책과 충돌하는 절차만 worktrunk 기반 절차로 전환했다. 제품 코드와 제품 문서는 변경하지 않았다.

## 검증 결과

실행 명령:

```powershell
rg -n -i "publish/task|wt remove|git branch -D|git worktree remove|git worktree prune|detached fallback" mydocs/skills/pr-merge-cleanup/SKILL.md
wt remove --help
git diff --check
```

결과:

- OK — `rg`가 `publish/task` 자동 삭제, `wt remove local/task{N} --foreground`, squash·patch-id 안전성, 실패 시 `-f`·`-D` 및 직접 Git 삭제 금지를 확인했다. 직접 삭제 명령은 실행 절차가 아니라 금지 규칙으로만 남아 있다.
- OK — `wt remove --help`가 branch 인자와 `--foreground`를 제공하고, squash merge·patch-id 일치 검사를 기본 안전성 검사로 설명한다. `-D`는 unmerged branch 강제 삭제 옵션으로 확인했다.
- OK — `git diff --check`가 경고 없이 통과했다.
- 제한 — 실제 `wt remove`와 원격 브랜치 삭제는 worktree·원격 상태 변경을 일으키므로 실행하지 않았다.

## 잔여 위험

- worktrunk 버전이나 저장소별 설정에 따라 안전성 판정과 기본 worktree 복귀 동작이 달라질 수 있다. 실제 cleanup에서는 `wt remove` 실패 시 강제 옵션으로 우회하지 않는다.
- 현재 환경의 다른 worktree 권한 상태는 Stage 3 통합 검증에서 별도 제한 사항으로 기록한다.

## 다음 단계 영향

- Stage 2는 이 Skill의 `publish/task` 자동 삭제, local `wt remove`, 대상 외 worktree 보존 규칙을 기준으로 `AGENTS.md`와 `git_workflow_guide.md`를 대조·정합화한다.

## 승인 요청

- Stage 1 산출물과 검증 결과를 승인하고 Stage 2로 진행한다.
