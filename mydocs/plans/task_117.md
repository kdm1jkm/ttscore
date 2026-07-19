# 수행계획서

GitHub Issue: [#117](https://github.com/kdm1jkm/ttscore/issues/117)

## 목적

Hyper-Waterfall 작업 브랜치의 기준점과 최신화 방식을 `origin/main` 중심으로 통일한다. `git fetch origin` 직후 최신 `origin/main`에서 `local/task{N}`을 만들고, 진행 중인 작업의 최신화·최초 PR 게시 직전·PR merge 충돌 시에는 `git merge origin/main`을 사용하도록 활성 Skill과 운영 매뉴얼을 정합화한다.

rebase로 작업 브랜치 이력을 다시 쓰는 절차와 그에 따른 강제 push 경로를 제거하고, merge commit을 포함한 작업 브랜치를 정상 push한 뒤 새 head 승인과 전체 검증을 다시 확인하는 승인 경계를 유지한다. 과거 작업 기록과 제품 소스는 변경하지 않는다.

## 배경

현재 `task-start`는 `origin/main`을 확인하지만 현재 checkout 위치에서 `local/task{N}`을 생성하도록 안내한다. `task-final-report`와 관련 매뉴얼은 최초 PR 게시 전에는 rebase하지 않도록 이미 조정되어 있으나, PR 상태 충돌 또는 `gh pr merge` 충돌 시에는 `git rebase origin/main`과 `--force-with-lease` 갱신을 사용한다. 이 흐름은 작업 시작 기준과 PR 충돌 복구 기준이 서로 다른 이력 조작 모델을 사용하게 만든다.

닫힌 Issue [#56](https://github.com/kdm1jkm/ttscore/issues/56)은 최종 PR 단계의 rebase 절차를 명문화했고, Issue [#108](https://github.com/kdm1jkm/ttscore/issues/108)은 최초 게시 전 필수 rebase를 제거했다. 이번 task는 그 후속으로 작업 시작·최초 게시 직전·PR merge 충돌 시점을 모두 `origin/main` merge 방식으로 통일한다.

## 범위

### 포함

- `task-start`가 `git fetch origin` 직후 clean working tree에서 `origin/main`을 시작점으로 `local/task{N}`을 생성하도록 변경
- 진행 중인 작업을 최신화할 때 `git fetch origin` 후 `git merge origin/main`을 사용하는 기준 명시
- 최초 PR 게시 직전 `origin/main` merge, 충돌 해결, 전체 검증, `publish/task{N}` 정상 push 및 승인 재확인 절차 명시
- PR 상태 충돌 또는 `gh pr merge`의 실제 충돌 거부 시 `origin/main` merge, 재검증, 게시 브랜치 갱신 및 새 head 승인 재확인 절차 명시
- `mydocs/skills/task-start/SKILL.md`, `mydocs/skills/task-final-report/SKILL.md`와 관련 매뉴얼 간 명령·검증·승인 경계 정합화
- 활성 `mydocs/skills` 및 `mydocs/manual`의 표준 실행 경로에서 rebase 명령 잔여 여부 교차 검증

### 제외

- 제품 소스와 테스트 코드 변경
- 과거 `mydocs/working/` 및 `mydocs/plans/` 작업 기록의 일괄 수정
- GitHub branch protection 또는 저장소 merge 정책 설정 변경
- squash merge 자체와 외부 기여자 PR 검토 절차 변경
- 기존 PR·브랜치 이력의 재작성

## 설계 방향

- 작업 시작의 기준점은 현재 HEAD나 로컬 `main`의 상태가 아니라 `git fetch origin`으로 갱신한 `origin/main`으로 고정한다.
- 새 작업 브랜치는 `git switch --create local/task{N} origin/main` 형태로 명시적으로 생성하고, clean working tree 조건을 유지한다.
- 작업 브랜치 최신화는 `git fetch origin` → `git merge origin/main` → 충돌 해결 → 전체 검증 순서로 처리한다. rebase와 `git rebase --continue`는 표준 절차에서 사용하지 않는다.
- merge로 생성된 새 작업 tip은 기존 `publish/task{N}`에 일반 push로 갱신한다. 이 경우 기존 PR의 head SHA가 바뀌므로 작업지시자에게 새 SHA와 검증 결과를 보고하고 merge 승인을 다시 받는다.
- 단순히 `origin/main`이 전진했다는 이유로 PR head를 갱신하지 않고, 최초 PR 게시 직전 또는 실제 PR merge 충돌이 확인된 경우에만 merge한다.
- merge 전략은 현재 저장소 정책인 승인된 head 고정 및 squash merge를 유지하며, 이번 task는 base 최신화 방식만 변경한다.

## 문서 위치 판단

이번 task는 제품·사용자·기여자용 공식 문서가 아니라 Hyper-Waterfall 에이전트 절차와 내부 Git 운영 매뉴얼을 수정한다. 프로젝트 지침에 따라 진실 원천인 `mydocs/skills/`와 `mydocs/manual/`에 유지하며, 제품 공식 문서 루트에는 추가하지 않는다.

| 파일 | 분류 | 대상 독자 | 선택 위치 | 대안 위치 | 선택 이유 |
|---|---|---|---|---|---|
| `mydocs/skills/task-start/SKILL.md` | 에이전트 절차 | 작업 에이전트 | `mydocs/skills/` | `docs/` | task 시작 실행 규칙의 진실 원천 |
| `mydocs/skills/task-final-report/SKILL.md` | 에이전트 절차 | 작업 에이전트 | `mydocs/skills/` | `docs/` | 최종 보고·PR·merge 실행 규칙의 진실 원천 |
| `mydocs/manual/task_workflow_guide.md` | 운영 매뉴얼 | 내부 작업자 | `mydocs/manual/` | `docs/` | 전체 task 단계와 승인 경계 안내 |
| `mydocs/manual/git_workflow_guide.md` | 운영 매뉴얼 | 내부 작업자 | `mydocs/manual/` | `docs/` | 브랜치·merge·worktree 운용 안내 |
| `mydocs/manual/pr_command_guide.md` | 운영 매뉴얼 | 내부 작업자 | `mydocs/manual/` | `docs/` | PR 게시 및 merge 명령 안내 |

## 예상 변경 파일

신규:

- 없음

수정:

- `mydocs/skills/task-start/SKILL.md`
- `mydocs/skills/task-final-report/SKILL.md`
- `mydocs/manual/task_workflow_guide.md`
- `mydocs/manual/git_workflow_guide.md`
- `mydocs/manual/pr_command_guide.md`

이번 task 산출물:

- `mydocs/plans/task_117.md`
- `mydocs/plans/task_117_impl.md`
- `mydocs/working/task_117_stage{N}.md`
- `mydocs/report/task_117_report.md`

## 잠정 단계

- **Stage 1 — 시작 및 최종 보고 Skill 변경**
  - `task-start`의 `origin/main` 기준 브랜치 생성과 `task-final-report`의 최초 게시·실제 충돌 merge 절차를 갱신한다.
  - 표준 실행 경로에서 rebase·rebase continue·강제 push 전제가 제거되고 merge·정상 push·재승인 흐름이 명확한지 검증한다.
- **Stage 2 — Git·task·PR 매뉴얼 동기화**
  - `task_workflow_guide`, `git_workflow_guide`, `pr_command_guide`의 시작·최초 게시·PR 충돌 복구 명령과 설명을 Skill과 일치시킨다.
  - 다이어그램, FAQ, 금지 사항 및 승인 SHA 갱신 기준의 모순 여부를 검토한다.
- **Stage 3 — 활성 규칙 교차 검증 및 통합 보고**
  - 활성 Skill·매뉴얼 전체에서 표준 rebase 명령 잔여 여부와 `origin/main` merge 흐름을 검색한다.
  - 문서 diff를 검토하고 최종 보고서에 수용 기준별 결과와 과거 기록 보존 여부를 남긴다.

## 검증 계획

### 단계별 검증

- Stage 1
  - `rg -n -i "rebase|merge origin/main|origin/main|force-with-lease|publish/task" mydocs/skills/task-start/SKILL.md mydocs/skills/task-final-report/SKILL.md`
  - 시작·최초 게시·PR 충돌 시점의 명령 순서와 승인 중단 지점을 수동 검토한다.
- Stage 2
  - `rg -n -i "rebase|merge origin/main|origin/main|force-with-lease|publish/task" mydocs/manual/task_workflow_guide.md mydocs/manual/git_workflow_guide.md mydocs/manual/pr_command_guide.md`
  - Skill과 매뉴얼의 `fetch → merge → 검증 → push → 재승인` 순서를 대조한다.
- Stage 3
  - `rg -n -i "git rebase|rebase --continue|git merge origin/main|git push.*publish/task|force-with-lease" mydocs/skills mydocs/manual`
  - 과거 `mydocs/working/` 및 `mydocs/plans/` 기록을 검색 대상에서 제외했는지 확인한다.
  - `git diff --check`

### 통합 검증

- fetch 직후 `origin/main` 기준 `local/task{N}` 생성 절차가 존재한다.
- 최신화·PR 직전·PR merge 충돌 절차가 `git merge origin/main`으로 통일된다.
- 활성 표준 절차에 `git rebase origin/main` 또는 `git rebase --continue`가 남지 않는다.
- merge 후 게시 브랜치 정상 push, 새 head SHA 보고, merge 승인 재확인 순서가 일치한다.
- `git diff --check`가 경고 없이 통과한다.
- 문서 변경 후 `git status --short`가 계획된 파일만 표시하고, 최종 PR 준비 전에는 빈 출력이어야 한다.

## 리스크

- **문서 간 잔여 rebase 지침**: 한 매뉴얼에만 이전 절차가 남으면 에이전트가 서로 다른 Git 흐름을 실행할 수 있으므로 활성 Skill·매뉴얼을 함께 검색한다.
- **merge commit으로 인한 승인 head 변경**: PR head가 바뀐 뒤 이전 승인으로 merge할 위험이 있으므로 새 SHA 보고와 재승인을 필수 조건으로 유지한다.
- **현재 작업 트리 메타데이터 권한**: worktree의 Git 메타데이터가 별도 경로에 있어 브랜치·커밋 명령에 추가 권한이 필요할 수 있으므로 상태를 확인한 뒤 명령을 실행한다.

## 승인 요청 사항

- 위 3단계 범위와 다섯 개 활성 Skill·매뉴얼 파일의 수정 대상
- 작업 시작·최초 PR 게시 직전·PR merge 충돌 시 `git merge origin/main`을 표준으로 삼는 설계
- merge 후 게시 브랜치의 일반 push와 새 head 승인 재확인 방식
- 과거 작업 기록, 제품 소스, GitHub 저장소 정책을 변경하지 않는 제외 범위

승인되면 `task_117_impl.md`에서 단계별 산출물, 검증 명령, 커밋 메시지를 구체화한다.
