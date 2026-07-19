# 단계 보고서

GitHub Issue: [#124](https://github.com/kdm1jkm/ttscore/issues/124)
구현계획서: [`task_124_impl.md`](../plans/task_124_impl.md)
Stage: 2

## 단계 목적

Stage 1의 `pr-merge-cleanup` Skill 기준을 저장소 전역 에이전트 규칙과 브랜치 운용 매뉴얼에 반영했다. merge 후에는 `publish/task{N}`를 직접 삭제하지 않고 `local/task{N}`은 worktrunk로 정리한다는 정책, 대상 외 worktree 보존과 안전성 검사 실패 시 우회 금지 기준을 세 문서에서 일치시켰다.

## 산출물

| 파일 | 변경 요약 |
|---|---|
| `AGENTS.md` | merge 후 cleanup을 `wt remove local/task{번호} --foreground`로 표준화하고 GitHub 자동 삭제 publish 브랜치를 직접 삭제하지 않는 전역 규칙을 반영했다. |
| `mydocs/manual/git_workflow_guide.md` | 브랜치 용어·표, merge 후 정리, main worktree 충돌 FAQ를 worktrunk 기준으로 정합화했다. 최초 publish push와 실제 충돌 해결 등 cleanup 범위 밖 절차는 유지했다. |
| `mydocs/working/task_124_stage2.md` | Stage 2 구현·검증 결과를 기록했다. |

## 본문 변경 정도 / 본문 무손실 여부

기존 브랜치 생성, 최초 publish push, PR 생성·충돌 해결, squash merge와 Issue 자동 종료 규칙은 유지했다. merge 후 직접 원격 publish 삭제, detached fallback, 조건부 `git branch -D`, 전체 worktree 보존 전제만 Stage 1 Skill 기준으로 교체했다. FAQ의 잘못된 원격 브랜치 사전 정리 문구는 PR이 없거나 잘못된 이름으로 게시된 예외 상황이므로 merge 후 `publish/task` cleanup과 구분해 유지했다.

## 검증 결과

실행 명령:

```powershell
rg -n -i "publish/task|local/task|wt remove|worktrunk|git push origin --delete publish|git branch -D local/task|detached fallback|git worktree remove|git worktree prune" AGENTS.md mydocs/skills/pr-merge-cleanup/SKILL.md mydocs/manual/git_workflow_guide.md
git diff --check
```

결과:

- OK — 세 문서에서 merge 후 local cleanup은 `wt remove local/task{N} --foreground`로 설명하고, `publish/task{N}`은 GitHub 자동 삭제 대상으로 설명한다.
- OK — Stage 1 Skill, `AGENTS.md`, `git_workflow_guide.md`에 대상 외 worktree·브랜치 보존 및 안전성 검사 실패 시 강제 삭제 금지 기준이 일치한다.
- OK — `git push origin --delete publish`, `git branch -D local/task`, detached fallback, `git worktree remove/prune`은 merge 후 실행 절차로 남아 있지 않다. 금지 규칙과 예외 상황 설명의 텍스트 언급만 존재한다.
- OK — `git diff --check`가 경고 없이 통과했다.

## 잔여 위험

- GitHub 저장소 정책이 실제 원격 상태와 다르면 cleanup에서 직접 삭제하지 않고 정책 불일치를 보고해야 한다.
- 현재 미커밋 변경은 Stage 1에서 Skill이 커밋됐고, Stage 2에서 전역 규칙·매뉴얼과 이 보고서를 커밋 대상으로 분리했다. Stage 3에서 최종 diff와 상태를 다시 확인한다.

## 다음 단계 영향

- Stage 3은 세 대상 문서와 Stage 1·2 보고서·커밋을 기준으로 통합 정적 검증을 수행한다.
- 실제 worktree나 원격 브랜치 삭제는 실행하지 않고, 현재 환경의 `wt list` 권한 오류 가능성과 검증 제한을 최종 보고서에 반영한다.

## 승인 요청

- Stage 2 산출물과 검증 결과를 승인하고 Stage 3 통합 검증으로 진행한다.
