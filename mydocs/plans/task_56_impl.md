# Task #56 구현계획서 — 최종 PR rebase·게시·merge commit 절차 명문화

수행계획서: [`task_56.md`](task_56.md)
GitHub Issue: [#56](https://github.com/kdm1jkm/ttscore/issues/56)

## 단계 개요

| Stage | 제목 | 주요 산출 | 검증 |
|---|---|---|---|
| 1 | 최종 PR Skill의 상태 전이와 반복 rebase 정의 | `mydocs/skills/task-final-report/SKILL.md`, Stage 1 보고서 | 최초 rebase·재충돌 루프·merge 승인·merge commit·cleanup 인계 검색과 수동 검토 |
| 2 | Git·task·PR 명령 매뉴얼 동기화 | Git/task/PR 명령 매뉴얼, Stage 2 보고서 | Skill과 명령 순서·force-with-lease·승인 경계·merge 전략 대조 |
| 3 | 인접 절차 교차 검증과 최종 흐름 확정 | Stage 3 보고서, 필요 시 승인 범위 내 최소 보정 | 관련 Skill·매뉴얼·진입점 전체 검색, 링크·diff·책임 경계 검증 |

## 문서 위치 확인

수행계획서의 문서 위치 판단을 그대로 따른다. 실행 절차의 진실 원천은 `mydocs/skills/task-final-report/SKILL.md`, 역할별 설명과 명령 예시는 `mydocs/manual/`, 이슈별 계획·보고서는 표준 `mydocs/` 하위 폴더에 둔다. 제품 문서 루트는 만들거나 수정하지 않는다.

| 파일 | 수행계획서상 선택 위치 | Stage 산출물 경로 | 일치 여부 | 비고 |
|---|---|---|---|---|
| 최종 보고·PR·merge 실행 절차 | `mydocs/skills/` | `mydocs/skills/task-final-report/SKILL.md` | OK | 반복 실행 절차의 진실 원천 |
| task 승인·단계 전환 설명 | `mydocs/manual/` | `mydocs/manual/task_workflow_guide.md` | OK | Stage 2에서 동기화 |
| rebase·브랜치·merge 전략 | `mydocs/manual/` | `mydocs/manual/git_workflow_guide.md` | OK | Stage 2에서 동기화 |
| push·PR 생성·head 갱신 명령 | `mydocs/manual/` | `mydocs/manual/pr_command_guide.md` | OK | Stage 2에서 동기화 |
| 수행·구현계획서 | `mydocs/plans/` | `mydocs/plans/task_56.md`, `mydocs/plans/task_56_impl.md` | OK | 이슈 기반 작업 산출물 |
| 단계·최종 보고서 | `mydocs/working/`, `mydocs/report/` | `mydocs/working/task_56_stage{N}.md`, `mydocs/report/task_56_report.md` | OK | 단계 및 최종 결과 근거 |

## Stage 1 — 최종 PR Skill의 상태 전이와 반복 rebase 정의

### 산출물

신규:

- `mydocs/working/task_56_stage1.md`

수정:

- `mydocs/skills/task-final-report/SKILL.md`

### 변경 내용

- Skill 설명과 트리거를 최종 보고·PR 게시뿐 아니라 명시적 승인 후 merge 완료 확인까지 포괄하도록 조정한다.
- 최종 커밋 뒤 최초 게시 전 절차를 `git fetch origin → git rebase origin/main → 충돌 해결 → 통합 검증 재실행 → clean 확인 → publish push → Open PR 생성` 순서로 고정한다.
- rebase 충돌 시 충돌 파일을 확인하고 승인된 task 결과와 최신 `main`을 함께 보존해 해결한 뒤 `git add`와 `git rebase --continue`를 반복한다. 의미상 선택이 필요하거나 해결이 불완전하면 중단하고 작업지시자에게 보고한다.
- rebase 중단 상태, 미해결 충돌, 통합 검증 실패, dirty working tree에서는 push와 PR 생성을 금지한다.
- 최초 PR 생성 후 PR URL과 head SHA를 보고하고 작업지시자의 merge 승인을 기다리는 명시적 pause를 둔다.
- merge 직전 PR의 head, base, merge 가능 상태와 필수 검증 상태를 다시 확인한다.
- 다른 PR이 먼저 merge되어 현재 PR이 충돌하거나 최신 기준 브랜치가 요구되면 `git fetch origin → git rebase origin/main → 충돌 해결 → 전체 검증 → clean 확인`을 다시 수행한다.
- PR 생성 후 재-rebase로 바뀐 head는 `git push --force-with-lease origin local/task{N}:publish/task{N}`으로만 갱신하고 일반 `--force`를 금지한다.
- head 갱신 후 PR 상태와 검증을 다시 확인하고 새 head SHA·검증 결과를 보고해 merge 승인을 다시 확인한다. 충돌이 재발하면 같은 루프를 반복한다.
- 승인된 최신 head가 merge 가능하고 검증을 통과했을 때만 `gh pr merge --merge`를 실행한다. squash merge와 rebase merge는 금지한다.
- `gh pr view`로 `MERGED` 상태와 merge commit을 확인한 뒤 `pr-merge-cleanup` 진입 승인을 요청한다. 원격 브랜치 삭제와 이슈 close를 이 Skill에서 중복 수행하지 않는다.

### 검증

```powershell
rg -n -- 'git fetch origin|git rebase origin/main|git rebase --continue|git status --short|git push origin|force-with-lease|gh pr create|mergeable|mergeStateStatus|gh pr merge.*--merge|MERGED|pr-merge-cleanup|--force|--squash|--rebase' mydocs/skills/task-final-report/SKILL.md
git diff --check
```

- 최초 게시 전 rebase와 PR 생성 후 재충돌 rebase가 구분되어야 한다.
- PR 생성 전에는 일반 push, 게시된 head 재-rebase 후에는 `--force-with-lease`만 사용해야 한다.
- 재-rebase 후 전체 검증과 merge 승인 재확인이 누락되지 않아야 한다.
- 승인 전 self-merge, 일반 `--force`, squash merge, rebase merge 실행 지침이 없어야 한다.
- merge 완료 확인 이후 cleanup 책임이 `pr-merge-cleanup`으로 넘어가야 한다.

### 커밋

```text
Task #56 Stage 1: 최종 PR 반복 rebase와 merge commit 절차 정의
```

## Stage 2 — Git·task·PR 명령 매뉴얼 동기화

### 산출물

신규:

- `mydocs/working/task_56_stage2.md`

수정:

- `mydocs/manual/task_workflow_guide.md`
- `mydocs/manual/git_workflow_guide.md`
- `mydocs/manual/pr_command_guide.md`

### 변경 내용

- task 진행 절차를 최종 커밋, 최초 rebase·재검증, push·PR 생성, merge 승인, 재충돌 시 반복 rebase, merge commit, cleanup 순서로 갱신한다.
- `task-final-report`가 PR 게시부터 승인 후 merge 완료 확인까지 담당하고, `pr-merge-cleanup`은 merge 확인 뒤 이슈·브랜치 정리를 담당한다는 경계를 명시한다.
- Git 워크플로우 다이어그램과 메인테이너 명령 예시에 최초 `fetch/rebase`, 충돌 해결, 검증, push, PR 생성, merge 직전 상태 확인, `gh pr merge --merge`를 반영한다.
- 일반 작업 중 임의 rebase 금지 FAQ와 최종 PR 단계의 승인된 표준 rebase가 충돌하지 않도록 예외 범위를 명확히 한다.
- PR 생성 후 다른 PR merge로 다시 충돌하면 재-rebase하고 전체 검증한 뒤 `--force-with-lease`로 기존 PR head를 갱신하는 루프를 설명한다.
- PR 명령 가이드에 최초 게시 전 일반 push와 게시 후 재-rebase 시 안전한 head 갱신 명령을 구분한다.
- 일반 `--force` 사용, 승인 없는 merge, squash/rebase merge를 금지하고 merge 후 브랜치 삭제는 cleanup 절차로 남긴다.

### 검증

```powershell
rg -n -- 'fetch|rebase origin/main|rebase --continue|publish/task|force-with-lease|gh pr create|mergeable|mergeStateStatus|gh pr merge|--merge|--force|squash|pr-merge-cleanup' mydocs/manual/task_workflow_guide.md mydocs/manual/git_workflow_guide.md mydocs/manual/pr_command_guide.md
git diff --check
```

- 세 매뉴얼의 상태 전이와 명령 순서가 Stage 1 Skill과 일치해야 한다.
- 재충돌 루프에서 검증·PR 상태 확인·merge 승인 재확인이 모두 나타나야 한다.
- `--force-with-lease`와 일반 `--force`의 허용·금지 경계가 분명해야 한다.
- `gh pr merge --merge`만 task PR 표준 merge 명령으로 제시되어야 한다.

### 커밋

```text
Task #56 Stage 2: 최종 PR Git 매뉴얼 동기화
```

## Stage 3 — 인접 절차 교차 검증과 최종 흐름 확정

### 산출물

신규:

- `mydocs/working/task_56_stage3.md`

검토 후 명백한 불일치가 있을 때만 수정:

- `README.md`
- `AGENTS.md`
- `mydocs/manual/pr_process_guide.md`
- `mydocs/skills/pr-merge-cleanup/SKILL.md`

### 변경 내용

- `task-final-report`, 세 매뉴얼, `pr-merge-cleanup`, PR 처리 진입점과 저장소 운영 규칙을 교차 검토한다.
- Skill 호출 시점, merge 전후 책임, 이슈 close, 원격·로컬 브랜치 정리 규칙이 중복되거나 상충하지 않는지 확인한다.
- `fetch → 최초 rebase → 재검증 → push → PR → 승인 → 필요 시 재-rebase 루프 → merge commit → cleanup` 전체 흐름을 수용 기준별로 검증한다.
- README에는 현재 핵심 Skill 표가 없음을 재확인하고, 새 요약을 불필요하게 추가하지 않는다. 다른 검토 파일도 모순이 없으면 수정하지 않는다.
- 승인된 범위를 넘어서는 정책 변경이 필요하면 Stage 3을 완료하지 않고 구현계획서를 갱신해 승인을 요청한다.

### 검증

```powershell
rg -n -- 'task-final-report|pr-merge-cleanup|git rebase origin/main|force-with-lease|gh pr merge.*--merge|self-merge|squash merge|rebase merge' README.md AGENTS.md mydocs/skills mydocs/manual
rg -n -- 'git push origin local/task.*publish/task|gh pr create|gh pr merge' mydocs/skills/task-final-report/SKILL.md mydocs/manual/task_workflow_guide.md mydocs/manual/git_workflow_guide.md mydocs/manual/pr_command_guide.md
git diff --check
git status --short
```

- 모든 관련 문서가 최초 게시와 게시 후 재충돌 처리의 차이를 일관되게 설명해야 한다.
- merge 승인은 현재 PR head 기준이어야 하고, 재-rebase 후에는 승인을 다시 확인해야 한다.
- cleanup Skill은 merge 후 이슈·브랜치 정리만 담당하고 merge 실행을 중복하지 않아야 한다.
- `git status --short`에는 Stage 3의 의도한 산출물만 있어야 한다.

### 커밋

```text
Task #56 Stage 3: 최종 PR 절차 교차 검증
```

## 검증

- 각 Stage 검증 명령은 해당 단계 보고서 작성 전에 실행한다.
- 실패한 검증은 단계 완료로 처리하거나 커밋하지 않는다.
- Stage 1에서 정의한 Skill 상태 전이를 Stage 2 매뉴얼의 기준으로 사용한다.
- PR 생성 후 재-rebase가 발생하면 전체 검증과 merge 승인 재확인을 생략할 수 없다.
- Stage 3에서 승인 범위를 벗어난 파일이나 정책 변경이 필요하면 구현계획서를 먼저 갱신하고 작업지시자 승인을 받는다.
- 단계 보고서는 해당 Stage 산출물과 같은 커밋에 포함한다.

## 커밋

- Stage 1: `task-final-report` 상태 전이·반복 rebase 정책과 `task_56_stage1.md`
- Stage 2: Git/task/PR 명령 매뉴얼 동기화와 `task_56_stage2.md`
- Stage 3: 인접 절차 교차 검증 결과와 `task_56_stage3.md`
- 커밋 메시지는 각 Stage에 지정한 `Task #56 Stage {N}: ...` 형식을 사용한다.

## 단계 의존성

- Stage 2는 Stage 1의 최초 rebase, 재충돌 반복 rebase, merge 승인, merge commit 상태 전이가 확정되고 단계 보고서가 승인된 뒤 진행한다.
- Stage 3은 Stage 2의 매뉴얼 동기화와 단계 보고서가 승인된 뒤 진행한다.
- 최종 결과보고서와 실제 PR 게시 절차는 Stage 3 승인 뒤 갱신된 `task-final-report` 절차로 진행한다.
- 실제 PR 생성 후 재충돌이 발생하면 갱신된 절차를 이 task 자체에도 적용하고 merge 전 최신 head 승인을 다시 확인한다.

## 위험과 대응

- **PR 생성 후 반복 충돌**: merge 가능 상태가 될 때까지 재-rebase·충돌 해결·전체 검증·head 갱신을 반복하고 각 새 head의 merge 승인을 다시 확인한다.
- **게시 브랜치 이력 손실**: PR 생성 후 rebase에는 `--force-with-lease`만 사용하고 lease 실패 시 원격 상태를 다시 확인한다. 일반 `--force`는 사용하지 않는다.
- **오래된 승인으로 변경된 head merge**: 재-rebase 후 새 SHA와 검증 결과를 보고해 merge 승인을 다시 확인한다.
- **일반 rebase 금지 규칙과 충돌**: 예외를 모든 단계가 끝난 최종 PR 게시·merge 준비 시점으로 한정한다.
- **cleanup 책임 중복**: merge 실행과 완료 확인은 `task-final-report`, 이슈 close·main 복귀·브랜치 정리는 `pr-merge-cleanup`으로 분리한다.
- **GitHub 상태 판정의 일시성**: merge 직전에 PR 상태와 checks를 다시 조회하고 병합 불가·검증 대기 상태에서는 merge하지 않는다.

## 승인 요청 사항

- Stage 1에서 최초 PR 전 rebase와 PR 생성 후 재충돌 rebase를 분리하고, 후자에만 `--force-with-lease`를 사용하는 상태 전이
- 재-rebase 뒤 전체 검증, 새 head SHA 보고, merge 승인 재확인을 반복하는 기준
- Stage 2에서 세 운영 매뉴얼의 명령과 승인 경계를 Skill에 맞추는 범위
- Stage 3에서 인접 문서는 불일치가 있을 때만 최소 보정하고, 범위 밖 변경은 계획 갱신 승인을 받는 방식
- 각 Stage 산출물과 `mydocs/working/task_56_stage{N}.md`를 지정된 커밋 메시지로 함께 커밋하는 방식
- Stage별 완료보고서 승인 없이 다음 Stage로 진행하지 않는 의존성
