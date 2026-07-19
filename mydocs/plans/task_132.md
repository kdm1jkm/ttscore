# Task #132 수행계획서 — Hyper-Waterfall merge 후 별도 정리 단계 제거

GitHub Issue: [#132](https://github.com/kdm1jkm/ttscore/issues/132)

## 목적

PR의 `MERGED` 상태, squash 결과 `mergeCommit`, 대상 Issue의 GitHub 자동 `CLOSED` 상태를 확인하는 지점에서 내부 Hyper-Waterfall 타스크 절차를 종료한다. merge 완료 후 별도 `pr-merge-cleanup` Skill을 호출하거나 작업 worktree·로컬 브랜치를 제거하는 마지막 단계를 필수로 두지 않는다.

이번 task는 제품 기능이 아니라 Hyper-Waterfall 운영 규칙의 책임 경계를 단순화하는 문서 작업이다. 기존 #105의 Issue 자동 종료 검증과 #124의 cleanup 정책 정합화 결과는 보존하되, 그 뒤에 이어지는 별도 정리 개념과 진입점을 제거한다.

## 배경

현재 `task_workflow_guide`, `task-final-report`, `pr_process_guide`, `AGENTS.md` 등은 PR merge와 대상 Issue 자동 종료 확인 뒤 `pr-merge-cleanup`으로 인계하도록 규정한다. `pr-merge-cleanup`은 worktrunk를 이용해 작업 worktree와 `local/task{N}` 브랜치를 제거한다. 작업 결과와 추적 상태가 이미 확정된 뒤에도 별도 정리 절차를 강제하는 것은 Hyper-Waterfall의 필수 진행 단계로는 과하다.

이번 변경은 merge 완료·Issue 자동 종료 확인을 최종 검증으로 유지하고, 별도 cleanup 단계와 Skill을 활성 절차에서 제거하는 것을 목표로 한다. 테스트·smoke test·로컬 실행 중 임시 컨테이너나 환경 파일을 안전하게 정리하는 운영은 이번 task의 대상이 아니다. 과거 단계·최종 보고서의 역사적 기록도 재작성하지 않는다.

## 범위

### 포함

- `AGENTS.md`에서 merge 후 필수 worktree·브랜치 정리 규칙 제거
- `mydocs/manual/task_workflow_guide.md`에서 마지막 cleanup 단계와 관련 용어 제거
- `mydocs/skills/task-final-report/SKILL.md`에서 merge 완료 후 cleanup 인계 제거
- `mydocs/manual/git_workflow_guide.md`, `pr_process_guide.md`, `pr_command_guide.md`, `framework_lifecycle_guide.md`, `agent_code_hyperfall_rule_conflict.md`, `document_structure_guide.md`의 활성 cleanup 참조 정합화
- Agent Skills 진실 원천인 `mydocs/skills/pr-merge-cleanup/SKILL.md` 삭제 및 활성 진입점 제거
- 활성 문서·Skill 간 merge 완료, Issue 자동 종료, 임시 자원 정리 책임 경계의 정적 대조

### 제외

- 제품 코드, UI, API, 데이터 모델과 GitHub 저장소 설정 변경
- 실제 PR merge, Issue 상태 변경, worktree·브랜치 삭제 실행
- 외부 기여자 PR 검토 절차와 검토 산출물 아카이브 규칙 변경
- `task-register` 자체의 Issue 등록 절차 변경
- 테스트·smoke test·로컬 실행 중 필요한 임시 컨테이너, 네트워크, 환경 파일 정리 정책 변경
- `mydocs/working/`, `mydocs/report/`에 남은 과거 task 기록 재작성

## 설계 방향

- **최종 상태 기준 유지**: `task-final-report`는 PR merge 결과와 대상 Issue의 자동 종료 상태를 확인한 뒤 결과를 보고하고 종료한다. merge 이후의 workspace 정리는 Hyper-Waterfall 필수 단계가 아니다.
- **활성 진입점 제거**: 더 이상 사용하지 않는 `pr-merge-cleanup` Skill은 진실 원천에서 삭제하고, 관련 매뉴얼·Skill 호출 목록도 제거한다. `.agents/skills`와 `.claude/skills`의 생성·복제 산출물은 저장소 진실 원천이 아니므로 직접 수정하지 않는다.
- **안전 절차 보존**: 검증 중 생성된 서버·컨테이너·환경 파일의 정리는 실행 수명주기와 안전성에 필요한 별도 절차다. 이를 merge 후 최종 cleanup 단계와 혼동하지 않도록 관련 문구는 보존한다.
- **역사 보존**: 과거 `working/`, `report/`, `feedback/` 문서는 당시 정책을 기록한 역사적 산출물이므로 검색 결과에 남더라도 재작성하지 않는다. 활성 절차와 역사 기록을 검증에서 구분한다.

## 문서 위치 판단

이번 task는 Hyper-Waterfall 운영 매뉴얼과 Agent Skill만 수정하며 제품·사용자·기여자·외부 통합·API·아키텍처 문서를 생성하거나 수정하지 않는다. 따라서 공식 문서 루트가 아니라 반복 적용되는 운영 기준의 진실 원천인 `mydocs/manual/` 및 `mydocs/skills/`를 사용한다.

| 파일 | 분류 | 대상 독자 | 선택 위치 | 대안 위치 | 선택 이유 |
|---|---|---|---|---|---|
| `AGENTS.md` | 에이전트 규칙 | 에이전트·작업지시자 | `AGENTS.md` | `mydocs/manual/` | 저장소 전역 강제 규칙의 진입점이므로 유지한다. |
| 운영 매뉴얼 변경 파일 | 운영 매뉴얼 | 에이전트·내부 작업자 | `mydocs/manual/` | 공식 문서 루트 | 제품 문서가 아닌 반복 적용되는 Hyper-Waterfall 절차이므로 `mydocs/manual/`이 진실 원천이다. |
| `task-final-report` Skill | Agent Skill | Codex·Claude Code | `mydocs/skills/` | `.agents/skills/`, `.claude/skills/` | Agent Skills의 저장소 진실 원천이며 파생 경로는 직접 수정하지 않는다. |

## 예상 변경 파일

신규:

- `mydocs/plans/task_132.md`

수정:

- `AGENTS.md`
- `mydocs/manual/task_workflow_guide.md`
- `mydocs/manual/git_workflow_guide.md`
- `mydocs/manual/pr_process_guide.md`
- `mydocs/manual/pr_command_guide.md`
- `mydocs/manual/framework_lifecycle_guide.md`
- `mydocs/manual/agent_code_hyperfall_rule_conflict.md`
- `mydocs/manual/document_structure_guide.md`
- `mydocs/skills/task-final-report/SKILL.md`

삭제:

- `mydocs/skills/pr-merge-cleanup/SKILL.md`

이번 task 산출물:

- `mydocs/plans/task_132.md`
- `mydocs/plans/task_132_impl.md`
- `mydocs/working/task_132_stage{N}.md`
- `mydocs/report/task_132_report.md`

## 잠정 단계

- **Stage 1 — 핵심 타스크 흐름과 최종 보고 경계 갱신**
  - `AGENTS.md`, `task_workflow_guide.md`, `task-final-report/SKILL.md`에서 merge 후 cleanup 인계와 필수 worktree·브랜치 정리 규칙을 제거한다.
  - PR merge·Issue 자동 종료 확인이 최종 상태로 남고, 서버·임시 자원 안전 절차가 보존되는지 검토한다.

- **Stage 2 — 관련 매뉴얼과 obsolete Skill 진입점 정합화**
  - Git/PR/lifecycle/문서 구조/충돌 규칙 매뉴얼의 활성 `pr-merge-cleanup` 참조를 갱신하고, `mydocs/skills/pr-merge-cleanup/SKILL.md`를 삭제한다.
  - 역사적 보고서·외부 PR 전용 절차·실행 중 임시 자원 정리 문구를 범위 밖으로 보존한다.

- **Stage 3 — 통합 정적 검증과 최종 결과 기록**
  - 활성 문서와 Skill의 절차·호출 목록·경로를 교차 검토하고 diff 형식과 잔여 참조를 검증한다.
  - 수용 기준별 결과를 단계 보고서와 최종 보고서에 기록하고 PR 준비 상태를 확인한다.

## 검증 계획

### 단계별 검증

- Stage 1
  - `rg -n -C 2 -i "pr-merge-cleanup|merge 후.*정리|merge 후.*cleanup|worktree.*정리|브랜치.*정리" AGENTS.md mydocs/manual/task_workflow_guide.md mydocs/skills/task-final-report/SKILL.md`
  - merge 완료·Issue 자동 종료 확인은 남고, 최종 cleanup 인계는 사라졌는지 수동 검토

- Stage 2
  - `rg -n -i "pr-merge-cleanup|merge 후.*정리|merge 후.*cleanup|worktree.*정리|브랜치.*정리" AGENTS.md mydocs/manual mydocs/skills`
  - 검색 결과를 활성 문서, 외부 PR 전용 절차, 역사적 산출물, 실행 수명주기 cleanup으로 분류
  - `git diff --check`

- Stage 3
  - 관련 매뉴얼의 호출 목록과 `mydocs/skills/` 진실 원천에서 삭제된 Skill의 활성 링크가 없는지 수동 확인
  - `git status --short`와 `git diff --check`
  - 실제 GitHub PR merge나 worktree·브랜치 삭제 없이 문서 정합성만 검증

### 통합 검증

- 내부 Hyper-Waterfall 절차가 PR merge와 대상 Issue 자동 종료 확인 후 종료된다.
- 활성 규칙에 merge 후 별도 cleanup Skill 호출 또는 worktree·브랜치 삭제 필수 단계가 없다.
- 외부 PR 검토 및 실행 중 임시 자원 정리 절차가 의도치 않게 제거되지 않는다.
- `git status --short`가 PR 준비 전 빈 출력이다.
- `git diff --check`가 경고 없이 통과한다.

## 리스크

- **파생 Skill 경로의 잔여 파일**: `.agents/skills`와 `.claude/skills`에 파생 복사본이 남을 수 있다. 저장소에서 추적하는 `mydocs/skills/`만 진실 원천으로 수정하고 파생 경로는 생성 규칙에 맡긴다.
- **cleanup 용어의 문맥 혼동**: 실행 중 임시 자원 정리와 merge 후 최종 단계를 잘못 함께 제거할 수 있다. 활성 절차 검색 후 각 문맥을 수동 판정하고, 실행 수명주기 안전 문구는 보존한다.
- **과거 기록과 활성 규칙의 검색 혼재**: 기존 보고서에는 당시 cleanup 절차가 남아 있을 수 있다. 역사 문서를 재작성하지 않고 검증 결과에서 활성 문서와 구분한다.

## 승인 요청 사항

- 위 범위대로 merge 후 별도 `pr-merge-cleanup` 단계와 Skill을 제거하는 작업을 진행할지 승인
- `MERGED`·`mergeCommit`·대상 Issue `CLOSED` 확인을 최종 타스크 상태로 유지하는 설계 방향 승인
- 실제 PR merge·Issue 변경·worktree·브랜치 삭제는 수행하지 않고 문서만 변경·검증하는 제외 범위 승인

승인되면 `task_132_impl.md`에서 단계별 산출물, 검증 명령, 커밋 메시지를 구체화한다.
