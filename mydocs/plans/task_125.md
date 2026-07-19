# 수행계획서

GitHub Issue: [#125](https://github.com/kdm1jkm/ttscore/issues/125)

## 목적

Hyper-Waterfall의 작업 브랜치 동기화 정책을 merge 기반으로 고정하고, 에이전트가 저장소 진입 시 `origin/main` 동기화에 rebase를 제안하거나 선택하지 않도록 한다. `git fetch origin` 후 `git merge origin/main`을 작업 브랜치 최신화의 표준으로 명시하고, 작업 브랜치 merge와 최종 PR의 squash merge를 서로 다른 절차로 설명한다.

동일한 정책을 `AGENTS.md`, 관련 운영 매뉴얼, task Skill에 일관되게 반영하고, 이번 회귀의 원인과 재발 방지 기준을 저장소 내부에 기록한다. 활성 문서의 잘못된 동기화 절차를 정적으로 점검할 수 있는 저장소 로컬 검증 절차도 함께 마련한다.

## 배경

Issue #117에서 Hyper-Waterfall 브랜치 동기화 방식을 `origin/main` merge로 통일했지만, Task #121 진행 중 에이전트 진입점에서 정책을 즉시 인식하지 못하고 rebase 가능성을 전제로 응답하는 회귀가 발생했다. 실제 rebase 실행은 없었으나, 이 인식 실패가 반복되면 작업 브랜치 이력 변경과 승인 절차 위반으로 이어질 수 있다.

Issue #108의 squash merge 전환, Issue #117의 `origin/main` merge 정책, 현재 `AGENTS.md`, `mydocs/manual/`, `mydocs/skills/`의 활성 절차를 기준으로 문서 간 진실 원천과 표현을 대조한다. 이번 task는 저장소 운영 문서와 Skill만 다루며 제품 코드, GitHub 저장소 설정, 전역 Skill은 변경하지 않는다.

## 범위

### 포함

- `AGENTS.md`의 에이전트 진입점에 `git fetch origin` 후 `git merge origin/main` 우선 규칙과 rebase 금지 규칙을 명시
- `mydocs/manual/git_workflow_guide.md`, `mydocs/manual/task_workflow_guide.md`의 작업 브랜치 최신화, 최초 게시 전 통합, PR squash merge 설명 정합화
- `mydocs/manual/pr_command_guide.md`를 포함한 활성 매뉴얼의 `rebase` 문구를 절차·금지 예시로 구분해 검토
- `mydocs/skills/task-start/SKILL.md`, `mydocs/skills/task-final-report/SKILL.md`의 사전 점검과 `origin/main` merge 순서 보강
- 활성 문서에서 `git rebase origin/main` 등 잘못된 표준 절차가 남아 있지 않은지 확인하는 저장소 로컬 검증 명령 또는 최소 검증 스크립트 추가
- 이번 사건의 증상, 원인, 해결, 재발 방지를 `mydocs/troubleshootings/`에 기록

### 제외

- 제품 소스, UI, API, 데이터 모델, 제품 테스트 기능 변경
- 기존 브랜치 이력 재작성 또는 rebase 실행
- GitHub branch protection, merge 설정, Issue 상태 변경
- PR의 최종 squash merge 정책 자체 변경
- 전역·userspace Skill 설치 또는 수정
- 과거 단계 보고서와 작업 기록의 일괄 수정

## 설계 방향

- `origin/main` 동기화의 단일 표준은 `git fetch origin` 직후 최신 `origin/main`을 확인하고 `git merge origin/main`을 수행하는 절차로 한다. 새 작업 브랜치 생성과 진행 중 브랜치 최신화 모두 이 원칙을 따른다.
- 작업 브랜치에 `origin/main`을 merge하는 절차와, 검토 승인된 PR head를 `gh pr merge --squash --match-head-commit`으로 `main`에 반영하는 절차를 별도 용어와 단계로 설명한다.
- `rebase`라는 단어가 금지 예시나 잘못된 절차 탐지 규칙에 필요한 경우에는 허용되는 문맥을 명시하고, 표준 동기화 명령으로 오해될 수 있는 긍정 문구는 제거한다.
- 저장소 로컬 검증은 기존 `rg` 기반 문서 점검을 우선 활용한다. 반복 실행성과 오탐 방지에 이점이 있을 때만 저장소 관례에 맞는 최소 검증 스크립트를 추가하며, 과거 기록이나 금지 예시를 활성 절차로 잘못 판정하지 않도록 대상 파일과 검사 규칙을 제한한다.
- 재발 방지 문서는 `mydocs/troubleshootings/`에 두며, 제품 사용자·기여자용 공식 문서 루트에는 추가하지 않는다.

## 문서 위치 판단

이번 task는 제품·사용자·기여자·외부 통합·API·아키텍처·로드맵 문서를 변경하지 않는다. 에이전트 진입점은 저장소 루트의 `AGENTS.md`, 운영 절차는 `mydocs/manual/`, Skill의 진실 원천은 `mydocs/skills/`, 사건 재발 방지 기록은 `mydocs/troubleshootings/`에 둔다.

| 파일 | 분류 | 대상 독자 | 선택 위치 | 대안 위치 | 선택 이유 |
|---|---|---|---|---|---|
| `AGENTS.md` | 저장소 에이전트 운영 규칙 | Codex·Claude Code·작업자 | 저장소 루트 | `mydocs/manual/` | 모든 에이전트가 작업 전에 읽는 진입점이다. |
| `mydocs/manual/*.md` | 운영 매뉴얼 | 작업자·에이전트 | `mydocs/manual/` | 공식 문서 루트 | 반복 작업의 브랜치·검증 절차를 정의하는 진실 원천이다. |
| `mydocs/skills/*/SKILL.md` | Agent Skill | Codex·Claude Code·작업자 | `mydocs/skills/` | 공식 문서 루트 | task 시작과 최종 보고 절차가 실행되는 원본이다. |
| `mydocs/troubleshootings/task_125_merge_sync_policy.md` | 재발 방지 작업 기록 | 내부 작업자·다음 세션 AI | `mydocs/troubleshootings/` | `mydocs/manual/` | 사건의 원인·해결·검증 맥락을 장기 운영 규칙과 분리해 기록한다. |

## 예상 변경 파일

신규:

- `mydocs/plans/task_125.md`
- `mydocs/troubleshootings/task_125_merge_sync_policy.md`
- `mydocs/working/task_125_stage1.md`
- `mydocs/working/task_125_stage2.md`
- `mydocs/working/task_125_stage3.md`
- `mydocs/report/task_125_report.md`
- 저장소 로컬 검증 스크립트를 추가하기로 승인하는 경우 해당 `scripts/` 파일

수정:

- `AGENTS.md`
- `mydocs/manual/git_workflow_guide.md`
- `mydocs/manual/task_workflow_guide.md`
- `mydocs/manual/pr_command_guide.md` (검토 결과 활성 절차 정합화가 필요한 경우에만)
- `mydocs/skills/task-start/SKILL.md`
- `mydocs/skills/task-final-report/SKILL.md`

이번 task 산출물:

- 수행계획서와 구현계획서
- 단계별 완료보고서 3개
- 최종 결과보고서
- 승인된 문서·Skill 변경과 로컬 정책 검증 결과

## 잠정 단계

- **Stage 1 — 정책 진입점과 Skill 정합화**
  - `AGENTS.md`, `task-start`, `task-final-report`의 동기화 순서와 rebase 금지 문구를 대조하고 승인된 정책으로 보강한다.
  - 새 작업 브랜치 기준점, 진행 중 브랜치 최신화, 최초 게시 전 merge, 최종 PR squash merge의 경계를 확인한다.
- **Stage 2 — 운영 매뉴얼과 재발 방지 기록 정합화**
  - `git_workflow_guide.md`, `task_workflow_guide.md`, 필요 시 `pr_command_guide.md`의 활성 절차를 같은 표현으로 맞춘다.
  - Task #121 회귀의 증상·원인·해결·재발 방지를 `mydocs/troubleshootings/`에 기록한다.
- **Stage 3 — 로컬 정책 검증과 인계**
  - 대상 파일의 `origin/main`, `merge`, `rebase` 문맥을 교차 점검하고, 반복 가능한 검증 명령 또는 최소 검증 스크립트를 확정한다.
  - 수용 기준별 검증, 오탐 가능성, 변경 범위를 확인한 뒤 단계·최종 보고서에 결과를 남긴다.

## 검증 계획

### 단계별 검증

- Stage 1
  - `rg -n -i "git rebase origin/main|git pull --rebase|rebase.*origin/main|origin/main.*rebase" AGENTS.md mydocs/skills mydocs/manual`
  - `git diff --check`
  - 진입점과 Skill에서 `git fetch origin` 후 `git merge origin/main`이 표준 절차로 읽히는지 수동 대조한다.
- Stage 2
  - `rg -n -i "origin/main|git fetch origin|git merge origin/main|rebase|squash" AGENTS.md mydocs/manual mydocs/skills`
  - 활성 절차의 rebase 문구가 금지·탐지 예시인지 실제 표준 명령인지 수동 판정한다.
  - troubleshooting 문서가 증상·재현 조건·원인·해결·재발 방지·검증·참고 섹션을 갖추었는지 확인한다.
- Stage 3
  - 확정한 로컬 정책 검증 명령 또는 스크립트를 실행한다.
  - `git diff --check`
  - `git status --short`로 의도한 문서·검증 산출물 외 변경이 없는지 확인한다.

### 통합 검증

- `AGENTS.md`, 활성 매뉴얼, 관련 Skill에 `origin/main` 동기화 표준이 merge 기반으로 일관되게 표현된다.
- 활성 절차에 `git rebase origin/main` 또는 rebase 기반 `origin/main` 동기화가 남아 있지 않으며, 금지 예시·검출 규칙은 표준 절차로 오인되지 않는다.
- 작업 브랜치 최신화 merge와 최종 PR squash merge의 차이가 문서 간 동일하게 설명된다.
- Issue #125의 수용 기준별 근거와 로컬 정책 검증 결과가 최종 보고서에 기록된다.
- 이 task는 제품 코드를 변경하지 않으므로 Next.js 서버 검증은 해당 없음이다. 서버 검증이 추가로 필요해질 경우 Issue 번호 기준 포트 `10125`를 사용한다.
- `git status --short`가 PR 준비 전 빈 출력이다.
- `git diff --check`가 경고 없이 통과한다.

## 리스크

- **금지 예시의 정적 탐지 오탐**: 문서가 `rebase`를 잘못된 예시로 언급할 수 있어 단순 키워드 부재 검사는 오탐을 낼 수 있다. 대상 파일과 문맥을 제한하고 수동 대조를 병행한다.
- **활성 문서 범위 누락**: `mydocs/manual/`과 `mydocs/skills/`에 숨은 동기화 절차가 남을 수 있다. 전체 대상 경로를 `rg`로 검색한 뒤 예외 문맥을 분류한다.
- **규칙 진실 원천의 불일치**: `AGENTS.md`, 매뉴얼, Skill이 일부만 수정되면 회귀가 재발할 수 있다. Stage 3 통합 검증에서 동일한 명령 순서와 승인 경계를 교차 확인한다.
- **검증 스크립트의 과도한 범위**: 스크립트가 과거 기록이나 금지 예시까지 활성 절차로 판정할 수 있다. 기존 `rg` 검증으로 충분한지 먼저 판단하고, 추가 시 검사 대상과 허용 문맥을 최소화한다.

## 승인 요청 사항

- Issue #125 범위에 따라 `AGENTS.md`, 관련 `mydocs/manual/`, `task-start`·`task-final-report` Skill을 정합화하는 범위를 승인해 주십시오.
- `git fetch origin` 후 `git merge origin/main`을 동기화 표준으로 하고, rebase 기반 동기화와 이력 재작성은 사용하지 않는 설계 방향을 승인해 주십시오.
- 작업 브랜치 merge와 최종 PR squash merge를 분리해 문서화하고, Task #121 회귀를 `mydocs/troubleshootings/`에 기록하는 방향을 승인해 주십시오.
- `rg` 기반 검증을 우선하되, 필요성이 확인될 때만 최소 검증 스크립트를 추가하는 범위를 승인해 주십시오.

승인되면 `task_125_impl.md`에서 단계별 산출물, 검증 명령, 커밋 메시지를 구체화한다.
