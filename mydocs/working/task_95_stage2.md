# 단계 보고서

GitHub Issue: [#95](https://github.com/kdm1jkm/ttscore/issues/95)
구현계획서: [`task_95_impl.md`](../plans/task_95_impl.md)
Stage: 2

## 단계 목적

Stage 1에서 확정한 `pr-merge-cleanup`의 worktree detached fallback을 브랜치 운용 매뉴얼에 반영해 Skill과 운영 기준의 정합성을 확보한다. 최신 main의 squash merge·조건부 로컬 브랜치 삭제 정책도 함께 보존한다.

## 산출물

| 파일 | 변경 요약 |
|---|---|
| `mydocs/manual/git_workflow_guide.md` | detached 정리 fallback 용어, merge 후 worktree 정리 규칙, main worktree 충돌 및 merge 후 로컬 브랜치 FAQ를 추가·보완 |

## 본문 변경 정도 / 본문 무손실 여부

기존 `local/taskN`·`publish/taskN` 브랜치 정책, PR merge 방식, worktree 보존 원칙은 유지했다. 반복 운용 기준을 설명하는 용어·워크플로 bullet·FAQ만 보완했으며, 제품 문서나 브랜치 정책 자체는 재작성하지 않았다.

## 검증 결과

실행 명령:

```bash
rg -n "worktree|detached|git switch --detach HEAD|git branch -D|git worktree (remove|prune)|merge-base|mergeCommit|origin/main" mydocs/skills/pr-merge-cleanup/SKILL.md mydocs/manual/git_workflow_guide.md
git diff --check
```

결과:

- OK: 두 문서에서 squash `mergeCommit`의 `origin/main` 반영, detached 전환, 승인 head SHA 확인, 조건부 `git branch -D`, worktree 보존 규칙이 서로 일치함을 확인했다.
- OK: `git diff --check`가 경고 없이 통과했다.
- 보류: 실제 Git 명령의 worktree 동작 재현은 Stage 3에서 수행한다.

## 잔여 위험

- 문서상 명령 순서는 정합하지만, 실제 `main` worktree 점유 상태와 detached 브랜치 삭제 결과는 Stage 3에서 확인해야 한다.

## 다음 단계 영향

- Stage 3은 두 문서를 기준으로 임시 Git 저장소에서 `main` 점유, squash merge 반영, detached 전환, 조건부 안전 삭제, worktree 보존을 재현한다.

## 승인 요청

- Stage 2 산출물과 문서 간 정합성 검증 결과를 승인하면 Stage 3으로 진행한다.
