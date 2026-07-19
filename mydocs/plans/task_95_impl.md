# 구현계획서

수행계획서: [`task_95.md`](task_95.md)
GitHub Issue: [#95](https://github.com/kdm1jkm/ttscore/issues/95)

## 단계 개요

| Stage | 제목 | 주요 산출 | 검증 |
|---|---|---|---|
| 1 | `pr-merge-cleanup` fallback 반영 | `mydocs/skills/pr-merge-cleanup/SKILL.md`, 단계 보고서 | 정상 경로·detached fallback·강제 삭제 금지 문서 검토, `git diff --check` |
| 2 | 브랜치 운용 매뉴얼 정합화 | `mydocs/manual/git_workflow_guide.md`, 단계 보고서 | Skill과 매뉴얼의 worktree 규칙 대조, `git diff --check` |
| 3 | 임시 worktree 시나리오 재현 및 최종 문서 검증 | 단계 보고서 | `main` 점유·squash merge·detached 전환·조건부 `git branch -D`·worktree 보존 재현 |

## 문서 위치 확인

수행계획서의 문서 위치 판단과 실제 Stage 산출물 경로가 일치한다. 제품·사용자·기여자·외부 통합·API·아키텍처·로드맵 문서 변경은 없으며, 내부 운영 Skill과 매뉴얼만 수정한다.

| 파일 | 수행계획서상 선택 위치 | Stage 산출물 경로 | 일치 여부 | 비고 |
|---|---|---|---|---|
| `mydocs/skills/pr-merge-cleanup/SKILL.md` | `mydocs/skills/` | `mydocs/skills/pr-merge-cleanup/SKILL.md` | OK | 정리 자동화 절차의 진실 원천 |
| `mydocs/manual/git_workflow_guide.md` | `mydocs/manual/` | `mydocs/manual/git_workflow_guide.md` | OK | 반복 적용되는 worktree 운용 기준 |

## Stage 1 — `pr-merge-cleanup` fallback 반영

### 산출물

수정:

- `mydocs/skills/pr-merge-cleanup/SKILL.md`

보고:

- `mydocs/working/task_95_stage1.md`

### 변경 내용

- `main` 복귀를 기본 경로로 유지하되, 현재 worktree에서 `main` 전환이 worktree 점유로 실패할 때의 판단 조건을 추가한다.
- 현재 worktree에서 `git switch --detach HEAD`를 수행한 뒤 squash `mergeCommit`의 `origin/main` 반영과 승인된 `headRefOid` 일치를 확인하고 조건부 `git branch -D local/task{N}`을 실행하는 fallback을 명시한다.
- 기존 worktree와 분리 worktree를 보존하고, 삭제 조건을 확인하지 않은 `git branch -D`·worktree 제거·강제 checkout을 금지하는 규칙을 유지한다.
- 정상 경로와 fallback 경로의 검증 결과를 구분한다.

### 검증

```bash
rg -n "main|detached|git switch --detach HEAD|mergeCommit|git branch -D|worktree" mydocs/skills/pr-merge-cleanup/SKILL.md
git diff --check
```

### 커밋

```text
Task #95 Stage 1: 정리 Skill에 worktree detached fallback 반영
```

## Stage 2 — 브랜치 운용 매뉴얼 정합화

### 산출물

- `mydocs/manual/git_workflow_guide.md`
- `mydocs/working/task_95_stage2.md`

### 변경 내용

- worktree 기반 정리에서 `main` 전환이 불가능한 경우의 detached fallback과 종료 상태를 매뉴얼에 반영한다.
- `pr-merge-cleanup` Skill과 명령·금지 사항·worktree 보존 원칙이 모순되지 않도록 대조한다.
- 제품 문서나 별도 공식 문서 루트는 추가하지 않는다.

### 검증

```bash
rg -n "worktree|detached|git switch --detach HEAD|mergeCommit|git branch -D|main" mydocs/skills/pr-merge-cleanup/SKILL.md mydocs/manual/git_workflow_guide.md
git diff --check
```

### 커밋

```text
Task #95 Stage 2: worktree 브랜치 운용 매뉴얼 정합화
```

## Stage 3 — 임시 worktree 시나리오 재현 및 최종 문서 검증

### 산출물

- `mydocs/working/task_95_stage3.md`
- 임시 Git 저장소 검증 결과(저장소 외부 일회성 산출물)

### 변경 내용

- 임시 저장소에 `main` worktree와 `local/task95` 작업 worktree를 구성한다.
- 작업 브랜치를 `main`에 merge한 뒤 작업 worktree에서 `main` 전환 실패를 확인한다.
- squash merge 결과가 `origin/main`에 반영된 임시 저장소에서 현재 작업 worktree를 detached HEAD로 전환하고 승인된 task tip을 조건부 `git branch -D local/task95`로 삭제할 수 있는지 확인한다.
- `git worktree list`에서 기존 `main` worktree와 detached 작업 worktree가 모두 보존되는지 확인한다.
- 두 문서의 명령·상태·금지 규칙을 최종 대조하고 문서 형식 오류를 확인한다.

### 검증

```powershell
# 임시 Git 저장소에서 main 점유, detached 전환, 안전 삭제, worktree 보존을 재현한다.
git worktree list
git branch --show-current
git status --short --branch
git diff --check
```

검증 저장소의 기준 포트는 사용하지 않는다. 본 task는 Next.js 서버 및 제품 코드 변경이 없는 문서 작업이므로 Issue #95의 포트 `10095`를 사용하는 `pnpm dev`/`pnpm start` 검증은 해당 없음이다.

### 커밋

```text
Task #95 Stage 3: worktree detached fallback 재현 검증
```

## 검증

- 각 Stage의 검증 명령은 단계 보고서 작성 전에 실행한다.
- 검증 실패 시 해당 Stage 보고서와 커밋을 만들지 않고 원인을 확인한다.
- 임시 검증 저장소는 작업 worktree 밖의 명시적 임시 경로에 만들며, 검증 종료 후 해당 임시 산출물만 제거한다.
- 실제 저장소의 기존 worktree, 다른 task 브랜치, 작업지시자의 stash는 변경하거나 제거하지 않는다.

## 커밋

- 구현계획서는 Stage 1 시작 전에 별도 커밋한다.
- 각 Stage는 해당 산출물과 `mydocs/working/task_95_stage{N}.md`를 하나의 커밋으로 묶는다.
- 단계 커밋 메시지는 위에 명시한 `Task #95 Stage {N}: ...` 형식을 사용한다.

## 단계 의존성

- Stage 1은 수행계획서와 본 구현계획서에 승인된 범위에서 `pr-merge-cleanup` 절차를 먼저 확정한다.
- Stage 2는 Stage 1의 Skill 변경과 검증 결과를 기준으로 매뉴얼을 정합화한다.
- Stage 3은 Stage 1·2의 문서 변경이 확정된 뒤 실제 worktree 시나리오를 재현한다.

## 위험과 대응

- **삭제 안전성 오판**: 임시 저장소에서 squash `mergeCommit`, 승인 head SHA, detached 상태와 worktree 비점유를 구성·확인한 뒤에만 조건부 `git branch -D`를 사용한다.
- **현재 저장소 오염**: 검증은 별도 임시 경로에서만 수행하고, 실제 worktree에는 문서 산출물만 남긴다.
- **정상 경로와 fallback 혼동**: 문서에서 `main` 전환 가능 여부에 따른 두 경로와 최종 `git branch --show-current` 결과를 분리해 적는다.

## 승인 요청 사항

- 수행계획서에 정의된 3개 Stage와 각 산출물·검증 명령·커밋 메시지로 진행한다.
- Stage 1~3을 승인된 순서대로 수행하되, 각 단계 완료 시 보고서와 커밋을 남긴다.
- Stage 3 완료 후에는 최종 보고서·PR 준비 여부를 별도로 보고한다.
