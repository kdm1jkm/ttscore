# 구현계획서 — Task #108 Squash merge 전환에 맞춰 최초 게시 전 필수 rebase 조건 제거

수행계획서: [`task_108.md`](task_108.md)
GitHub Issue: [#108](https://github.com/kdm1jkm/ttscore/issues/108)

## 단계 개요

| Stage | 제목 | 주요 산출 | 검증 |
|---|---|---|---|
| 1 | 최종 보고 Skill의 최초 게시 규칙 전환 | `mydocs/skills/task-final-report/SKILL.md`, `mydocs/working/task_108_stage1.md` | Stage 1 착수 전 1회 rebase, 게시 직전 tree dry-run, 충돌 시에만 rebase, diff 검사 |
| 2 | PR·Git 운영 매뉴얼 동기화 | `mydocs/manual/task_workflow_guide.md`, `mydocs/manual/git_workflow_guide.md`, `mydocs/manual/pr_command_guide.md`, `mydocs/manual/pr_process_guide.md`, `mydocs/working/task_108_stage2.md` | 네 매뉴얼의 기본·예외 경로와 squash merge 계약 교차 검토 |
| 3 | 전체 활성 규칙 통합 검증 | `mydocs/working/task_108_stage3.md` | 필수 rebase 잔여 참조, 조건부 rebase, squash cleanup 안전 조건, 링크와 diff 검사 |

## 문서 위치 확인

수행계획서의 문서 위치 판단과 일치한다. 이번 task는 Hyper-Waterfall 운영 Skill·매뉴얼과 내부 task 보고서만 다루며 제품 공식 문서 루트는 사용하지 않는다.

| 파일 | 수행계획서상 선택 위치 | Stage 산출물 경로 | 일치 여부 | 비고 |
|---|---|---|---|---|
| `mydocs/skills/task-final-report/SKILL.md` | `mydocs/skills/` | `mydocs/skills/task-final-report/SKILL.md` | OK | 최종 보고·PR 게시 Skill의 진실 원천 |
| `mydocs/manual/{관련 매뉴얼}` | `mydocs/manual/` | `mydocs/manual/` 내 기존 매뉴얼 | OK | 반복 적용되는 운영 기준 |
| `mydocs/working/task_108_stage{N}.md` | `mydocs/working/` | 각 Stage 완료 보고서 | OK | 내부 task 단계 산출물 |

Stage 1 착수 직전에만 최신 `origin/main`으로 1회 rebase한다. 이 rebase는 이번 task의 작업 기준점 고정 절차이며, Stage 1 이후 최초 PR 게시 전 rebase를 무조건 요구하는 정책으로 해석하지 않는다. PR 게시 직전에는 tree merge dry-run으로 충돌만 검사한다.

## Stage 1 착수 전 준비 — 최신 기준점 1회 고정

### 산출물

- `mydocs/working/task_108_stage1.md`의 실행 전제 및 rebase 결과 기록

### 변경 내용

- clean working tree를 확인한다.
- `git fetch origin` 후 `git rebase origin/main`을 한 번 수행한다.
- 충돌이 발생하면 해결·재검증하고, 의미상 선택이 필요한 경우 Stage 1 구현을 멈추고 승인을 요청한다.
- rebase 완료 후 Stage 1 작업을 시작한다. Stage 2·3 또는 최초 PR 게시 시점의 rebase는 tree dry-run이나 PR merge 시도에서 실제 충돌이 발생할 때만 수행한다.

### 검증

```bash
git status --short
git fetch origin
git rebase origin/main
git status --short
git log --oneline -3 --decorate
```

작업 트리가 clean이고 rebase가 완료되었으며, `local/task108`이 최신 `origin/main` 위에 있는지 확인한다.

### 커밋

이 준비 절차 자체에는 별도 Stage 커밋을 만들지 않는다. rebase 결과는 Stage 1 보고서와 Stage 1 커밋의 검증 근거로 기록한다.

## Stage 1 — 최종 보고 Skill의 최초 게시 규칙 전환

### 산출물

신규:

- `mydocs/working/task_108_stage1.md`

수정:

- `mydocs/skills/task-final-report/SKILL.md`

### 변경 내용

- Stage 1 착수 전 준비에서 고정한 최신 기준점을 전제로 최종 보고 Skill을 수정한다.
- 최종 커밋 이후 최초 PR 게시 전에 `origin/main` rebase를 반드시 수행하도록 한 기본 절차를 제거한다.
- 최초 게시 기본 경로를 clean working tree와 통합 검증 확인 후 `publish/task{N}` push 및 Open PR 생성으로 정리한다.
- PR 게시 직전 tree dry-run에서 충돌이 감지되거나 PR merge 시도 중 충돌이 발생한 경우의 rebase·충돌 해결·재검증·`--force-with-lease`·새 head 승인 재확인 절차는 유지한다.
- 승인된 `headRefOid`를 `--match-head-commit`으로 고정하는 squash merge와 merge 완료 후 `pr-merge-cleanup` 인계는 유지한다.
- 절차 번호, 검증 목록, 절대 하지 말 것 목록의 필수 rebase 표현을 변경된 책임 경계에 맞게 조정한다.

### 검증

```bash
rg -n -i "최초 게시|rebase|origin/main|publish/task|force-with-lease|--squash|match-head-commit|pr-merge-cleanup" mydocs/skills/task-final-report/SKILL.md
git fetch origin
git merge-tree --trivial-merge "$(git merge-base origin/main HEAD)" origin/main HEAD
git diff --check
```

Stage 1 착수 전 1회 rebase 결과를 확인하고, PR 게시 직전 tree dry-run이 clean이면 별도 rebase 없이 게시하며 dry-run 또는 PR merge 시도의 실제 충돌 경로에는 rebase가 남아 있는지 수동 확인한다.

### 커밋

```text
Task #108 Stage 1: 최종 보고 Skill의 최초 게시 rebase 조건 조정
```

## Stage 2 — PR·Git 운영 매뉴얼 동기화

### 산출물

신규:

- `mydocs/working/task_108_stage2.md`

수정:

- `mydocs/manual/task_workflow_guide.md`
- `mydocs/manual/git_workflow_guide.md`
- `mydocs/manual/pr_command_guide.md`
- `mydocs/manual/pr_process_guide.md`

### 변경 내용

- `task_workflow_guide`의 최종 PR 준비 순서를 최초 게시 전 fetch·tree dry-run·clean·검증·push·PR 생성 중심으로 바꾼다. dry-run 충돌 시에만 rebase하도록 조건을 명시한다.
- `git_workflow_guide`의 다이어그램, 브랜치 원칙, 메인테이너 명령 예시, FAQ에서 최초 게시 전 무조건적 rebase를 제거한다.
- `pr_command_guide`의 기본 PR 게시 안내를 rebase 필수 전제에서 fetch·tree dry-run·상태·검증 전제로 바꾸고, dry-run 또는 게시 후 merge 충돌 시 조건부 rebase 명령은 유지한다.
- `pr_process_guide`의 PR entrypoint가 게시 전 rebase를 무조건 요구하는 것으로 읽히지 않도록 관련 설명과 링크 문구를 정리한다.
- 네 매뉴얼 모두 squash merge subject/body, 승인 head SHA, `--force-with-lease`, cleanup 인계 규칙을 보존한다.
- GitHub mergeability와 필수 검증은 tree dry-run과 별도로 확인하도록 구분한다.

### 검증

```bash
rg -n -i "최초 게시|게시 전|rebase|충돌|저장소 정책|조건부|--squash|--match-head-commit|force-with-lease|pr-merge-cleanup" mydocs/manual/task_workflow_guide.md mydocs/manual/git_workflow_guide.md mydocs/manual/pr_command_guide.md mydocs/manual/pr_process_guide.md
git merge-tree --trivial-merge "$(git merge-base origin/main HEAD)" origin/main HEAD
git diff --check
```

Skill의 Stage 1 결과와 네 매뉴얼의 기본 경로·예외 경로·squash merge 책임이 서로 일치하는지 확인한다.

### 커밋

```text
Task #108 Stage 2: PR 매뉴얼의 조건부 rebase 정책 동기화
```

## Stage 3 — 전체 활성 규칙 통합 검증

### 산출물

- `mydocs/working/task_108_stage3.md`

### 변경 내용

- `mydocs/skills`와 `mydocs/manual`에서 최초 게시 전 rebase를 무조건 요구하는 잔여 활성 참조를 검색하고 의도별로 분류한다.
- 조건부 rebase, squash merge, 승인 head SHA, `mergeCommit`, `pr-merge-cleanup`, worktree 보존 규칙이 유지되는지 교차 검토한다.
- 문서 링크, 절차 번호, 명령 예시, 금지 조건의 정합성을 검증한다.
- 검증에서 발견된 범위 내 문구 불일치는 Stage 3 산출물과 함께 최소 보정한다. 범위 확장이 필요하면 구현계획서를 먼저 갱신하고 승인을 요청한다.

### 검증

```bash
rg -n -i "최초 게시 전.*rebase|rebase.*최초 게시 전|rebase와 재검증을 마친" mydocs/skills mydocs/manual
rg -n -i "충돌|저장소 정책|조건부 rebase|mergeCommit|headRefOid|--squash|--match-head-commit|--force-with-lease|pr-merge-cleanup" mydocs/skills/task-final-report/SKILL.md mydocs/skills/pr-merge-cleanup/SKILL.md mydocs/manual
git diff --check
git status --short
```

첫 번째 검색은 최초 게시 전 필수 rebase를 의미하는 잔여 활성 문구가 없는지 확인하는 데 사용한다. 과거 계획서·보고서는 활성 운영 규칙이 아니므로 검색 대상에서 제외한다.

### 커밋

```text
Task #108 Stage 3: 최초 게시 정책과 squash cleanup 통합 검증
```

## 검증

- 각 Stage 검증 명령은 단계 보고서 작성 전에 실행한다.
- 실패한 검증은 단계 완료로 처리하지 않는다.
- Stage 1 착수 직전에만 최신 `origin/main`으로 1회 rebase한다. 이후에는 tree dry-run이나 PR merge 시도에서 실제 충돌이 발생할 때만 rebase한다.
- 최초 게시 기본 경로가 fetch·tree dry-run·clean·검증·push이고, dry-run 또는 PR merge 시도에서 충돌할 때만 rebase하는 예외 경로를 구분할 수 있어야 한다.
- `task-register`와 `pr-merge-cleanup`의 제외 범위를 임의로 변경하지 않는다.
- 계획 변경이 필요하면 구현계획서를 먼저 갱신하고 작업지시자 승인을 받는다.
- 문서 위치가 수행계획서 판단과 달라지면 구현 전에 수행계획서 또는 구현계획서를 갱신하고 작업지시자 승인을 받는다.

## 커밋

- Stage 1·2 커밋은 해당 매뉴얼/Skill 변경과 `mydocs/working/task_108_stage{N}.md`를 함께 묶는다.
- Stage 3 커밋은 통합 검증 결과와 `mydocs/working/task_108_stage3.md`를 묶고, 필요한 최소 보정이 있으면 함께 포함한다.
- 커밋 메시지는 `Task #108 Stage {N}: {핵심 내용 요약}` 형식을 따른다.

## 단계 의존성

- Stage 2는 Stage 1의 Skill 변경과 단계 보고서가 승인된 후 진행한다.
- Stage 3은 Stage 2의 매뉴얼 변경과 단계 보고서가 승인된 후 진행한다.
- Stage 3 완료 후 최종 보고·PR 준비는 `task-final-report` 승인 단계로 넘긴다.

## 위험과 대응

- **필수 조건과 예외 조건의 혼동**: 최초 게시 기본 경로에서는 rebase를 요구하지 않되, PR 충돌이나 정책 요구 시의 조건부 절차는 명시적으로 남긴다.
- **Stage 기준점과 PR 게시 시점 혼동**: Stage 1 착수 전 1회 rebase는 작업 기준점 고정 절차로 기록하고, 최초 PR 게시 전 무조건적 rebase와 구분한다.
- **tree dry-run과 실제 PR merge 충돌의 차이**: tree dry-run은 읽기 전용 충돌 검사이고 GitHub mergeability·CI를 대체하지 않는다. 두 결과를 각각 기록하고, 어느 쪽에서든 실제 충돌이 확인될 때만 rebase한다.
- **Skill·매뉴얼 불일치**: 각 Stage에서 동일 키워드와 절차를 교차 검색하고, Stage 3에서 활성 경로 전체를 재검토한다.
- **squash cleanup 안전성 약화**: merge 후 정리 Skill은 범위에서 제외하고 `MERGED`, `mergeCommit`, 승인 head SHA, main/detached 검증을 유지한다.

## 승인 요청 사항

- Stage 1~3 분할과 각 Stage의 산출물·검증 범위
- 최초 게시 전 무조건적 rebase만 제거하고 조건부 rebase는 유지하는 설계
- Stage 1 착수 직전 최신 `origin/main`으로 1회 rebase하는 실행 전제
- `mydocs/skills/task-final-report` 및 네 개 운영 매뉴얼을 수정 대상으로 확정하는 것
- `task-register`와 `pr-merge-cleanup`을 변경 대상에서 제외하는 것

승인되면 Stage 1 구현과 검증을 시작한다.
