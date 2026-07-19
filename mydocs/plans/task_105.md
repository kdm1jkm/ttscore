# 수행계획서

GitHub Issue: [#105](https://github.com/kdm1jkm/ttscore/issues/105)

## 목적

내부 task PR을 생성할 때 대상 Issue와의 자동 종료 연결을 필수화하고, PR merge 후에는 GitHub가 자동 종료한 Issue 상태만 검증하도록 하이퍼-워터폴 정리 절차를 표준화한다. PR과 Issue의 추적 관계를 PR 생성 시점에 고정해 merge 후 수동 Issue close를 제거한다.

## 배경

현재 절차에는 PR 본문 또는 커밋 메시지의 close 키워드를 선택적으로 사용하는 규칙과 merge 후 `gh issue close`를 허용하는 규칙이 함께 있다. 이 구조에서는 PR과 Issue의 연결이 누락될 수 있고, 자동 종료가 되지 않은 경우 cleanup 단계에서 수동 조작이 발생할 수 있다.

Issue #105의 수용 기준에 따라 PR 본문에 `Closes #N` 등 대상 Issue 자동 종료 키워드를 포함하고, PR 생성 후 연결된 Issue를 검증하며, merge 후 자동 종료되지 않은 Issue는 직접 닫지 않고 원인과 후속 조치만 보고하는 흐름으로 관련 규칙을 정렬한다.

## 범위

### 포함

- 내부 task PR 본문에 대상 Issue 자동 종료 키워드를 포함하도록 PR 생성 규칙과 템플릿을 갱신한다.
- PR 생성 후 대상 Issue 연결을 `gh pr view` 결과로 확인하는 절차를 문서화한다.
- `pr-merge-cleanup`에서 `gh issue close`를 제거하고 merge 후 Issue 자동 종료 상태만 검증하도록 변경한다.
- `AGENTS.md`, 하이퍼-워터폴 매뉴얼, 내부 PR 가이드, 관련 Skill의 수동 close 허용 문구를 일관된 규칙으로 정리한다.

### 제외

- GitHub 저장소 설정, 브랜치 보호 규칙, Issue label 체계 변경
- 이미 종료된 Issue나 과거 PR의 상태 변경
- 외부 기여자 PR 검토 절차 변경
- 제품 코드, 사용자 기능, 공식 제품 문서 루트의 변경

## 설계 방향

- 대상 task Issue는 PR 본문의 추적 섹션에 `Closes #N` 형식으로 명시한다. 선행·후속·참고 Issue는 자동 종료 키워드 없이 `관련 이슈`에 분리한다.
- PR 생성 직후 `closingIssuesReferences`를 확인해 대상 Issue가 연결되었는지 검증한다. 연결이 누락되면 merge 절차로 진행하지 않는다.
- cleanup은 PR `MERGED`, `mergeCommit`, 최신 `main`, 브랜치 상태를 확인한 뒤 대상 Issue가 `CLOSED`인지 검증한다. 자동 종료되지 않은 경우 `gh issue close`를 실행하지 않고 상태와 원인을 보고한다.
- 운영 규칙은 장기 규칙을 `AGENTS.md`와 `mydocs/manual/`에, 실행 절차를 `mydocs/skills/`에, GitHub 입력 형식을 `.github/pull_request_template.md`에 둔다.

## 문서 위치 판단

이번 task는 제품·사용자·기여자 대상 공식 제품 문서를 변경하지 않고, 에이전트 운영 규칙과 GitHub PR 입력 형식을 정리한다. 따라서 공식 문서 루트는 선택하지 않으며 기존 운영 문서·Skill·GitHub 템플릿 위치를 유지한다.

| 파일 | 분류 | 대상 독자 | 선택 위치 | 대안 위치 | 선택 이유 |
|---|---|---|---|---|---|
| `AGENTS.md` | 에이전트 운영 규칙 | 코딩 에이전트 | 저장소 루트 | `mydocs/manual/` | 매 턴 강제되는 핵심 규칙이므로 루트에 둔다. |
| `mydocs/manual/*.md` | 운영 매뉴얼 | 내부 작업자·에이전트 | `mydocs/manual/` | `docs/` | 하이퍼-워터폴 실행 규칙의 기존 위치를 유지한다. |
| `mydocs/skills/*/SKILL.md` | 실행 절차 | 에이전트 | `mydocs/skills/` | `docs/` | 호출 시점과 검증을 정의하는 기존 Skill 위치를 유지한다. |
| `.github/pull_request_template.md` | GitHub 플랫폼 템플릿 | PR 작성자·리뷰어 | `.github/` | `mydocs/manual/` | GitHub PR 입력 형식은 플랫폼 경계에 둔다. |

## 예상 변경 파일

신규:

- `mydocs/plans/task_105.md`
- `mydocs/plans/task_105_impl.md`
- `mydocs/working/task_105_stage{N}.md`
- `mydocs/report/task_105_report.md`

수정:

- `AGENTS.md`
- `.github/pull_request_template.md`
- `mydocs/manual/agent_code_hyperfall_rule_conflict.md`
- `mydocs/manual/internal_pr_guide.md`
- `mydocs/manual/pr_command_guide.md`
- `mydocs/manual/task_workflow_guide.md`
- `mydocs/skills/pr-merge-cleanup/SKILL.md`
- `mydocs/skills/task-final-report/SKILL.md`

이번 task 산출물:

- `mydocs/orders/20260719.md`
- `mydocs/plans/task_105.md`
- `mydocs/plans/task_105_impl.md`
- `mydocs/working/task_105_stage{N}.md`
- `mydocs/report/task_105_report.md`

## 잠정 단계

- **Stage 1 — PR 생성 시 Issue 자동 종료 연결 고정**
  - PR 템플릿, 내부 PR 가이드, PR 생성 명령, `task-final-report`에 `Closes #N` 필수 규칙과 생성 후 연결 검증을 반영한다.
  - 대상 Issue와 관련 Issue를 구분하고, `closingIssuesReferences` 확인으로 누락을 검출한다.
- **Stage 2 — merge 후 cleanup의 수동 close 제거**
  - `pr-merge-cleanup`에서 Issue close 명령을 제거하고 자동 종료 상태 검증·미종료 보고 절차로 대체한다.
  - `AGENTS.md`, 하이퍼-워터폴 매뉴얼, 타스크 진행 절차의 상충 문구를 정리한다.
- **Stage 3 — 통합 검증과 최종 산출물 정리**
  - 직접 close 명령과 수동 close 허용 문구를 검색하고, PR 연결·cleanup 흐름의 문서 일관성을 검증한다.
  - 단계 보고서, 최종 보고서, 오늘할일을 갱신하고 PR 준비 상태를 확인한다.

## 검증 계획

### 단계별 검증

- Stage 1
  - `rg -n "Closes #|closingIssuesReferences|대상 타스크" .github mydocs/manual mydocs/skills/task-final-report/SKILL.md`
  - PR 생성 명령과 템플릿에 대상 Issue close 키워드가 포함되고, 연결 검증 명령이 존재하는지 확인한다.
- Stage 2
  - `rg -n "gh issue close|수동 close|이슈 close|이슈 종료" AGENTS.md mydocs/manual mydocs/skills/pr-merge-cleanup/SKILL.md`
  - 직접 close 명령이 제거되고, 자동 종료 검증과 미종료 보고 규칙만 남는지 확인한다.
- Stage 3
  - `git diff --check`
  - `git status --short`
  - 관련 Markdown 파일의 제목·목록·코드 블록 구조와 Issue #105 수용 기준 반영 여부를 확인한다.

### 통합 검증

- 내부 task PR 생성 절차가 PR 본문에 대상 Issue 자동 종료 키워드를 필수로 포함한다.
- PR 생성 후 `closingIssuesReferences`로 대상 Issue 연결을 확인할 수 있다.
- PR merge 후 cleanup이 Issue를 직접 닫지 않고 자동 종료 상태만 검증한다.
- 자동 종료되지 않은 Issue는 수동 조작 없이 원인과 후속 조치를 보고한다.
- `git diff --check`가 경고 없이 통과하고 PR 준비 전 `git status --short`가 빈 출력이다.

## 리스크

- **PR 본문 키워드 누락**: Issue가 merge 후 자동 종료되지 않을 수 있다. PR 생성 직후 `closingIssuesReferences` 확인을 필수화하고 merge 전 중단한다.
- **문서 규칙 불일치**: Skill과 매뉴얼 중 하나에 수동 close가 남을 수 있다. Stage 3에서 전체 범위 검색으로 확인한다.
- **GitHub 자동 종료 조건 의존**: PR이 기본 브랜치에 merge되지 않으면 Issue가 닫히지 않는다. cleanup에서 `MERGED`와 대상 Issue 상태를 함께 확인한다.

## 승인 요청 사항

- PR 본문에 대상 Issue 자동 종료 키워드를 필수화하는 설계
- merge 후 `gh issue close`를 금지하고 자동 종료 상태만 검증하는 cleanup 정책
- 운영 규칙은 `AGENTS.md`·`mydocs/manual/`·`mydocs/skills/`, GitHub 템플릿은 `.github/`에 유지하는 문서 위치
- 위 범위와 3단계 구현·검증 계획

승인되면 `task_105_impl.md`에서 단계별 산출물, 검증 명령, 커밋 메시지를 구체화한다.
