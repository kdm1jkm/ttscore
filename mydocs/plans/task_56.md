# Task #56 수행계획서

GitHub Issue: [#56](https://github.com/kdm1jkm/ttscore/issues/56)

## 목적

최종 PR 게시 직전에 작업 브랜치를 최신 `origin/main`에 rebase하고, 충돌이 있으면 해결과 재검증을 끝낸 뒤에만 `publish/task{N}` 브랜치를 push하도록 하이퍼-워터폴 Git 절차를 명문화한다.

PR 생성과 merge 사이의 승인 경계를 유지하면서, 작업지시자의 명시적 merge 승인 후에는 `gh pr merge --merge`를 사용해 merge commit 방식으로 마무리하고 단계별 커밋 이력을 보존한다. PR 생성 후 다른 PR이 먼저 merge되어 다시 충돌하면 최신 `origin/main`으로 재-rebase하고 충돌 해결·전체 재검증·PR head 갱신·merge 승인 재확인을 반복한다.

## 배경

현재 [`task-final-report`](../skills/task-final-report/SKILL.md)는 최종 커밋 이후 바로 원격 게시 브랜치를 push하고 Open PR을 생성한 뒤 merge 승인을 요청한다. [`git_workflow_guide.md`](../manual/git_workflow_guide.md)는 진행 중인 브랜치의 임의 rebase를 제한하고 필요 시 별도 승인을 요구하지만, 최종 PR 단계에서 승인된 표준 동작으로 수행할 rebase·충돌 해결·재검증·push 순서는 정의하지 않는다.

또한 merge commit 원칙과 `gh pr merge --merge` 예시는 Git 매뉴얼에 있으나, `task-final-report`가 PR 생성 후 실제 merge까지 어떻게 이어지는지는 절차로 연결되어 있지 않다. Issue #56은 이 간극을 해소해 최종 PR 단계의 Git 행동을 일관된 단일 흐름으로 저장한다.

## 범위

### 포함

- `task-final-report`를 PR 게시 전 구간과 merge 승인 후 구간으로 구분한다.
- 최종 커밋 후 `git fetch origin`과 `git rebase origin/main`을 수행하고, 충돌 해결과 통합 검증을 완료한 뒤 push하도록 순서를 고정한다.
- 미해결 충돌, rebase 미완료, 재검증 실패, dirty working tree 상태에서는 push와 PR 생성을 중단하도록 정의한다.
- `local/task{N}`을 원격 `publish/task{N}`으로 push한 뒤 `main` 대상 Open PR을 생성한다.
- PR URL을 보고하고 merge 승인을 기다린 뒤, 명시적 승인과 merge 가능 상태를 확인해 `gh pr merge --merge`로 병합한다.
- PR 생성 후 다른 PR merge로 현재 PR이 다시 충돌하면 최신 `origin/main`에 재-rebase하고, 충돌 해결과 전체 검증 후 `--force-with-lease`로 기존 `publish/task{N}` PR head를 안전하게 갱신한다.
- 재-rebase로 PR head가 바뀌면 새 head SHA와 검증 결과를 보고하고 merge 승인을 다시 확인하며, merge 가능 상태가 될 때까지 같은 절차를 반복한다.
- merge 완료 후 이슈 close와 브랜치 정리는 기존 `pr-merge-cleanup` 절차로 넘긴다.
- 연결된 Git, task, PR 명령 매뉴얼의 설명과 예시를 같은 순서로 맞춘다.

### 제외

- GitHub branch protection 및 저장소 merge 정책 변경
- 기존 PR이나 기존 브랜치 이력의 일괄 재작성
- squash merge 또는 rebase merge 도입
- 작업지시자 승인 없는 self-merge
- 외부 기여자 PR 절차 변경
- merge 후 정리 로직 자체의 변경

## 설계 방향

- 표준 순서를 `최종 커밋 → fetch → rebase origin/main → 충돌 해결 → 통합 재검증 → clean 확인 → publish push → Open PR 생성 → merge 승인 대기 → merge 가능 상태 확인 → merge commit 병합`으로 정의한다.
- rebase 충돌은 해결 후 `git rebase --continue`로 완료하고 전체 검증을 다시 수행한다. 해결이 불완전하거나 의미상 선택이 필요한 충돌은 임의로 게시하지 않고 작업지시자에게 보고한다.
- PR 생성과 merge는 하나의 자동 연속 동작으로 취급하지 않는다. PR URL 전달 후 반드시 작업지시자의 명시적 승인을 받아야 merge 구간으로 진행한다.
- merge 직전 PR 충돌 또는 최신 기준 브랜치 요구가 확인되면 `fetch → rebase → 충돌 해결 → 전체 재검증 → --force-with-lease push → PR 상태 재확인 → merge 승인 재확인` 루프로 돌아간다. 단순히 `origin/main`이 전진했다는 사실만으로 불필요한 이력 재작성을 강제하지 않고, 충돌 또는 병합 정책상 최신화가 필요한 경우에 적용한다.
- PR 생성 후 rebase는 이미 게시된 head 이력을 바꾸므로 일반 `--force`를 금지하고 원격 예상 상태를 보호하는 `--force-with-lease`만 허용한다.
- merge 명령은 단계 커밋 보존을 위해 `gh pr merge --merge`를 사용한다. squash와 rebase merge는 금지한다.
- `task-final-report`는 merge 완료 확인까지 담당하고, 그 이후 이슈 close·`main` 복귀·브랜치 정리는 `pr-merge-cleanup`의 책임으로 유지한다.
- 절차의 진실 원천은 `mydocs/skills/task-final-report/SKILL.md`로 두고, 매뉴얼은 역할에 맞게 같은 흐름과 명령 예시를 제공한다.

## 문서 위치 판단

이번 task는 제품 사용자 문서가 아니라 하이퍼-워터폴을 수행하는 에이전트와 저장소 운영자를 위한 운영 절차를 변경한다. 따라서 공식 제품 문서 루트를 새로 선택하지 않고 기존 `mydocs/skills/`, `mydocs/manual/` 및 task 산출물 위치를 유지한다.

| 파일 | 분류 | 대상 독자 | 선택 위치 | 대안 위치 | 선택 이유 |
|---|---|---|---|---|---|
| `mydocs/skills/task-final-report/SKILL.md` | 운영 Skill | 에이전트·작업지시자 | `mydocs/skills/` | `docs/` | 하이퍼-워터폴 실행 절차의 기존 진실 원천이다. |
| `mydocs/manual/task_workflow_guide.md` | 운영 매뉴얼 | 에이전트·저장소 운영자 | `mydocs/manual/` | `docs/` | task 승인과 단계 전환 규칙을 설명하는 기존 위치다. |
| `mydocs/manual/git_workflow_guide.md` | 운영 매뉴얼 | 에이전트·저장소 운영자 | `mydocs/manual/` | `docs/` | 브랜치, rebase, merge 전략의 기존 진실 원천이다. |
| `mydocs/manual/pr_command_guide.md` | 운영 매뉴얼 | 에이전트·저장소 운영자 | `mydocs/manual/` | `docs/` | 내부 PR push·생성 명령을 관리하는 기존 위치다. |
| `mydocs/plans/task_56*.md`, `mydocs/working/task_56_stage*.md`, `mydocs/report/task_56_report.md` | 작업 산출물 | 작업지시자·후속 작업자 | `mydocs/` 하위 표준 폴더 | `docs/` | 이슈 #56의 계획·단계·최종 근거이므로 작업 문서 규칙을 따른다. |

## 예상 변경 파일

신규:

- `mydocs/plans/task_56.md`
- `mydocs/plans/task_56_impl.md`
- `mydocs/working/task_56_stage1.md`
- `mydocs/working/task_56_stage2.md`
- `mydocs/working/task_56_stage3.md`
- `mydocs/report/task_56_report.md`

수정:

- `mydocs/orders/20260717.md`
- `mydocs/skills/task-final-report/SKILL.md`
- `mydocs/manual/task_workflow_guide.md`
- `mydocs/manual/git_workflow_guide.md`
- `mydocs/manual/pr_command_guide.md`

검토 후 변경 필요성을 판단:

- `README.md`
- `AGENTS.md`
- `mydocs/manual/pr_process_guide.md`
- `mydocs/skills/pr-merge-cleanup/SKILL.md`

이번 task 산출물:

- `mydocs/orders/20260717.md`
- `mydocs/plans/task_56.md`
- `mydocs/plans/task_56_impl.md`
- `mydocs/working/task_56_stage1.md`
- `mydocs/working/task_56_stage2.md`
- `mydocs/working/task_56_stage3.md`
- `mydocs/report/task_56_report.md`

## 잠정 단계

- **Stage 1 — 최종 PR Skill의 표준 Git 순서 정의**
  - `task-final-report`에 rebase, 충돌 해결, 재검증, push, PR 생성, 승인 대기, merge commit 병합의 두 구간 절차를 반영한다.
  - 실패 중단 조건과 `pr-merge-cleanup` 인계 경계를 검증한다.
- **Stage 2 — Git·task·PR 매뉴얼 동기화**
  - 관련 매뉴얼의 흐름, 명령 예시, 승인 경계, merge 전략을 Skill과 일치시킨다.
  - README, AGENTS, PR 처리 가이드, cleanup Skill을 검토하고 실제 불일치가 있을 때만 최소 수정한다.
- **Stage 3 — 교차 문서 일관성 및 수용 기준 검증**
  - 핵심 명령과 금지 조건을 검색해 누락·상충 여부를 확인한다.
  - 문서 링크, diff 형식, 최종 승인·인계 흐름을 통합 검증한다.

## 검증 계획

### 단계별 검증

- Stage 1
  - `rg -n -C 3 "git fetch origin|git rebase origin/main|git rebase --continue|git push origin|gh pr create|gh pr merge --merge|pr-merge-cleanup" mydocs/skills/task-final-report/SKILL.md`
  - PR 생성 전 중단 조건과 merge 승인 경계를 수동 검토한다.
- Stage 2
  - `rg -n -C 3 "rebase|publish/task|gh pr create|gh pr merge|--merge|squash" mydocs/manual/task_workflow_guide.md mydocs/manual/git_workflow_guide.md mydocs/manual/pr_command_guide.md`
  - Skill과 매뉴얼의 명령 순서 및 책임 경계를 대조한다.
- Stage 3
  - `rg -n "task-final-report|pr-merge-cleanup|rebase origin/main|gh pr merge --merge" README.md AGENTS.md mydocs/skills mydocs/manual`
  - `git diff --check`
  - 변경된 Markdown 링크와 명령 예시를 수동 검토한다.

### 통합 검증

- `fetch → rebase → 충돌 해결 → 재검증 → push → PR 생성 → merge 승인 → merge commit` 순서가 Skill과 관련 매뉴얼에서 일치한다.
- PR 생성 후 재충돌 시 `재-rebase → 전체 재검증 → --force-with-lease 갱신 → PR 상태·merge 승인 재확인` 루프가 Skill과 관련 매뉴얼에서 일치한다.
- 미해결 충돌, rebase 미완료, 검증 실패 상태에서 push 또는 PR 생성을 허용하는 문구가 없다.
- 작업지시자의 명시적 승인 없이 self-merge를 허용하는 문구가 없다.
- squash merge 및 rebase merge가 최종 task PR의 표준 방식으로 제시되지 않는다.
- merge 이후 정리 책임이 `pr-merge-cleanup`과 충돌하지 않는다.
- `git status --short`가 PR 준비 전 빈 출력이다.
- `git diff --check`가 경고 없이 통과한다.

## 리스크

- **기존 rebase 승인 규칙과 충돌**: 일반 작업 중 임의 rebase 금지와 승인된 최종 PR 표준 rebase를 구분해 예외 범위를 최종 게시 시점으로 한정한다.
- **PR 생성과 self-merge의 자동 연결**: 두 동작 사이에 명시적 승인 대기 단계를 유지하고 승인 전 merge 금지를 검증한다.
- **PR 생성 후 기준 브랜치 전진**: 재충돌 또는 최신화 요구가 생기면 재-rebase와 검증을 반복하고, 변경된 head에 대한 merge 승인을 다시 확인한다.
- **게시 브랜치 이력 덮어쓰기**: PR 생성 후 재-rebase에는 `--force-with-lease`만 허용하고 일반 `--force`를 금지한다.
- **merge 후 cleanup 책임 중복**: `task-final-report`는 merge 완료 확인까지만, `pr-merge-cleanup`은 이슈·브랜치·main 정리만 담당하도록 경계를 고정한다.
- **문서 간 명령 불일치**: Skill을 진실 원천으로 삼고 Stage 3에서 관련 문서를 교차 검색한다.

## 승인 요청 사항

- 위 표준 Git 순서와 PR 생성·merge 사이의 승인 경계를 승인해 주십시오.
- PR 생성 후 재충돌 시 재-rebase·전체 재검증·`--force-with-lease` 갱신·merge 승인 재확인을 반복하는 기준을 승인해 주십시오.
- `task-final-report`가 merge 완료 확인까지 담당하고, merge 이후 정리는 기존 `pr-merge-cleanup`으로 넘기는 책임 분리를 승인해 주십시오.
- 운영 절차 문서는 기존 `mydocs/skills/`와 `mydocs/manual/`에 유지하고 공식 제품 문서 루트를 변경하지 않는 위치 판단을 승인해 주십시오.
- 3개 Stage 구성과 예상 변경·검토 파일 범위를 승인해 주십시오.

승인되면 `task_56_impl.md`에서 단계별 산출물, 검증 명령, 커밋 메시지를 구체화한다.
