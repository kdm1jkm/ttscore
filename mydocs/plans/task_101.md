# 수행계획서 — Task #101 PR squash merge 정책과 커밋 메시지 규칙 정리

GitHub Issue: [#101](https://github.com/kdm1jkm/ttscore/issues/101)

## 목적

하이퍼-워터폴의 내부 task PR과 release PR 반영 방식을 merge commit에서 squash merge로 전환한다. 단계 커밋, 연결 PR, 작업계획서·단계 보고서·최종 보고서에 세부 흔적이 남는 현재 추적성을 유지하면서 `main` 이력을 작업 단위 중심으로 간결하게 만든다.

또한 squash commit 제목과 본문을 명시적으로 작성하는 규칙을 추가한다. 제목은 Conventional Commit 형식을 따르면서 task/PR 식별자와 압축된 task 제목을 담고, 본문은 변경 요약·검증 결과·관련 작업 문서와 PR 연결 정보를 남기도록 한다.

## 배경

현재 [`git_workflow_guide.md`](../manual/git_workflow_guide.md), [`task_workflow_guide.md`](../manual/task_workflow_guide.md), [`pr_command_guide.md`](../manual/pr_command_guide.md), `task-final-report`는 task PR을 `gh pr merge --merge`로 병합하고 squash merge를 금지하도록 안내한다. `release_update_protocol.md`에도 release PR의 merge 명령이 같은 방식으로 남아 있다.

현재 방식은 단계별 커밋 의미를 `main` 이력에 직접 보존하지만, 하이퍼-워터폴의 세부 추적 정보는 이미 PR의 연결 문서와 GitHub 작업 이력에서 확인할 수 있다. 따라서 squash merge를 표준으로 삼되, squash commit 메시지에 작업 식별자와 요약·검증·추적 정보를 남기는 운영 규칙이 필요하다.

## 범위

### 포함

- 내부 task PR과 release PR의 표준 merge 명령을 squash merge로 변경
- `gh pr merge --squash --subject ... --body-file ...` 사용 규칙과 승인·head SHA·검증 확인 절차 정리
- squash commit 제목 규칙 정의
  - Conventional Commit의 `type`을 사용
  - task 번호와 PR 번호를 식별 가능한 형태로 포함
  - task 제목은 간결한 압축 버전으로 작성
- squash commit 본문 규칙 정의
  - 변경 목적과 핵심 변경 요약
  - 실행한 검증과 결과
  - 관련 Issue·PR·계획서·보고서 연결
- squash merge 후 `publish/task{N}` 및 `local/task{N}` cleanup 절차를 squash 이력에 맞게 보정
- 관련 매뉴얼·SKILL·PR 템플릿의 잔여 merge commit/squash 금지 문구 정리
- 문서 간 규칙 일관성 검색 및 Markdown diff 검증

### 제외

- 기존 완료 task의 계획서·단계 보고서·최종 보고서·오늘할일 기록 재작성
- 제품 소스와 런타임 동작 변경
- 외부 기여자 PR 검토 결과 문서의 과거 기록 변경
- 실제 PR merge 또는 기존 브랜치 정리

## 설계 방향

- 상세 작업 이력은 단계 커밋, PR timeline, 연결 Issue, 작업 문서에 보존하고 `main`에는 task 단위 squash commit만 남긴다.
- task PR squash subject의 기본 형식은 `type(#task): {task 제목의 압축 버전} (PR #{pr})`로 확정한다. 예를 들어 Task #101, PR #102는 `docs(#101): squash merge·커밋 규칙 정리 (PR #102)`로 작성한다. `docs`는 변경 유형, `#101`은 task 번호, 설명은 압축된 task 제목, `(PR #102)`는 연결 PR 번호다. Stage·검증 세부사항과 링크는 subject에 넣지 않고 body로 보낸다.
- release PR은 task 번호가 없으므로 `chore(release): vX.Y.Z 릴리즈 (PR #N)`처럼 release scope와 PR 번호를 사용한다.
- squash body는 `요약`, `주요 변경`, `검증`, `추적` 순서의 짧은 구조를 기본으로 하며, 실제 실행한 검증만 기록한다.
- task PR merge 시 승인된 `headRefOid`를 `--match-head-commit`으로 고정하고 subject/body를 명시한다. merge queue·필수 검증 상태가 바뀌면 강행하지 않고 재확인한다.
- squash 결과 commit은 source branch의 커밋을 조상으로 포함하지 않으므로, PR이 `MERGED`이고 승인된 head를 확인한 뒤에만 local branch를 정리한다. 일반 `git branch -d`의 조상 검사를 우회할 필요가 있는 경우는 이 조건과 근거를 문서에 명시한다.

## 문서 위치 판단

이번 task는 제품·사용자·기여자·외부 통합/API/아키텍처 문서가 아니라 하이퍼-워터폴 에이전트 운영 매뉴얼과 SKILL의 merge 정책을 수정한다. 따라서 기존 운영 규칙의 진실 원천인 `mydocs/manual/`, `mydocs/skills/`, GitHub PR 입력 형식인 `.github/pull_request_template.md`를 사용한다. 별도의 제품 공식 문서 루트에는 추가하지 않는다.

| 파일 | 분류 | 대상 독자 | 선택 위치 | 대안 위치 | 선택 이유 |
|---|---|---|---|---|---|
| `mydocs/manual/*.md` | 운영 매뉴얼 | 에이전트·내부 작업자 | `mydocs/manual/` | `docs/` | 하이퍼-워터폴 절차의 기존 진실 원천이므로 유지 |
| `mydocs/skills/task-final-report/SKILL.md` | 에이전트 절차 | Codex·Claude Code | `mydocs/skills/` | `mydocs/manual/` | 최종 보고·PR 게시·merge 시점의 실행 절차이므로 SKILL에 유지 |
| `mydocs/skills/pr-merge-cleanup/SKILL.md` | 에이전트 절차 | Codex·Claude Code | `mydocs/skills/` | `mydocs/manual/` | squash 후 브랜치 정리의 실행 절차이므로 SKILL에 유지 |
| `.github/pull_request_template.md` | GitHub 플랫폼 템플릿 | PR 작성자·리뷰어 | `.github/` | `mydocs/_templates/` | GitHub PR 입력 형식의 진실 원천이므로 유지 |

## 예상 변경 파일

신규:

- `mydocs/plans/task_101.md`
- `mydocs/plans/task_101_impl.md`
- `mydocs/working/task_101_stage{N}.md`
- `mydocs/report/task_101_report.md`

수정:

- `mydocs/manual/git_workflow_guide.md`
- `mydocs/manual/task_workflow_guide.md`
- `mydocs/manual/pr_command_guide.md`
- `mydocs/manual/pr_process_guide.md`
- `mydocs/manual/release_update_protocol.md`
- `mydocs/skills/task-final-report/SKILL.md`
- `mydocs/skills/pr-merge-cleanup/SKILL.md`
- 필요 시 `.github/pull_request_template.md`, `README.md`, `AGENTS.md`

이번 task 산출물:

- `mydocs/orders/20260719.md`
- `mydocs/plans/task_101.md`
- `mydocs/plans/task_101_impl.md`
- `mydocs/working/task_101_stage{N}.md`
- `mydocs/report/task_101_report.md`

## 잠정 단계

- **Stage 1 — 현행 PR merge 규칙과 squash 메시지 계약 확정**
  - 관련 매뉴얼·SKILL·템플릿의 명령과 금지 규칙을 대조한다.
  - `gh pr merge --help`의 subject/body/head 고정 옵션과 squash 후 Git 이력·branch cleanup 동작을 확인한다.
  - Conventional Commit 제목과 body 구조의 최종 예시를 확정한다.
- **Stage 2 — PR merge·cleanup 절차와 문서 규칙 적용**
  - git workflow, task workflow, PR 명령·처리·release 문서의 merge 전략을 갱신한다.
  - `task-final-report`, `pr-merge-cleanup`의 merge·검증·브랜치 정리 절차를 갱신한다.
  - 필요 시 PR 템플릿에 squash subject/body 작성 안내를 추가한다.
- **Stage 3 — 전체 문서 일관성 검증과 최종 정리**
  - 잔여 `merge commit`, `squash 금지`, `--merge` 명령을 의도별로 분류·정리한다.
  - 문서 링크·명령·cleanup 조건을 교차 검토하고 `git diff --check`를 실행한다.
  - 최종 보고서와 PR 본문에 squash commit 규칙 및 검증 결과를 요약한다.

## 검증 계획

### 단계별 검증

- Stage 1
  - `gh pr merge --help`
  - 관련 문서의 `rg` 검색 및 현재 merge 명령·cleanup 조건 대조
  - squash merge 결과 commit과 source branch 조상 관계에 대한 Git 동작 확인
- Stage 2
  - `rg -n -i "squash|merge commit|gh pr merge|merge 전략|branch -d|branch -D" mydocs .github AGENTS.md README.md`
  - 제목·본문 예시가 Conventional Commit 형식과 task/PR 추적 조건을 충족하는지 수동 검토
- Stage 3
  - `git diff --check`
  - `git status --short`
  - 관련 매뉴얼·SKILL·템플릿의 명령과 승인 게이트 상호 검토

### 통합 검증

- task/release PR의 표준 merge 명령이 squash 방식으로 일치한다.
- squash subject/body 규칙에 작업 식별자, 압축 제목, 변경 요약, 검증, 추적 링크가 포함된다.
- merge 승인·head SHA 확인·필수 검증·MERGED 확인·cleanup 순서가 보존된다.
- 문서 수정 후 `git status --short`가 PR 준비 전 빈 출력이다.
- `git diff --check`가 경고 없이 통과한다.

## 리스크

- **squash 후 local branch 삭제 검사 차이**: squash commit은 source branch 커밋의 조상이 아니므로 `git branch -d`가 거부될 수 있다. PR `MERGED`, merge commit, 승인된 head, 원격 branch 상태를 먼저 확인한 뒤 제한된 정리 명령을 사용하고, 거부 시 강제 삭제하지 않고 상태를 보고한다.
- **제목 식별자 과다**: task·PR 번호와 긴 제목을 모두 subject에 넣으면 이력이 길어질 수 있다. 제목은 압축하고 세부 추적 링크와 검증은 body에 둔다.
- **문서 규칙 잔존**: 여러 매뉴얼과 SKILL에 기존 merge commit 규칙이 흩어져 있다. Stage 1의 전수 검색과 Stage 3의 잔여 문구 검토로 불일치를 차단한다.
- **GitHub CLI 옵션 차이**: 환경별 `gh` 버전에 따라 merge 옵션 동작이 다를 수 있다. Stage 1에서 설치된 CLI help를 확인하고 문서 명령을 실제 지원 옵션에 맞춘다.

## 승인 요청 사항

- 내부 task/release PR을 squash merge로 통일하는 방향
- squash subject 기본 형식 `type(#task): {압축된 task 제목} (PR #{pr})` 검토 방향
- squash body의 `요약 / 주요 변경 / 검증 / 추적` 구조
- squash 후 `local/task{N}` cleanup 시 조상 검사 차이를 반영하는 범위
- 위 범위와 3단계 수행계획

승인되면 `task_101_impl.md`에서 단계별 산출물, 검증 명령, 커밋 메시지를 구체화한다.
