# Task #45 Stage 1 완료 보고서 — merge 후 정리 정책 수정

GitHub Issue: [#45](https://github.com/kdm1jkm/ttscore/issues/45)
구현계획서: [`task_45_impl.md`](../plans/task_45_impl.md)
Stage: 1

## 단계 목적

rebase merge 뒤에도 로컬 작업 브랜치를 일관되게 정리할 수 있도록 `pr-merge-cleanup` 스킬의 삭제 지침을 `git branch -D` 기준으로 바꾸고, 기존 작업 폴더와 분리 worktree 디렉터리 보존 원칙을 실행 절차·검증·금지 사항에 반영한다.

## 산출물

| 파일 | 변경 요약 |
|---|---|
| `mydocs/skills/pr-merge-cleanup/SKILL.md` | 로컬 브랜치 삭제를 `git branch -D local/task{N}` 표준으로 전환하고, rebase merge 사유·작업 폴더/worktree 보존·활성 worktree 예외 처리·검증 기준을 추가했다. |
| `mydocs/working/task_45_stage1.md` | Stage 1 변경 범위, 검증 결과, 남은 제한과 다음 Stage 입력을 기록했다. |

## 본문 변경 정도 / 본문 무손실 여부

기존 스킬의 PR 확인, 이슈 close, main 최신화, 원격 `publish/task{N}` 브랜치 정리, 오늘할일 확인 및 결과 보고 절차는 유지했다. 분리 worktree 제거 단계와 `git branch -d` 실행 지침만 승인된 정책에 맞게 교체했으며, 변경량은 16행 추가·13행 삭제다.

## 검증 결과

실행 명령:

```powershell
rg -n -- 'git branch -d|git branch -D|worktree remove|worktree prune|작업 폴더|worktree' mydocs/skills/pr-merge-cleanup/SKILL.md
rg -n -- '^\s*git branch -d |^\s*git worktree remove|^\s*git worktree prune' mydocs/skills/pr-merge-cleanup/SKILL.md
git diff --check
git diff --numstat -- mydocs/skills/pr-merge-cleanup/SKILL.md
```

결과:

- OK — 실행 명령은 `git branch -D local/task{N}`만 남았고, `git branch -d`는 rebase merge에서 일반 삭제가 거부될 수 있음을 설명하는 문장에만 남았다.
- OK — `git worktree remove`와 `git worktree prune`은 금지 명령으로만 언급되며, 실행 코드 블록에는 남지 않았다.
- OK — 기존 작업 폴더와 분리 worktree 디렉터리 보존 기준, 활성 worktree가 브랜치를 점유할 때의 보존·보고 기준이 확인됐다.
- OK — `git diff --check`가 경고 없이 통과했다.
- OK — 스킬 변경량은 16행 추가·13행 삭제이며, 실제 브랜치·worktree·작업 폴더 삭제 명령은 실행하지 않았다.

## 잔여 위험

- 보존된 worktree에서 대상 `local/task{N}` 브랜치가 체크아웃된 경우 Git은 `-D`도 거부할 수 있다. 이 경우 폴더를 삭제하거나 checkout 상태를 강제로 바꾸지 않고, 브랜치와 worktree를 결과로 보고하도록 지침에 명시했다.

## 다음 단계 영향

- Stage 2에서는 `task-final-report`, Git 워크플로우 매뉴얼 및 변경 스킬을 함께 검토해 정리 정책이 중복되거나 모순되지 않는지 확인한다.
- 명백한 불일치가 없으면 인접 문서는 수정하지 않고 검토 결과만 기록한다.

## 승인 요청

- Stage 1 산출물과 검증 결과를 승인하면 Stage 2의 인접 절차 책임 경계 검토를 진행한다.
