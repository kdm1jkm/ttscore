# Task #45 구현계획서 — rebase merge 브랜치 안전 삭제 지침 개선

수행계획서: [`task_45.md`](task_45.md)
GitHub Issue: [#45](https://github.com/kdm1jkm/ttscore/issues/45)

## 단계 개요

| Stage | 제목 | 주요 산출 | 검증 |
|---|---|---|---|
| 1 | merge 후 정리 정책 수정 | `pr-merge-cleanup/SKILL.md`, Stage 1 보고서 | `-D` 표준화·작업 폴더 보존 표현 검색 및 diff 점검 |
| 2 | 인접 절차 책임 경계 검토 | Stage 2 보고서, 필요 시 최소 보정 문서 | `task-final-report`·Git 워크플로우·정리 스킬의 역할과 표현 검토 |
| 3 | 통합 검증과 최종 결과 정리 | Stage 3 보고서, 최종 보고서·PR | 수용 기준 검색, 작업 환경 보존 확인, diff 점검 |

## 문서 위치 확인

수행계획서의 문서 위치 판단을 그대로 따른다. 정책의 실행 진실 원천은 `mydocs/skills/pr-merge-cleanup/SKILL.md`이고, 이슈별 계획·보고 산출물은 표준 `mydocs/` 폴더에 둔다. 제품 문서 루트는 생성하거나 수정하지 않는다.

| 파일 | 수행계획서상 선택 위치 | Stage 산출물 경로 | 일치 여부 | 비고 |
|---|---|---|---|---|
| merge 후 정리 절차 | `mydocs/skills/` | `mydocs/skills/pr-merge-cleanup/SKILL.md` | OK | 반복 실행 절차의 진실 원천 |
| 수행·구현계획서 | `mydocs/plans/` | `mydocs/plans/task_45.md`, `mydocs/plans/task_45_impl.md` | OK | 이슈 기반 작업 산출물 |
| 단계 보고서 | `mydocs/working/` | `mydocs/working/task_45_stage{N}.md` | OK | Stage별 결과와 승인 근거 |
| 최종 보고서 | `mydocs/report/` | `mydocs/report/task_45_report.md` | OK | 최종 결과 보관 |

## Stage 1 — merge 후 정리 정책 수정

### 산출물

신규:

- `mydocs/working/task_45_stage1.md`

수정:

- `mydocs/skills/pr-merge-cleanup/SKILL.md`

### 변경 내용

- 로컬 `local/task{N}` 브랜치 삭제의 표준 명령을 `git branch -D local/task{N}`로 변경한다.
- rebase merge로 Git의 일반 병합 이력 판정이 맞지 않아도 정리할 수 있다는 정책적 이유를 명확히 한다.
- `git worktree remove`와 `git worktree prune`을 기존 작업 폴더 정리 절차에서 제거한다.
- 기존 작업 폴더와 분리 worktree 디렉터리는 삭제하지 않는다고 명시한다.
- 보존된 worktree가 대상 브랜치를 체크아웃해 삭제가 거부되는 경우, 폴더·worktree를 제거하거나 상태를 강제로 바꾸지 않고 보존 상태를 결과로 보고하도록 한다.

### 검증

```powershell
rg -n -- 'git branch -d|git branch -D|worktree remove|worktree prune|작업 폴더|worktree' mydocs/skills/pr-merge-cleanup/SKILL.md
git diff --check
```

`git branch -d`, `git worktree remove`, `git worktree prune`의 기존 실행 지침은 결과에 남지 않아야 한다. `git branch -D`와 기존 작업 폴더 보존 지침은 남아야 한다.

### 커밋

```text
Task #45 Stage 1: merge 후 정리 안전 삭제 지침 개선
```

## Stage 2 — 인접 절차 책임 경계 검토

### 산출물

신규:

- `mydocs/working/task_45_stage2.md`

수정(불일치가 발견된 경우에만):

- `mydocs/manual/git_workflow_guide.md`
- `mydocs/skills/task-final-report/SKILL.md`

### 변경 내용

- `task-final-report`가 PR 게시 전 절차이고 `pr-merge-cleanup`이 merge 후 삭제 정책의 진실 원천임을 확인한다.
- Git 워크플로우 매뉴얼의 cleanup 진입점이 수정된 스킬과 모순되지 않는지 확인한다.
- `-D` 사용 여부나 작업 폴더 삭제 규칙을 중복 정의하지 않는다. 명백한 모순이 발견될 때만 최소한의 참조·표현을 보정한다.

### 검증

```powershell
rg -n -- 'pr-merge-cleanup|git branch -d|git branch -D|worktree remove|worktree prune|작업 폴더' mydocs/manual/git_workflow_guide.md mydocs/skills/task-final-report/SKILL.md mydocs/skills/pr-merge-cleanup/SKILL.md
git diff --check
```

정리 명령의 정책 진실 원천은 `pr-merge-cleanup` 하나이며, 인접 절차에 상충하는 삭제 지침이 없어야 한다.

### 커밋

```text
Task #45 Stage 2: PR 정리 절차 책임 경계 검토
```

## Stage 3 — 통합 검증과 최종 결과 정리

### 산출물

신규:

- `mydocs/working/task_45_stage3.md`
- `mydocs/report/task_45_report.md`

수정:

- `mydocs/orders/20260716.md`

### 변경 내용

- 수용 기준별 검색·수동 검토 결과를 기록하고, 실제 Git 정리 명령을 실행하지 않았음을 확인한다.
- 최종 보고서에 변경 범위, 검증 결과, 보존 worktree 때문에 브랜치가 남을 수 있는 제한을 기록한다.
- 오늘할일 #45 행을 완료 상태와 완료 시각으로 갱신하고, PR 게시 절차를 준비한다.

### 검증

```powershell
rg -n -- 'git branch -d|git branch -D|worktree remove|worktree prune|기존 작업 폴더|분리 worktree' mydocs/skills/pr-merge-cleanup/SKILL.md
git diff --check
git worktree list
git branch --show-current
```

`git branch -D`와 작업 폴더 보존 정책이 확인돼야 하며, 이 task에서 worktree·작업 폴더를 삭제하는 명령을 실행하지 않는다.

### 커밋

```text
Task #45 Stage 3 + 최종 보고서: 안전 삭제 지침 검증과 결과 정리
```

## 검증

- 각 Stage 검증 명령은 단계 보고서 작성 전에 실행한다.
- 실패한 검증은 단계 완료로 처리하지 않는다.
- Stage 2에서 실제 문서 보정이 필요하면 변경 범위가 수행계획서와 일치하는지 재확인한다.
- Stage 보고서는 해당 Stage 산출물과 같은 커밋에 포함한다.

## 커밋

- Stage 1: `pr-merge-cleanup` 정책 변경과 `task_45_stage1.md`
- Stage 2: 책임 경계 검토 결과·필요 시 최소 보정과 `task_45_stage2.md`
- Stage 3: 통합 검증·최종 보고서·오늘할일 완료 처리
- 모든 커밋은 `Task #45 Stage {N}: ...` 형식을 사용한다.

## 단계 의존성

- Stage 2는 Stage 1의 삭제·보존 정책이 확정되고 승인된 뒤 진행한다.
- Stage 3은 Stage 2의 책임 경계 검토와 승인 뒤 진행한다.
- 최종 보고서와 PR 게시 절차는 Stage 3 검증이 통과한 뒤에만 진행한다.

## 위험과 대응

- **보존 worktree의 활성 브랜치**: 대상 브랜치가 보존된 worktree에서 체크아웃되어 있으면 `-D`도 삭제할 수 없다. 폴더를 삭제하거나 강제로 checkout하지 않고, 브랜치 보존 상태를 결과로 보고한다.
- **강제 브랜치 삭제와 폴더 삭제의 혼동**: `-D`는 브랜치 참조 삭제 명령일 뿐 디렉터리 삭제 권한이 아님을 스킬에 명시한다.
- **정책 중복**: 정리 명령은 `pr-merge-cleanup`에만 유지하고, Stage 2에서 중복이나 모순 여부만 확인한다.

## 승인 요청 사항

- Stage 1에서 `pr-merge-cleanup` 스킬의 `-D` 표준화와 기존 작업 폴더·worktree 보존 정책을 반영하는 범위
- Stage 2는 불일치가 발견될 때만 인접 문서를 최소 수정하는 범위
- 보존된 worktree가 대상 브랜치를 점유하면 브랜치를 보존·보고하는 처리 기준
- Stage별 보고서와 검증 결과를 같은 Stage 커밋에 묶는 방식
