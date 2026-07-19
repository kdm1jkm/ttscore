---
name: pr-merge-cleanup
description: |
  PR merge 확인 후 부산물을 정리하는 절차를 적용한다.
  GitHub가 자동 종료한 Issue 상태 확인, publish/task{N} 원격 브랜치 삭제,
  로컬 local/task{N} 브랜치 정리와 main 복귀를 수행한다.
  기존 작업 폴더와 분리 worktree 디렉터리는 보존한다.
  PR이 실제로 squash merge된 직후에만 호출.
---

# PR merge 후 부산물 정리

## 트리거

- 작업지시자가 "merge 후 정리", "타스크 정리"를 명시 지시한 경우
- 본 SKILL을 직접 호출한 경우

## 사전 조건

- 대상 PR이 GitHub에서 실제 merged 상태이고 `mergeCommit`이 존재한다 (`gh pr view {번호} --json state,mergeCommit`)
- PR 본문에 대상 Issue가 closing keyword로 연결되어 있고, merge 후 GitHub 자동 종료 결과를 확인할 수 있다

## 절차

1. PR과 자동 종료된 Issue 상태 확인
   ```bash
   gh pr view {번호} --json state,mergedAt,mergeCommit,headRefName,closingIssuesReferences
   gh issue view {N} --json state
   ```
   - PR `state == MERGED`가 아니거나 `mergeCommit`이 없으면 즉시 중단하고 작업지시자에게 보고한다.
   - `closingIssuesReferences`에 대상 Issue #{N}이 없으면 PR-issue 연결 누락으로 간주하고 즉시 중단한다.
   - 대상 Issue `state == CLOSED`가 아니면 GitHub 자동 종료가 완료되지 않은 것이므로 수동으로 상태를 변경하지 않고 즉시 중단·보고한다.
2. main 최신화 또는 worktree fallback 준비
   ```bash
   git fetch origin --prune
   git checkout main
   git pull --ff-only
   ```
   - `git checkout main`이 성공하면 기존처럼 `git pull --ff-only`로 최신화하고 정상 경로를 계속한다.
   - 현재 worktree에서 `main`이 다른 worktree에 이미 체크아웃되어 전환할 수 없으면, 다른 worktree를 제거하거나 강제로 checkout하지 않는다.
   - fallback에서는 `git fetch origin --prune` 결과와 1단계에서 확인한 `mergeCommit`을 기준으로 해당 squash merge가 최신 `origin/main`에 포함되는지 먼저 확인한다.
     ```bash
     git merge-base --is-ancestor {mergeCommit} origin/main
     ```
   - 위 병합 확인이 성공한 경우에만 현재 worktree에서 현재 커밋을 detached 상태로 전환한다.
     ```bash
     git switch --detach HEAD
     git branch --show-current
     ```
     `git branch --show-current`는 빈 출력이어야 한다. 이후 5단계에서 detached fallback 경로의 로컬 브랜치 삭제를 수행한다.
   - 병합 확인이나 detached 전환이 실패하면 삭제를 진행하지 않고 실패 원인과 보존 대상을 보고한다.
3. 원격 publish 브랜치 삭제 (이미 PR merge 시 `--delete-branch`로 삭제된 경우 skip)
   ```bash
   git push origin --delete publish/task{N} 2>&1 || echo "이미 삭제됨"
   ```
4. 기존 작업 폴더와 분리 worktree 디렉터리 보존
   - 기존 작업 폴더와 분리 worktree 디렉터리는 삭제하지 않는다.
   - `git worktree remove`, `git worktree prune` 또는 파일 시스템 삭제 명령을 실행하지 않는다.
   - `git worktree list`에 기존 분리 worktree가 남아 있어도 정상이다.
5. 로컬 작업 브랜치 삭제
   ```bash
   git branch --show-current
   git rev-parse local/task{N}
   # gh pr view에서 확인한 headRefOid와 local/task{N}의 SHA가 같은지 확인
   git branch -D local/task{N}
   ```
   - squash commit은 source branch 커밋의 조상이 아닐 수 있으므로 `git branch -d`가 정상적으로 거부할 수 있다.
   - PR이 `MERGED`이고 `mergeCommit`이 존재하며, 최신 `main`으로 복귀했거나 fallback에서 최신 `origin/main`에 merge commit이 포함되어 있고, `local/task{N}`의 tip SHA가 merge 직전 승인된 `headRefOid`와 같을 때만 이 제한된 `-D` 삭제를 허용한다.
   - fallback 경로에서는 현재 worktree가 detached 상태이고 대상 브랜치를 더 이상 체크아웃하지 않는지 확인한다. 다음 조건을 모두 확인한 뒤 삭제한다.
     ```bash
     git branch --show-current
     git rev-parse local/task{N}
     git merge-base --is-ancestor {mergeCommit} origin/main
     git branch -D local/task{N}
     ```
     `git branch --show-current`는 빈 출력이어야 하고, `git rev-parse local/task{N}`은 merge 직전 승인된 `headRefOid`와 같아야 한다.
   - SHA가 다르거나, PR merge commit이 최신 `origin/main`에 포함되지 않았거나, 다른 worktree가 대상 branch를 체크아웃한 경우에는 삭제하지 않고 브랜치와 이유를 보고한다.
   - 보존된 worktree가 대상 브랜치를 체크아웃해 Git이 삭제를 거부하면, worktree를 제거하거나 강제로 checkout하지 않는다. 브랜치가 보존된 이유와 해당 worktree를 결과로 보고한다.
6. 오늘할일 최종 정리: `mydocs/orders/{yyyymmdd}.md`의 #{N} 행이 `완료` + 시각 기록되어 있는지 재확인
7. 결과 보고: PR merge와 Issue 자동 종료 확인, 정리된 항목 목록을 작업지시자에게 짧게 회신

## 검증

- `gh pr view {번호}` `state == MERGED` 확인
- `gh pr view {번호}` `closingIssuesReferences`에 대상 Issue #{N} 포함 확인
- `gh issue view {N}` `state == CLOSED` 확인
- `git branch -vv | grep local/task{N}` 출력 없음 (조건부 `-D` 삭제 성공 시)
- 대상 브랜치가 보존 worktree에 체크아웃되어 삭제되지 않은 경우, 해당 브랜치와 worktree를 결과에 기록
- `git ls-remote origin publish/task{N}` 빈 출력 (원격 삭제 확인)
- `git worktree list` 출력으로 기존 작업 폴더와 분리 worktree가 보존됐음을 확인
- 정상 경로에서는 `git branch --show-current`가 `main`
- detached fallback 경로에서는 `git branch --show-current`가 빈 출력이고 `git status --short --branch`가 detached 상태를 표시
- fallback 경로에서 `git merge-base --is-ancestor {mergeCommit} origin/main` 성공

## 절대 하지 말 것

- PR이 merged 상태가 아니거나 대상 Issue가 자동 종료되지 않았는데 cleanup 진행
- `MERGED`·`mergeCommit`·승인 head SHA·`main` 복귀를 확인하지 않고 `git branch -D` 실행
- 기존 작업 폴더, 분리 worktree, 작업지시자 다른 task 브랜치(`local/task{다른번호}`) 또는 메인 worktree 삭제
- `git worktree remove`, `git worktree prune` 또는 파일 시스템 삭제 명령으로 기존 작업 폴더를 정리
- `main`이 다른 worktree에 체크아웃된 상태에서 해당 worktree를 제거하거나 강제로 checkout
- 다른 작업자의 stash 삭제

## 호출 방법

- Codex: `$pr-merge-cleanup` 또는 `/skills` 메뉴
- Claude Code: `/pr-merge-cleanup`
