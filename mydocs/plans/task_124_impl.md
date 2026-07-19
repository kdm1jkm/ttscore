# 구현계획서

수행계획서: [`task_124.md`](task_124.md)
GitHub Issue: [#124](https://github.com/kdm1jkm/ttscore/issues/124)

## 단계 개요

| Stage | 제목 | 주요 산출 | 검증 |
|---|---|---|---|
| 1 | `pr-merge-cleanup` worktrunk 정리 표준화 | `mydocs/skills/pr-merge-cleanup/SKILL.md`, 단계 보고서 | publish 직접 삭제 제거, `wt remove` 절차·안전성·검증 기준, `git diff --check` |
| 2 | 전역 규칙·브랜치 매뉴얼 정합화 | `AGENTS.md`, `mydocs/manual/git_workflow_guide.md`, 단계 보고서 | 세 문서의 cleanup 정책·금지 명령·보존 대상 대조 |
| 3 | 통합 정적 검증과 인계 | 단계 보고서 | 활성 문서 검색, `wt remove --help`, `git diff --check`, 상태 확인 |

## 문서 위치 확인

수행계획서의 문서 위치 판단과 동일하다. 제품·사용자·기여자·외부 통합·API·아키텍처·로드맵 문서는 변경하지 않으며, 저장소 전역 에이전트 규칙은 `AGENTS.md`, cleanup 절차의 진실 원천은 `mydocs/skills/`, 반복 운영 기준은 `mydocs/manual/`에 둔다.

| 파일 | 수행계획서상 선택 위치 | Stage 산출물 경로 | 일치 여부 | 비고 |
|---|---|---|---|---|
| `AGENTS.md` | 저장소 루트 | `AGENTS.md` | OK | 에이전트 전역 규칙 |
| `mydocs/skills/pr-merge-cleanup/SKILL.md` | `mydocs/skills/` | `mydocs/skills/pr-merge-cleanup/SKILL.md` | OK | merge 후 cleanup 절차의 진실 원천 |
| `mydocs/manual/git_workflow_guide.md` | `mydocs/manual/` | `mydocs/manual/git_workflow_guide.md` | OK | 브랜치·worktree 반복 운용 기준 |

## Stage 1 — `pr-merge-cleanup` worktrunk 정리 표준화

### 산출물

수정:

- `mydocs/skills/pr-merge-cleanup/SKILL.md`

보고:

- `mydocs/working/task_124_stage1.md`

### 변경 내용

- Skill 설명에서 GitHub가 자동 삭제하는 `publish/task{N}`를 직접 정리 대상으로 다루지 않도록 한다.
- `git checkout main`, detached fallback, `git branch -D`, 원격 publish 삭제 절차를 제거하고 `wt list` 확인 후 `wt remove local/task{N} --foreground`를 실행하는 흐름으로 정리한다.
- worktrunk의 squash merge·patch-id 안전성 검사와 `--foreground` 완료 대기를 문서화한다.
- 미커밋 변경 또는 안전성 검사 실패 시 `-f`, `-D`, 직접 Git 삭제 명령으로 우회하지 않고 원인과 보존 대상을 보고하도록 한다.
- 대상이 아닌 worktree와 브랜치는 보존하고, 실제 task worktree 제거는 cleanup 대상임을 명확히 한다.

### 검증

```powershell
rg -n -i "publish/task|wt remove|git branch -D|git worktree remove|git worktree prune|detached fallback" mydocs/skills/pr-merge-cleanup/SKILL.md
wt remove --help
git diff --check
```

실제 `wt remove`, 원격 브랜치 삭제, 파일 시스템 삭제는 실행하지 않는다.

### 커밋

```text
Task #124 Stage 1: cleanup Skill을 worktrunk 정리 기준으로 전환
```

## Stage 2 — 전역 규칙·브랜치 매뉴얼 정합화

### 산출물

수정:

- `AGENTS.md`
- `mydocs/manual/git_workflow_guide.md`

보고:

- `mydocs/working/task_124_stage2.md`

### 변경 내용

- `AGENTS.md`의 merge 후 cleanup 규칙을 `wt remove local/task{N} --foreground`와 GitHub publish 자동 삭제 정책에 맞춘다.
- `git_workflow_guide.md`의 핵심 용어, 브랜치 표, merge 후 worktree 정리, FAQ를 Skill과 같은 정책으로 맞춘다.
- 대상이 아닌 worktree·브랜치 보존 원칙과 안전성 검사 실패 시 강제 삭제 금지 원칙을 유지한다.
- 최초 publish push와 PR 충돌 해결 등 cleanup 범위 밖의 workflow는 변경하지 않는다.

### 검증

```powershell
rg -n -i "publish/task|local/task|wt remove|worktrunk|git push origin --delete publish|git branch -D local/task|detached fallback|git worktree remove|git worktree prune" AGENTS.md mydocs/skills/pr-merge-cleanup/SKILL.md mydocs/manual/git_workflow_guide.md
git diff --check
```

세 파일에서 활성 절차로 남은 직접 publish 삭제와 local 강제 삭제가 없는지 확인하고, 금지 규칙 안의 예시 언급은 실제 실행 절차와 구분해 검토한다.

### 커밋

```text
Task #124 Stage 2: cleanup 브랜치 운영 규칙 정합화
```

## Stage 3 — 통합 정적 검증과 인계

### 산출물

- `mydocs/working/task_124_stage3.md`
- 통합 검증 결과

### 변경 내용

- 수행계획서와 구현계획서의 수용 기준별로 세 대상 문서의 명령·상태·금지 규칙을 최종 대조한다.
- `wt remove --help` 출력에서 branch 인자, `--foreground`, squash merge·patch-id 안전성 검사를 확인한다.
- 실제 삭제 없이 `git diff --check`, `git status --short`, 활성 문서 검색을 수행한다.
- 검증 제한 사항으로 현재 환경의 다른 worktree 권한 오류 가능성과 실제 cleanup 미실행을 기록한다.

### 검증

```powershell
rg -n -i "publish/task|local/task|wt remove|worktrunk|git push origin --delete publish|git branch -D local/task|detached fallback|git worktree remove|git worktree prune" AGENTS.md mydocs/skills/pr-merge-cleanup/SKILL.md mydocs/manual/git_workflow_guide.md
wt remove --help
git diff --check
git status --short
```

Next.js 서버와 제품 코드 변경이 없으므로 Issue #124의 포트 `10124`를 사용하는 서버 검증은 해당 없음이다. 실제 `wt remove`는 작업 worktree를 제거할 수 있으므로 실행하지 않는다.

### 커밋

```text
Task #124 Stage 3: cleanup 정책 통합 검증
```

## 검증

- 각 Stage의 검증 명령은 해당 단계 보고서 작성 전에 실행한다.
- 검증 실패 상태에서는 단계 보고서와 커밋을 만들지 않고 원인과 회복 방향을 확인한다.
- Stage 1·2의 소스 변경과 해당 단계 보고서를 각각 하나의 커밋으로 묶는다.
- Stage 3은 통합 검증 결과와 단계 보고서를 하나의 커밋으로 묶는다.
- 실제 저장소의 대상이 아닌 worktree, 다른 task 브랜치, 작업지시자의 stash, 원격 publish 브랜치를 삭제하거나 변경하지 않는다.
- 계획서 승인 전에 먼저 존재했던 세 문서의 미커밋 변경은 승인된 Stage 범위와 대조해 보존하며, 범위 밖 변경이 발견되면 진행을 멈추고 확인을 요청한다.

## 커밋

- 구현계획서: `Task #124: 구현계획서 작성`
- Stage 1: `Task #124 Stage 1: cleanup Skill을 worktrunk 정리 기준으로 전환`
- Stage 2: `Task #124 Stage 2: cleanup 브랜치 운영 규칙 정합화`
- Stage 3: `Task #124 Stage 3: cleanup 정책 통합 검증`
- 단계 보고서는 각 Stage 소스 변경과 같은 커밋에 포함한다.

## 단계 의존성

- Stage 1은 구현계획서 승인 후 `pr-merge-cleanup` Skill 변경과 Stage 1 검증·보고를 수행한다.
- Stage 2는 Stage 1의 Skill 변경과 보고서가 확정된 뒤 전역 규칙과 브랜치 매뉴얼을 정합화한다.
- Stage 3은 Stage 1·2의 문서 변경과 보고서가 확정된 뒤 통합 정적 검증을 수행한다.
- Stage 3 보고서 승인 후에만 `task-final-report`로 최종 보고서·PR 준비를 진행한다.

## 위험과 대응

- **worktrunk 버전·환경 차이**: `wt remove --help`를 실행해 현재 설치된 계약을 확인하고, 옵션 차이가 있으면 문서 수정을 멈추고 계획 변경 승인을 요청한다.
- **초기 미커밋 변경과 단계 경계 혼동**: Stage 1·2 산출물과 현재 변경을 파일별로 대조하고, 각 단계 보고서에 변경 전제와 검증 결과를 기록한다.
- **GitHub 자동 삭제 정책 불일치**: cleanup에서 직접 삭제하지 않고 정책 불일치와 상태를 보고한다.
- **과거 산출물의 명령 예시 혼동**: 활성 운영 문서 세 파일을 정합성 검증 대상으로 고정하고, 과거 plans/working 보고서는 역사적 기록으로 임의 수정하지 않는다.

## 승인 요청 사항

- 수행계획서에서 승인한 3개 Stage의 산출물·검증 명령·커밋 순서로 진행한다.
- `pr-merge-cleanup`의 local cleanup을 `wt remove local/task{N} --foreground`로 표준화하고 publish 직접 삭제를 제거하는 설계를 승인한다.
- Stage 1·2는 각 소스 변경과 단계 보고서를 묶어 커밋하고, Stage 3은 통합 검증 보고서만 묶어 커밋한다.
- 실제 worktree·원격 브랜치 삭제를 검증 과정에서 실행하지 않는 제한을 승인한다.

구현계획서 승인 후 Stage 1부터 순서대로 진행한다.
