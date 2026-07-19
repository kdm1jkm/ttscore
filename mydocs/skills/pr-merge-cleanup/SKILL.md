---
name: pr-merge-cleanup
description: |
  PR merge 확인 후 부산물을 정리하는 절차를 적용한다.
  GitHub가 자동 종료한 Issue 상태 확인, worktrunk를 통한
  local/task{N} 작업 worktree·브랜치 정리와 main 복귀를 수행한다.
  GitHub가 자동 삭제하는 publish/task{N} 원격 브랜치는 직접 정리하지 않는다.
  대상이 아닌 작업 폴더와 분리 worktree 디렉터리는 보존한다.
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
2. 정리 대상과 main 최신 상태 확인
   ```bash
   git fetch origin --prune
   wt list
   ```
   - `wt list`로 대상 `local/task{N}` worktree와 다른 작업 worktree를 확인한다.
   - `wt remove`가 기본 브랜치와의 squash 결과·patch-id 등을 검사하므로 별도의 `git merge-base` 또는 detached fallback을 수행하지 않는다.
   - 정리 대상 worktree에 미커밋 변경이 있거나 worktrunk 안전성 검사가 실패하면 `-f`·`-D`로 우회하지 않고 원인과 보존 대상을 보고한다.
3. 원격 publish 브랜치 처리
   - `publish/task{N}`는 GitHub 저장소 정책에 따라 PR merge 후 자동 삭제된다.
   - `git push origin --delete` 또는 원격 브랜치 존재 확인을 실행하지 않는다.
   - 자동 삭제되지 않은 경우에도 직접 삭제하지 않고 정책 불일치와 원격 브랜치를 결과로 보고한다.
4. worktrunk로 로컬 작업 worktree와 브랜치 정리
   ```bash
   wt remove local/task{N} --foreground
   ```
   - `wt remove`는 대상 worktree를 제거하고 worktrunk의 안전성 검사를 통과한 `local/task{N}` 브랜치를 함께 삭제한다. squash merge도 검사 대상에 포함된다.
   - 현재 작업 worktree를 제거하면 worktrunk가 기본 worktree로 복귀한다. 다른 작업자의 worktree와 대상이 아닌 브랜치는 건드리지 않는다.
   - `wt remove`가 실패하면 `-f`·`-D`, 직접 `git branch -D`, `git worktree remove`로 우회하지 않고 실패 원인과 보존된 worktree·브랜치를 보고한다.
5. 결과 보고: PR merge와 Issue 자동 종료 확인, `wt remove` 결과, 보존된 다른 worktree 목록을 작업지시자에게 짧게 회신

## 검증

- `gh pr view {번호}` `state == MERGED` 확인
- `gh pr view {번호}` `closingIssuesReferences`에 대상 Issue #{N} 포함 확인
- `gh issue view {N}` `state == CLOSED` 확인
- `wt list` 출력에 대상 `local/task{N}` worktree와 브랜치가 남아 있지 않음
- `wt list` 출력으로 대상이 아닌 작업 폴더와 분리 worktree가 보존됐음을 확인
- `wt remove` 완료 후 기본 worktree가 `main`으로 복귀했음을 확인
- `publish/task{N}`는 GitHub 정책에 따른 자동 삭제 대상으로 직접 삭제 명령을 실행하지 않음

## 절대 하지 말 것

- PR이 merged 상태가 아니거나 대상 Issue가 자동 종료되지 않았는데 cleanup 진행
- `MERGED`·`mergeCommit` 확인 전에 `wt remove` 실행
- `wt remove`의 안전성 검사 실패를 `-f`·`-D` 또는 직접 `git branch -D`로 우회
- 대상이 아닌 작업 폴더, 분리 worktree, 다른 task 브랜치(`local/task{다른번호}`) 또는 메인 worktree 삭제
- `git worktree remove`, `git worktree prune` 또는 파일 시스템 삭제 명령으로 worktree를 정리
- GitHub가 자동 삭제하는 `publish/task{N}`에 `git push origin --delete` 실행
- 다른 작업자의 stash 삭제

## 호출 방법

- Codex: `$pr-merge-cleanup` 또는 `/skills` 메뉴
- Claude Code: `/pr-merge-cleanup`
