# 구현계획서 — Task #117 Hyper-Waterfall 브랜치 기준을 origin/main merge 방식으로 통일

수행계획서: [`task_117.md`](task_117.md)
GitHub Issue: [#117](https://github.com/kdm1jkm/ttscore/issues/117)

## 단계 개요

| Stage | 제목 | 주요 산출 | 검증 |
|---|---|---|---|
| 1 | 시작·최종 보고 Skill의 origin/main merge 전환 | `mydocs/skills/task-start/SKILL.md`, `mydocs/skills/task-final-report/SKILL.md`, `mydocs/working/task_117_stage1.md` | 시작·최초 PR·실제 PR 충돌 경로의 명령 순서, merge 후 정상 push, `git diff --check` |
| 2 | Git·task·PR 매뉴얼 동기화 | `mydocs/manual/task_workflow_guide.md`, `mydocs/manual/git_workflow_guide.md`, `mydocs/manual/pr_command_guide.md`, `mydocs/working/task_117_stage2.md` | Skill과 매뉴얼의 시작점·최신화·PR 충돌 복구·승인 경계 교차 검토 |
| 3 | 활성 규칙 통합 검증 및 최종 문서 정합성 확인 | `mydocs/working/task_117_stage3.md` | 활성 rebase 명령 잔여 검색, merge·push 경로 검색, 링크·diff·상태 검증 |

## 기준점 및 사전 전제

- `local/task117`은 `git fetch origin` 후 `origin/main`을 명시적 시작점으로 생성되었고, 수행계획서 커밋 `b160f6a`가 현재 브랜치에 있다.
- 구현 단계에서는 현재 작업 브랜치를 임의로 rebase하거나 다른 task 브랜치·worktree를 변경하지 않는다.
- 각 Stage 시작 전 `git status --short --branch`와 `git log --oneline -3 --decorate`로 상태를 확인한다.
- 충돌이나 범위 밖 문서가 발견되면 임의로 해결·수정하지 않고 해당 Stage를 중지한 뒤 작업지시자에게 보고한다.

## 문서 위치 확인

수행계획서의 문서 위치 판단과 일치한다. 이번 task는 Hyper-Waterfall 운영 Skill·매뉴얼과 내부 단계 보고서만 다루며 제품 공식 문서 루트는 사용하지 않는다.

| 파일 | 수행계획서상 선택 위치 | Stage 산출물 경로 | 일치 여부 | 비고 |
|---|---|---|---|---|
| `mydocs/skills/task-start/SKILL.md` | `mydocs/skills/` | `mydocs/skills/task-start/SKILL.md` | OK | task 시작 규칙의 진실 원천 |
| `mydocs/skills/task-final-report/SKILL.md` | `mydocs/skills/` | `mydocs/skills/task-final-report/SKILL.md` | OK | 최종 보고·PR·merge 규칙의 진실 원천 |
| `mydocs/manual/task_workflow_guide.md` | `mydocs/manual/` | `mydocs/manual/task_workflow_guide.md` | OK | 전체 task 단계와 승인 경계 |
| `mydocs/manual/git_workflow_guide.md` | `mydocs/manual/` | `mydocs/manual/git_workflow_guide.md` | OK | 브랜치·최신화·worktree 운용 기준 |
| `mydocs/manual/pr_command_guide.md` | `mydocs/manual/` | `mydocs/manual/pr_command_guide.md` | OK | PR 게시·충돌 복구 명령 기준 |
| `mydocs/working/task_117_stage{N}.md` | `mydocs/working/` | 각 Stage 완료 보고서 | OK | 내부 task 단계 산출물 |

## Stage 1 — 시작 및 최종 보고 Skill의 origin/main merge 전환

### 산출물

수정:

- `mydocs/skills/task-start/SKILL.md`
- `mydocs/skills/task-final-report/SKILL.md`

신규:

- `mydocs/working/task_117_stage1.md`

### 변경 내용

- `task-start`의 기준 커밋 확인과 브랜치 생성을 다음처럼 단순화한다.
  ```bash
  git fetch origin
  git status --short
  git switch --create local/task{N} origin/main
  ```
  현재 HEAD와 `origin/main` 비교, 로컬 `main` pull, detached HEAD 예외 분기를 표준 시작 경로에서 제거한다. clean이 아니면 브랜치를 만들지 않고 작업지시자에게 보고한다.
- `task-final-report`의 최초 게시 전 상태 점검을 `git fetch origin` 후 `git merge origin/main`으로 변경한다. merge 충돌 시 해결한 파일을 add하고 `git merge --continue` 또는 필요한 경우 `git merge --abort`를 사용하며, 충돌·검증 실패·dirty 상태에서는 push하지 않는다.
- 최초 게시 전 merge 완료 후 전체 수용 기준 검증과 clean 상태를 확인하고 `git push origin local/task{N}:publish/task{N}`으로 게시한다. merge로 새 commit이 생기므로 일반 push를 사용하고 force push는 표준 경로에서 제거한다.
- PR 상태가 실제 충돌을 나타내거나 `gh pr merge`가 실제 충돌로 거부된 경우에만 `git fetch origin` 후 `git merge origin/main`을 실행한다. 충돌 해결·전체 재검증·clean 확인 후 기존 `publish/task{N}`을 일반 push로 갱신하고 새 `headRefOid` 기준 merge 승인을 다시 요청한다.
- 단순한 `origin/main` 전진만으로 게시된 PR을 갱신하지 않는 조건, 승인 head SHA 확인, squash merge, `pr-merge-cleanup` 인계는 유지한다.
- Skill 설명, 절차 번호, 검증 목록, 절대 하지 말 것 목록에서 rebase 완료·rebase continue·force-with-lease를 전제로 하는 문구를 merge 흐름에 맞게 바꾼다. `--rebase` merge 옵션 금지 문구는 유지한다.

### 검증

```powershell
rg -n -C 2 -i "git rebase|rebase --continue|git merge origin/main|git merge --continue|publish/task|force-with-lease|origin/main" mydocs/skills/task-start/SKILL.md mydocs/skills/task-final-report/SKILL.md
rg -n -i "git switch --create local/task|git fetch origin|git merge origin/main|git push origin local/task" mydocs/skills/task-start/SKILL.md mydocs/skills/task-final-report/SKILL.md
git diff --check
```

- `task-start`에 `origin/main`을 인자로 받는 브랜치 생성 명령이 있는지 확인한다.
- `task-final-report`의 최초 게시와 실제 PR 충돌 경로 모두 `fetch → merge → 충돌 해결 → 검증 → 정상 push → 새 head 승인` 순서인지 수동 검토한다.
- 표준 실행 명령으로 `git rebase`와 `git rebase --continue`가 남지 않았는지 확인한다. merge 옵션 금지 설명의 `--rebase`는 별도로 분류한다.

### 커밋

```text
Task #117 Stage 1: 시작·최종 보고 Skill의 origin/main merge 전환
```

## Stage 2 — Git·task·PR 매뉴얼 동기화

### 산출물

수정:

- `mydocs/manual/task_workflow_guide.md`
- `mydocs/manual/git_workflow_guide.md`
- `mydocs/manual/pr_command_guide.md`

신규:

- `mydocs/working/task_117_stage2.md`

### 변경 내용

- `task_workflow_guide`의 task 시작 설명에 fetch 직후 `origin/main` 기준 `local/task{번호}` 생성을 반영한다. 최초 PR 직전과 실제 merge 충돌 시의 `origin/main` merge, 충돌 해결, 검증, 일반 push, 새 head 승인 재확인 순서를 명시한다.
- `git_workflow_guide`의 다이어그램과 브랜치 원칙에 작업 시작 기준점 및 최신화 merge 흐름을 추가한다. 메인테이너 명령 예시와 FAQ의 rebase 명령을 `git merge origin/main` 및 정상 push로 교체한다. merge 후 cleanup의 `origin/main` 포함 여부 확인과 worktree 보존은 유지한다.
- `pr_command_guide`의 PR 생성 후 충돌 복구 명령을 `git merge origin/main`과 `git merge --continue` 중심으로 변경한다. `publish/task{N}` 갱신은 일반 push로 안내하고, unresolved conflict·검증 실패·dirty 상태·remote divergence 시 중단 기준을 유지한다.
- 세 매뉴얼에서 승인된 head SHA, `--match-head-commit`, squash merge, Issue 자동 종료, cleanup 인계 및 일반 `--force` 금지 원칙을 보존한다.
- `pr_process_guide`는 활성 rebase 실행 지침을 포함하지 않아 수정하지 않는다. Stage 2에서 링크와 진입 경로만 확인하고 범위 밖 변경은 하지 않는다.

### 검증

```powershell
rg -n -C 2 -i "git rebase|rebase --continue|git merge origin/main|git merge --continue|publish/task|force-with-lease|--squash|match-head-commit|pr-merge-cleanup" mydocs/manual/task_workflow_guide.md mydocs/manual/git_workflow_guide.md mydocs/manual/pr_command_guide.md
rg -n -i "fetch.*origin|origin/main.*local/task|local/task.*origin/main|merge origin/main|push origin local/task|승인.*head|충돌" mydocs/manual/task_workflow_guide.md mydocs/manual/git_workflow_guide.md mydocs/manual/pr_command_guide.md
git diff --check
```

- 세 매뉴얼의 시작·최초 게시·PR 충돌 복구 경로가 Stage 1 Skill의 명령 및 승인 경계와 같은지 대조한다.
- `force-with-lease`가 과거 문구로 남아 있지 않고 일반 push 흐름으로 바뀌었는지 확인한다. `--rebase` merge 방식 금지와 squash merge 규칙은 의도된 보존 항목으로 분류한다.
- `pr_process_guide`를 수정하지 않은 이유와 링크 정합성은 Stage 보고서에 기록한다.

### 커밋

```text
Task #117 Stage 2: Git·task·PR 매뉴얼의 merge 흐름 동기화
```

## Stage 3 — 활성 규칙 통합 검증 및 최종 문서 정합성 확인

### 산출물

- `mydocs/working/task_117_stage3.md`

### 변경 내용

- `mydocs/skills`와 `mydocs/manual`에서 표준 실행 명령인 `git rebase`, `git rebase --continue`, 재-rebase, `--force-with-lease` 잔여 참조를 검색하고 의도별로 분류한다.
- fetch 직후 브랜치 생성, 최신화 merge, 최초 PR 직전 merge, 실제 PR merge 충돌 시 merge, 정상 push, 새 head 승인 재확인 흐름을 파일별로 교차 검토한다.
- squash merge와 `--rebase` merge 방식 금지, 승인 head SHA, `mergeCommit`, `pr-merge-cleanup`, worktree 보존 규칙이 변경되지 않았는지 확인한다.
- 문서 링크, 절차 번호, 명령 예시, 검증 기준, 절대 하지 말 것 목록의 정합성을 확인한다. 범위 내 불일치가 발견되면 Stage 3 진행을 멈추고 구현계획서 갱신 승인을 요청한다.

### 검증

```powershell
rg -n -i "git rebase|git rebase --continue|재[- ]?rebase|force-with-lease" mydocs/skills mydocs/manual
rg -n -i "git switch --create local/task|git fetch origin|git merge origin/main|git merge --continue|git push origin local/task|승인.*head|--match-head-commit|--squash|pr-merge-cleanup" mydocs/skills mydocs/manual
rg -n -i "최초 게시.*merge|PR.*충돌.*merge|merge.*충돌|origin/main.*최신화|최신화.*origin/main" mydocs/skills/task-final-report/SKILL.md mydocs/manual/task_workflow_guide.md mydocs/manual/git_workflow_guide.md mydocs/manual/pr_command_guide.md
git diff --check
git status --short
```

- 첫 검색 결과는 표준 실행 경로에 남은 rebase·강제 갱신 지침이 없는지 확인하는 데 사용한다. 단순히 merge 방식 금지 설명에 포함된 `--rebase`는 별도 보존 항목이다.
- 두 번째·세 번째 검색 결과를 기준으로 다섯 변경 파일의 명령 순서와 승인 중단 지점을 수동 대조한다.
- 제품 소스 변경이 없으므로 Next.js·제품 테스트는 실행하지 않는다.

### 커밋

```text
Task #117 Stage 3: origin/main merge 흐름 통합 검증
```

## 공통 검증 및 커밋 규칙

- 각 Stage의 검증 명령을 실행하고 결과를 해당 `mydocs/working/task_117_stage{N}.md`에 기록한 뒤, 변경 문서와 단계 보고서를 하나의 Stage 커밋으로 묶는다.
- 검증 실패 시 단계 보고서와 커밋을 만들지 않고 원인을 확인한다. 승인된 범위를 넘어서는 수정이 필요하면 구현계획서를 갱신하고 승인을 다시 받는다.
- 각 Stage 커밋 전 `git diff --check`와 `git status --short`를 확인한다. 커밋 후 `git show --stat --oneline HEAD`와 `git status --short --branch`를 기록한다.
- 단계 커밋은 다음 Stage 승인 전까지 작업 브랜치에만 남긴다. `publish/task117` push와 PR 생성은 모든 Stage·최종 보고서 승인 후 `task-final-report`에서 수행한다.
- 최종 통합 검증은 활성 Skill·매뉴얼에 대한 교차 검색, `git diff --check`, 문서 링크 검토, `git status --short` clean 확인으로 한정한다.

## 단계 의존성

- Stage 1은 현재 수행계획서와 본 구현계획서에 승인된 범위에서 시작·최종 보고 Skill을 먼저 변경한다.
- Stage 2는 Stage 1의 Skill 변경과 단계 보고서가 승인된 후 진행한다.
- Stage 3은 Stage 1·2의 변경 문서와 단계 보고서가 승인된 후 진행한다.
- Stage 3 완료 후 최종 결과 보고서·최종 검증·PR 준비는 `task-final-report` 승인 단계로 넘긴다.

## 위험과 대응

- **활성 문서에 rebase 잔여**: 표준 실행 명령 검색을 Stage 1·2·3에서 반복하고, merge 방식 금지 설명과 실행 명령을 구분해 오탐을 판정한다.
- **merge commit 이후 승인 누락**: 최초 게시 전 또는 실제 PR 충돌 복구 후 새 head SHA를 보고하고 작업지시자 승인 없이는 merge하지 않는다.
- **게시 브랜치 강제 갱신 혼입**: merge는 기존 작업 tip을 보존하므로 일반 push를 사용하고, push 거부 시 force 옵션으로 우회하지 않고 원격 상태를 확인한다.
- **기존 정리 규칙 손상**: `pr-merge-cleanup`은 변경 대상에서 제외하고, Stage 3에서 `mergeCommit`·승인 head SHA·worktree 보존 규칙을 확인한다.
- **worktree 메타데이터 권한**: Git 브랜치·커밋 작업이 별도 worktree 메타데이터 경로에 기록될 수 있으므로 상태를 먼저 확인하고 필요 시 승인된 권한으로만 실행한다.

## 승인 요청 사항

- Stage 1~3 분할과 각 Stage의 수정 파일·단계 보고서·검증 범위
- fetch 직후 `origin/main` 기준 `local/task{N}` 생성으로 `task-start`를 단순화하는 설계
- 최초 PR 게시 직전과 실제 PR merge 충돌 시 `git merge origin/main` 및 일반 push를 사용하는 설계
- `task-final-report`와 세 매뉴얼만 변경하고 `pr_process_guide`, `pr-merge-cleanup`, 과거 기록, 제품 소스를 제외하는 범위
- 각 Stage 완료 후 단계 보고서·커밋·승인을 거쳐 다음 Stage로 진행하는 순서

승인되면 Stage 1의 Skill 변경과 검증을 시작한다.
