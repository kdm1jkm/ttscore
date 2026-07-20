# Task #138 수행계획서

GitHub Issue: [#138](https://github.com/kdm1jkm/ttscore/issues/138)

## 목적

Hyper-Waterfall의 작업 브랜치 최신화와 최종 PR 병합 정책을 새 기준으로 전환한다. Task branch에서는 rebase와 squash를 사용하지 않고, `origin/main` merge도 사용자의 명시 요청이 있거나 진행이 불가능한 경우에만 수행하도록 제한한다.

최종 PR을 `main`에 반영할 때는 squash merge가 아니라 merge commit 방식을 표준으로 문서화한다. 활성 운영 문서와 Skill 사이에 상충 지침이 없도록 정리해 다음 task부터 동일한 정책을 따르게 한다.

## 배경

기존 작업에서는 `origin/main` 동기화 방식을 rebase에서 merge로 전환하고, 에이전트가 해당 기준을 놓치지 않도록 진입점 문서를 보강했다. 이번 task는 그 기준을 한 단계 더 좁혀 작업 브랜치 중간 최신화를 예외 상황으로 제한하고, 최종 PR 병합 방식을 merge commit으로 바꾸려는 작업지시자 요청에서 시작됐다.

관련 선행 이슈는 닫힌 [#117](https://github.com/kdm1jkm/ttscore/issues/117), [#125](https://github.com/kdm1jkm/ttscore/issues/125)다. 두 이슈는 merge 기반 동기화와 rebase 인식 회귀 방지를 다뤘지만, 최종 PR squash 정책을 merge commit으로 전환하지는 않았다.

## 범위

### 포함

- `AGENTS.md`의 Hyper-Waterfall 핵심 Git 규칙 갱신
- `mydocs/skills/task-start/SKILL.md`의 작업 브랜치 생성·최신화 원칙 검토 및 수정
- `mydocs/skills/task-final-report/SKILL.md`의 최종 PR 게시·병합 절차를 merge commit 기준으로 수정
- `mydocs/manual/task_workflow_guide.md`, `mydocs/manual/git_workflow_guide.md`, `mydocs/manual/pr_command_guide.md`, `mydocs/manual/pr_process_guide.md`의 관련 절차 정합화
- 활성 문서에서 `rebase`, `squash`, `merge origin/main`, `gh pr merge`, `--merge`, `--squash` 문맥 교차 검증

### 제외

- 제품 소스와 테스트 코드 변경
- 과거 `mydocs/working/`, `mydocs/plans/`, 완료된 보고서 기록의 일괄 수정
- GitHub branch protection 또는 저장소 설정 변경
- 기존 PR·브랜치 이력 재작성
- 외부 기여자 PR 검토 절차의 별도 정책 변경

## 설계 방향

- 작업 브랜치 정책은 "재작성 없음"과 "불필요한 중간 통합 없음"을 기준으로 정리한다.
- `git merge origin/main`은 일반 최신화 단계가 아니라 사용자의 요청 또는 진행 불가능 상황의 예외 복구 절차로 둔다.
- 최종 PR 병합 명령은 `gh pr merge {PR번호} --merge`를 표준으로 삼고, squash/rebase merge는 내부 task PR의 표준 경로에서 제외한다.
- 기존 승인 head SHA, 검증 결과, clean working tree 확인과 Issue 자동 종료 확인 같은 안전 경계는 유지한다.
- 문서 변경은 활성 운영 문서와 Skill에만 적용하고, 역사적 작업 기록은 보존한다.

## 문서 위치 판단

이번 task는 제품 문서가 아니라 Hyper-Waterfall 운영 절차와 에이전트 Skill을 바꾸는 작업이다. 따라서 공식 문서 루트가 아니라 `AGENTS.md`, `mydocs/manual/`, `mydocs/skills/`를 사용한다.

| 파일 | 분류 | 대상 독자 | 선택 위치 | 대안 위치 | 선택 이유 |
|---|---|---|---|---|---|
| `AGENTS.md` | 운영 규칙 | 에이전트 | `AGENTS.md` | `mydocs/manual/` | 세션 진입 시 즉시 적용되어야 하는 핵심 규칙이다. |
| `mydocs/skills/task-start/SKILL.md` | Agent Skill | 에이전트 | `mydocs/skills/` | `.agents/skills/`, `.claude/skills/` | Skill 진실 원천은 `mydocs/skills`이며 양쪽 링크가 이를 가리킨다. |
| `mydocs/skills/task-final-report/SKILL.md` | Agent Skill | 에이전트 | `mydocs/skills/` | `.agents/skills/`, `.claude/skills/` | 최종 PR 절차의 실행 기준을 직접 정의하는 Skill이다. |
| `mydocs/manual/*.md` | 운영 매뉴얼 | 내부 작업자·에이전트 | `mydocs/manual/` | 공식 문서 루트 | 반복 적용되는 Hyper-Waterfall 절차 기준이므로 manual에 둔다. |

## 예상 변경 파일

신규:

- `mydocs/plans/task_138.md`
- `mydocs/plans/task_138_impl.md`
- `mydocs/working/task_138_stage1.md`
- `mydocs/working/task_138_stage2.md`
- `mydocs/working/task_138_stage3.md`
- `mydocs/report/task_138_report.md`

수정:

- `AGENTS.md`
- `mydocs/skills/task-start/SKILL.md`
- `mydocs/skills/task-final-report/SKILL.md`
- `mydocs/manual/task_workflow_guide.md`
- `mydocs/manual/git_workflow_guide.md`
- `mydocs/manual/pr_command_guide.md`
- `mydocs/manual/pr_process_guide.md`

이번 task 산출물:

- `mydocs/plans/task_138.md`
- `mydocs/plans/task_138_impl.md`
- `mydocs/working/task_138_stage{N}.md`
- `mydocs/report/task_138_report.md`

## 잠정 단계

- **Stage 1 — 진입점과 Skill 정책 전환**
  - `AGENTS.md`, `task-start`, `task-final-report`의 작업 브랜치 최신화와 최종 PR 병합 기준을 새 정책으로 수정한다.
  - Skill 명령 순서, 승인 경계, 금지 명령을 검증한다.
- **Stage 2 — 운영 매뉴얼 정합화**
  - task, git, PR 명령, PR 처리 매뉴얼을 Stage 1 기준과 맞춘다.
  - 문서 사이의 squash/rebase/merge commit 용어 충돌을 제거한다.
- **Stage 3 — 통합 검증과 보고**
  - 활성 운영 문서 전체를 검색해 표준 경로와 예외 경로를 분류한다.
  - 단계 보고서와 최종 보고서를 작성하고 PR 직전 상태까지 검증한다.

## 검증 계획

### 단계별 검증

- Stage 1
  - `git grep -n -i -E "rebase|squash|merge origin/main|gh pr merge|--merge|--squash" -- AGENTS.md mydocs/skills/task-start/SKILL.md mydocs/skills/task-final-report/SKILL.md`
  - 변경된 Skill의 명령 순서와 승인 경계 수동 검토
- Stage 2
  - `git grep -n -i -E "rebase|squash|merge origin/main|gh pr merge|--merge|--squash" -- mydocs/manual/task_workflow_guide.md mydocs/manual/git_workflow_guide.md mydocs/manual/pr_command_guide.md mydocs/manual/pr_process_guide.md`
  - 매뉴얼 간 표준 경로와 예외 경로 수동 대조
- Stage 3
  - `pnpm verify:git-policy`를 현재 정책과 맞게 갱신한 뒤 실행하거나, 스크립트 범위가 맞지 않으면 결과 한계를 보고한다.
  - `git grep -n -i -E "git rebase origin/main|git pull --rebase|gh pr merge .*--squash|gh pr merge .*--rebase|git merge origin/main" -- AGENTS.md mydocs/skills mydocs/manual`

### 통합 검증

- 활성 문서에 task branch 표준 절차로 `git rebase origin/main` 또는 squash 지시가 남지 않는다.
- `git merge origin/main`은 사용자 요청 또는 진행 불가능 상황의 예외로만 설명된다.
- 최종 PR 병합 절차가 `gh pr merge --merge` 기반 merge commit 방식으로 설명된다.
- `git status --short`가 PR 준비 전 빈 출력이다.
- `git diff --check`가 경고 없이 통과한다.

## 리스크

- **기존 검증 스크립트와 정책 불일치**: `verify:git-policy`가 이전 merge/squash 기준을 전제로 할 수 있다. 활성 정책과 충돌하면 같은 task에서 스크립트를 함께 갱신하거나, 갱신 범위를 단계 보고서에 명확히 기록한다.
- **역사적 기록 검색 노이즈**: 과거 `mydocs/working/` 기록에는 rebase/squash 용어가 남아 있다. 검증은 활성 운영 문서와 Skill을 기준으로 수행하고 과거 기록은 보존한다.
- **최종 병합 정책 혼동**: 작업 브랜치 예외 merge와 최종 PR merge commit을 같은 의미로 오해할 수 있다. 문서에서 두 개념을 분리해 설명한다.

## 승인 요청 사항

- 작업 브랜치에서 rebase/squash를 사용하지 않고, `merge origin/main`은 사용자 요청 또는 진행 불가능 상황에만 수행하는 정책으로 전환한다.
- 최종 PR 병합은 squash merge가 아니라 merge commit 방식으로 전환한다.
- 제품 소스와 과거 작업 기록은 수정하지 않고 활성 운영 문서와 Skill만 정리한다.

작업지시자가 이 스레드에서 PR 직전까지 진행을 승인했으므로, 이 수행계획서 커밋 후 구현계획서와 단계 작업을 이어서 진행한다.
