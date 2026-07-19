# Task #132 구현계획서 — Hyper-Waterfall merge 후 별도 정리 단계 제거

수행계획서: [`task_132.md`](task_132.md)
GitHub Issue: [#132](https://github.com/kdm1jkm/ttscore/issues/132)

## 단계 개요

| Stage | 제목 | 주요 산출 | 검증 |
|---|---|---|---|
| 1 | 핵심 타스크 흐름과 최종 보고 경계 갱신 | `AGENTS.md`, `mydocs/manual/task_workflow_guide.md`, `mydocs/skills/task-final-report/SKILL.md`, `mydocs/working/task_132_stage1.md` | 핵심 파일에서 merge 후 cleanup 인계·필수 정리 절차 제거 및 merge/Issue 상태 확인 보존 |
| 2 | 관련 매뉴얼과 obsolete Skill 진입점 정합화 | `mydocs/manual/` 관련 파일, `mydocs/skills/pr-merge-cleanup/SKILL.md`, `mydocs/working/task_132_stage2.md` | 활성 참조 정리, 외부 PR·실행 수명주기 문구 보존, Skill 삭제 확인 |
| 3 | 통합 정적 검증과 잔여 문구 보완 | 필요 시 Stage 1~2 보완 파일, `mydocs/working/task_132_stage3.md` | 활성 문서·Skill 검색 분류, 문서 diff·경로·진입점 일관성 확인 |

## 문서 위치 확인

수행계획서의 문서 위치 판단과 실제 Stage 산출물 경로가 일치한다. 제품 공식 문서는 변경하지 않고 Hyper-Waterfall 운영 매뉴얼·Skill은 `mydocs/`에, 작업 추적 문서는 표준 하위 폴더에 둔다.

| 파일 | 수행계획서상 선택 위치 | Stage 산출물 경로 | 일치 여부 | 비고 |
|---|---|---|---|---|
| `AGENTS.md` | `AGENTS.md` | `AGENTS.md` | OK | 저장소 전역 에이전트 규칙 진입점 |
| 운영 매뉴얼 | `mydocs/manual/` | `mydocs/manual/` | OK | 제품 공식 문서가 아닌 반복 운영 기준 |
| `task-final-report` Skill | `mydocs/skills/` | `mydocs/skills/task-final-report/SKILL.md` | OK | Agent Skills 진실 원천 |
| 폐기 Skill | `mydocs/skills/` | `mydocs/skills/pr-merge-cleanup/SKILL.md` | OK | 이번 task에서 삭제할 obsolete 진입점 |
| 단계 보고서 | `mydocs/working/` | `mydocs/working/task_132_stage{1,2,3}.md` | OK | Stage별 검증·승인 근거 |

## Stage 1 — 핵심 타스크 흐름과 최종 보고 경계 갱신

### 산출물

수정:

- `AGENTS.md`
- `mydocs/manual/task_workflow_guide.md`
- `mydocs/skills/task-final-report/SKILL.md`

신규:

- `mydocs/working/task_132_stage1.md`

### 변경 내용

- `AGENTS.md`에서 merge 후 worktree·브랜치 cleanup을 전역 필수 단계로 요구하는 문구를 제거한다.
- `task_workflow_guide.md`에서 타스크 흐름의 마지막을 PR merge와 Issue 자동 종료 확인으로 정리하고 `pr-merge-cleanup` 인계를 제거한다.
- `task-final-report/SKILL.md`의 merge 완료 확인 결과를 보고하고 절차를 종료하도록 수정한다. `MERGED`, `mergeCommit`, `closingIssuesReferences`, 대상 Issue `CLOSED` 검증은 유지한다.
- 서버 종료·임시 자원 정리처럼 실행 수명주기에 필요한 안전 규칙은 건드리지 않는다.

### 검증

```bash
rg -n -C 2 -i "pr-merge-cleanup|merge 후.*정리|merge 후.*cleanup|worktree.*정리|브랜치.*정리" AGENTS.md mydocs/manual/task_workflow_guide.md mydocs/skills/task-final-report/SKILL.md
git diff --check
```

- 검색 결과를 확인해 핵심 파일의 활성 cleanup 인계가 제거됐는지, merge·Issue 상태 확인이 남았는지 수동 검토한다.

### 커밋

```text
Task #132 Stage 1: 핵심 흐름에서 merge 후 cleanup 인계 제거
```

## Stage 2 — 관련 매뉴얼과 obsolete Skill 진입점 정합화

### 산출물

수정:

- `mydocs/manual/git_workflow_guide.md`
- `mydocs/manual/pr_process_guide.md`
- `mydocs/manual/pr_command_guide.md`
- `mydocs/manual/framework_lifecycle_guide.md`
- `mydocs/manual/agent_code_hyperfall_rule_conflict.md`
- `mydocs/manual/document_structure_guide.md`

삭제:

- `mydocs/skills/pr-merge-cleanup/SKILL.md`

신규:

- `mydocs/working/task_132_stage2.md`

### 변경 내용

- Git·PR·lifecycle·문서 구조·충돌 규칙 매뉴얼에서 merge 후 별도 cleanup Skill과 worktree·브랜치 삭제 필수 절차를 제거한다.
- `pr-merge-cleanup`를 core Skill 목록·호출 경로에서 제거하고 진실 원천 파일을 삭제한다.
- 외부 PR 검토 절차의 자체 아카이브·자원 처리와 실행 중 서버·컨테이너·환경 파일 정리는 이번 task의 대상이 아니므로 보존한다.
- 과거 `mydocs/working/`, `mydocs/report/` 기록은 수정하지 않는다.

### 검증

```bash
rg -n -i "pr-merge-cleanup|merge 후.*정리|merge 후.*cleanup|worktree.*정리|브랜치.*정리" AGENTS.md mydocs/manual mydocs/skills
git diff --check
```

- 검색 결과에서 활성 문서와 Skill만 판정하고, 외부 PR 전용 절차·실행 수명주기 cleanup·계획/보고 역사 기록은 범위에 맞게 구분한다.
- `mydocs/skills/pr-merge-cleanup/SKILL.md`가 삭제되고 활성 링크가 남지 않았는지 확인한다.

### 커밋

```text
Task #132 Stage 2: 관련 매뉴얼과 obsolete Skill 제거
```

## Stage 3 — 통합 정적 검증과 잔여 문구 보완

### 산출물

수정:

- Stage 1~2 검증에서 확인된 활성 문서의 필요한 보완 파일

신규:

- `mydocs/working/task_132_stage3.md`

### 변경 내용

- 활성 운영 문서의 단계 순서, Skill 호출 목록, 삭제된 Skill 경로, merge 완료·Issue 자동 종료 확인 책임을 교차 대조한다.
- Stage 1~2에서 놓친 활성 모순 문구가 있을 때만 최소 보완하고, 범위 밖 역사 기록은 수정하지 않는다.
- 최종 보고와 PR 게시에 필요한 clean 상태와 변경 범위를 확정한다.

### 검증

```bash
rg -n -i "pr-merge-cleanup|merge 후.*정리|merge 후.*cleanup|worktree.*정리|브랜치.*정리" AGENTS.md README.md mydocs/manual mydocs/skills
rg -n -i "MERGED|mergeCommit|closingIssuesReferences|CLOSED|Closes #" AGENTS.md mydocs/manual mydocs/skills/task-final-report/SKILL.md
git diff --check
git status --short
```

- 활성 파일에 남은 cleanup 관련 표현은 실행 수명주기나 역사 기록이 아닌지 수동 판정한다.
- PR 게시 전 작업 트리가 clean이고 merge 완료·Issue 자동 종료 확인 규칙이 유지됐는지 확인한다.

### 커밋

```text
Task #132 Stage 3: Hyper-Waterfall 정리 단계 제거 정합성 검증
```

## 검증

- 각 Stage 검증 명령은 단계 보고서 작성 전에 실행한다.
- 실패한 검증은 단계 완료로 처리하지 않는다.
- 삭제된 Skill의 파생 복사본이 작업 디렉터리에 보이더라도 저장소 추적 대상인 `mydocs/skills/`와 구분한다.
- 계획 변경이 필요하면 구현계획서를 먼저 갱신하고 작업지시자 승인을 받는다.
- 문서 위치가 수행계획서 판단과 달라지면 구현 전에 수행계획서 또는 구현계획서를 갱신하고 작업지시자 승인을 받는다.

## 커밋

- 각 Stage 커밋은 해당 Stage 소스 변경과 `mydocs/working/task_132_stage{N}.md`를 함께 묶는다.
- 커밋 메시지는 `Task #132 Stage {N}: {핵심 내용 요약}` 형식을 따른다.
- 최종 보고서와 PR 게시 산출물은 모든 Stage 완료 후 `task-final-report` 절차에서 처리한다.

## 단계 의존성

- Stage 2는 Stage 1의 소스 변경·검증·보고서 커밋 후 진행한다.
- Stage 3은 Stage 2의 소스 변경·검증·보고서 커밋 후 진행한다.
- 최종 보고서·PR 게시 단계는 Stage 3의 검증과 보고서가 완료된 뒤 진행한다.
- PR merge는 작업지시자의 별도 명시 승인을 받은 뒤에만 수행하며, 이번 승인 범위에는 포함하지 않는다.

## 위험과 대응

- **활성 문서와 역사 기록 혼재**: `rg` 결과의 과거 보고서·계획서를 활성 규칙으로 오판하지 않는다. 대상 경로를 제한하고 각 결과의 책임 경계를 수동 검토한다.
- **안전 cleanup의 과잉 제거**: 실행 중 서버·컨테이너·환경 파일 정리는 merge 후 최종 단계와 별개이므로 관련 문맥을 확인하고 보존한다.
- **삭제 Skill의 잔여 진입점**: `README.md`, `mydocs/manual/`, `mydocs/skills/`의 활성 참조를 교차 검색해 삭제된 Skill 링크를 제거한다.

## 승인 요청 사항

- 수행계획서의 3개 Stage 분할과 Stage별 산출물·검증·커밋 경계 승인
- Stage 1~2에서 핵심·관련 활성 문서와 obsolete Skill을 수정·삭제하고, Stage 3에서 정적 검증·최소 보완을 수행하는 방향 승인
- Stage 3 완료 후 최종 보고서 작성과 PR 게시까지 진행하되, PR merge는 별도 승인 전까지 수행하지 않는 경계 승인
