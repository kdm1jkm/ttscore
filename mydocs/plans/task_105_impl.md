# 구현계획서 — Task #105 PR merge 시 연결된 Issue 자동 종료로 타스크 정리 절차 표준화

수행계획서: [`task_105.md`](task_105.md)
GitHub Issue: [#105](https://github.com/kdm1jkm/ttscore/issues/105)

## 단계 개요

| Stage | 제목 | 주요 산출 | 검증 |
|---|---|---|---|
| 1 | PR 생성 시 Issue 자동 종료 연결 고정 | `.github/pull_request_template.md`, `mydocs/manual/{internal_pr,pr_command}_guide.md`, `mydocs/skills/task-final-report/SKILL.md` | `Closes #N` 필수 규칙과 `closingIssuesReferences` 검증 명령 교차 확인 |
| 2 | merge 후 cleanup의 수동 close 제거 | `AGENTS.md`, `mydocs/manual/{agent_code_hyperfall_rule_conflict,task_workflow}_guide.md`, `mydocs/skills/pr-merge-cleanup/SKILL.md` | 직접 close 명령 제거, 자동 종료 상태 검증·미종료 보고 절차 확인 |
| 3 | PR entrypoint와 전체 문서 일관성 검증 | `mydocs/manual/pr_process_guide.md` 및 `mydocs/working/task_105_stage3.md` | 잔여 close 문구·누락된 연결 규칙 검색, Markdown diff 검증 |

## 문서 위치 확인

수행계획서의 문서 위치 판단과 Stage 산출물 경로가 일치한다. 제품 공식 문서는 변경하지 않고, 하이퍼-워터폴 운영 매뉴얼은 `mydocs/manual/`, 실행 절차는 `mydocs/skills/`, GitHub PR 입력 형식은 `.github/pull_request_template.md`에 둔다.

| 파일 | 수행계획서상 선택 위치 | Stage 산출물 경로 | 일치 여부 | 비고 |
|---|---|---|---|---|
| PR 입력 형식 | `.github/` | `.github/pull_request_template.md` | OK | GitHub 플랫폼 템플릿의 대상 Issue 연결 규칙을 갱신한다. |
| PR·task 운영 매뉴얼 | `mydocs/manual/` | `mydocs/manual/internal_pr_guide.md`, `mydocs/manual/pr_command_guide.md`, `mydocs/manual/task_workflow_guide.md`, `mydocs/manual/pr_process_guide.md` | OK | 기존 하이퍼-워터폴 매뉴얼 위치를 유지한다. |
| 에이전트 운영 규칙 | 저장소 루트·`mydocs/manual/` | `AGENTS.md`, `mydocs/manual/agent_code_hyperfall_rule_conflict.md` | OK | 강제 요약 규칙과 충돌 해소 매뉴얼을 함께 맞춘다. |
| 실행 절차 | `mydocs/skills/` | `mydocs/skills/task-final-report/SKILL.md`, `mydocs/skills/pr-merge-cleanup/SKILL.md` | OK | PR 생성·merge 후 cleanup 실행 절차를 갱신한다. |

## Stage 1 — PR 생성 시 Issue 자동 종료 연결 고정

### 산출물

신규:

- `mydocs/working/task_105_stage1.md`

수정:

- `.github/pull_request_template.md`
- `mydocs/manual/internal_pr_guide.md`
- `mydocs/manual/pr_command_guide.md`
- `mydocs/skills/task-final-report/SKILL.md`

### 변경 내용

- PR 본문에 대상 task Issue를 `Closes #N` 형식으로 명시하는 `추적` 규칙을 추가한다.
- `관련 이슈`는 선행·후속·Epic·참고 이슈용으로 유지하고, 대상 Issue는 자동 종료 키워드로만 연결한다.
- `task-final-report`의 `gh pr create` 절차에 `Closes #N` 포함 조건과 생성 후 `gh pr view {PR번호} --json closingIssuesReferences` 검증을 추가한다.
- `pr_command_guide`와 내부 PR 가이드에 PR 생성 전 본문 확인, 대상 Issue 단일 연결, 연결 누락 시 merge 중단 기준을 반영한다.

### 검증

```bash
gh pr view --help
rg -n -i "Closes #|closingIssuesReferences|대상 Issue|대상 타스크|관련 이슈" .github/pull_request_template.md mydocs/manual/internal_pr_guide.md mydocs/manual/pr_command_guide.md mydocs/skills/task-final-report/SKILL.md
git diff --check
```

### 커밋

```text
Task #105 Stage 1: PR 생성 시 Issue 자동 종료 연결 고정
```

## Stage 2 — merge 후 cleanup의 수동 close 제거

### 산출물

- `mydocs/working/task_105_stage2.md`
- `AGENTS.md`
- `mydocs/manual/agent_code_hyperfall_rule_conflict.md`
- `mydocs/manual/task_workflow_guide.md`
- `mydocs/skills/pr-merge-cleanup/SKILL.md`

### 변경 내용

- `pr-merge-cleanup` 사전 조건에서 수동 Issue close 승인을 제거하고, PR merge 및 자동 종료 결과 확인을 사전 조건으로 둔다.
- cleanup 절차에서 `gh issue close` 단계를 삭제한다. PR `MERGED`, `mergeCommit`, `closingIssuesReferences`, 대상 Issue `CLOSED` 상태를 확인하고, 자동 종료되지 않으면 직접 조작하지 않고 보고한다.
- `task_workflow_guide`의 타스크 완료 규칙과 merge 후 cleanup 설명을 PR 본문 자동 종료 연결과 상태 검증 중심으로 바꾼다.
- `AGENTS.md`와 충돌 규칙 매뉴얼의 Issue close 허용 문구를 자동 종료 원칙으로 교체한다.

### 검증

```bash
rg -n -i "gh issue close|수동 close|이슈 close|이슈 종료|자동 종료|closingIssuesReferences|MERGED" AGENTS.md mydocs/manual/agent_code_hyperfall_rule_conflict.md mydocs/manual/task_workflow_guide.md mydocs/skills/pr-merge-cleanup/SKILL.md
git diff --check
```

### 커밋

```text
Task #105 Stage 2: merge 후 cleanup의 수동 Issue close 제거
```

## Stage 3 — PR entrypoint와 전체 문서 일관성 검증

### 산출물

- `mydocs/working/task_105_stage3.md`
- `mydocs/manual/pr_process_guide.md`

### 변경 내용

- PR 처리 entrypoint에 대상 Issue 자동 종료 연결과 merge 후 자동 종료 검증 원칙을 명시한다.
- `AGENTS.md`, `mydocs/manual/`, `mydocs/skills/`, `.github/`의 직접 close 명령, 수동 close 허용 문구, 선택적 연결 표현을 전체 검색한다.
- 대상 Issue 자동 종료 키워드, PR 생성 후 연결 검증, cleanup 후 Issue 상태 검증이 각 절차에서 같은 용어와 순서를 사용하는지 교차 검토한다.
- Stage 3 완료보고서에 검색 범위, 잔여 결과, `git diff --check`, `git status --short` 결과를 기록한다.

### 검증

```bash
rg -n -i "gh issue close|Closes #|closingIssuesReferences|수동 close|이슈 close|자동 종료|관련 이슈|대상 타스크" AGENTS.md mydocs/manual mydocs/skills .github/pull_request_template.md
git diff --check
git status --short
```

### 커밋

```text
Task #105 Stage 3: PR-issue 자동 종료 규칙 전체 일관성 검증
```

## 검증

- 각 Stage 검증 명령은 단계 보고서 작성 전에 실행한다.
- `gh pr view --help`로 문서화한 PR 조회 필드가 현재 CLI에서 지원되는지 확인한다. 실제 PR 생성·merge는 이 task의 검증 범위가 아니다.
- 제품 소스와 런타임 동작을 변경하지 않는 운영 문서 task이므로 Next.js 서버 포트 `10105`는 사용하지 않는다.
- 실패한 검증은 단계 완료로 처리하지 않는다.
- 계획 변경이나 Stage 범위 확장이 필요하면 구현계획서를 먼저 갱신하고 작업지시자 승인을 받는다.

## 커밋

- 각 Stage 커밋은 해당 문서 변경과 `mydocs/working/task_105_stage{N}.md`를 함께 묶는다.
- 커밋 메시지는 `Task #105 Stage {N}: {핵심 내용 요약}` 형식을 따른다.
- 최종 보고서는 `task-final-report` 절차에서 별도 커밋한다. 현재 저장소 기준에서는 오늘할일 파일을 생성·갱신하지 않는다.

## 단계 의존성

- Stage 2는 Stage 1의 PR 생성·연결 검증 규칙 확정과 단계 보고서 승인 후 진행한다.
- Stage 3은 Stage 2의 cleanup 규칙 변경과 단계 보고서 승인 후 진행한다.
- 최종 보고·PR 준비는 Stage 3 보고서 승인 후 `task-final-report` 절차로 전환한다.

## 위험과 대응

- **CLI 필드 차이**: 설치된 `gh` 버전이 `closingIssuesReferences`를 노출하지 않을 수 있다. Stage 1에서 `gh pr view --help`와 실제 조회 지원 여부를 확인하고, 지원되지 않으면 동등한 GitHub CLI 조회 방법을 계획 변경 승인 후 채택한다.
- **PR 본문 누락**: 자동 종료 키워드가 빠지면 merge 후 Issue가 열려 있을 수 있다. PR 생성 직후 연결 검증이 실패하면 merge 단계로 진행하지 않는다.
- **문서 잔존 규칙**: 직접 close 문구가 다른 매뉴얼에 남을 수 있다. Stage 3 전체 범위 검색을 완료 조건으로 둔다.

## 승인 요청 사항

- Stage 1~3 분할과 산출물 범위
- PR 본문 `Closes #N` 및 `closingIssuesReferences` 검증 계약
- merge 후 `gh issue close`를 실행하지 않고 자동 종료 상태만 검증하는 cleanup 계약
- 문서 변경 커밋 메시지와 단계별 승인 게이트
