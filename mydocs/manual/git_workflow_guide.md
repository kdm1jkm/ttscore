# Git 워크플로우 매뉴얼

본 매뉴얼은 본 저장소의 브랜치 정책, Git 워크플로우 다이어그램, 메인테이너/컨트리뷰터 워크플로우 스크립트를 정의한다. 새 타스크 브랜치를 만들거나 PR 게시·merge·정리를 수행하기 전에 읽는다. 문서 파일 위치와 타스크 승인 절차는 각각 `document_structure_guide.md`, `task_workflow_guide.md`에서 다룬다.

## 핵심 용어

- **`main`**: 모든 작업 PR이 모이는 개발 통합 브랜치. 새 작업 브랜치는 최신 `origin/main` 기준으로 만든다.
- **`local/taskN`**: 이슈 번호 N의 로컬 작업 브랜치. 단계 커밋과 보고서 커밋은 이 브랜치에 쌓는다.
- **`publish/taskN`**: `local/taskN`을 원격에 게시하기 위한 PR용 브랜치. PR merge 후 삭제한다.
- **Open PR**: 검토 가능한 상태의 PR. 하이퍼-워터폴 최종 보고 후 `main` 대상으로 만든다.
- **분리 worktree**: 메인 worktree가 다른 작업에 쓰이고 있을 때 별도 디렉터리에서 같은 저장소의 다른 브랜치를 작업하는 방식.
- **detached 정리 fallback**: merge 후 현재 worktree에서 `main`이 다른 worktree에 체크아웃되어 전환할 수 없을 때, 최신 `origin/main` 병합 여부를 확인한 뒤 현재 worktree를 detached HEAD로 전환하고 로컬 task 브랜치를 안전 삭제하는 경로.
- **GitHub Release/tag**: Hyper-Waterfall의 canonical 배포 단위. 상세는 [`release_update_protocol.md`](release_update_protocol.md)를 따른다.
- **Hyper-Waterfall 버전 업데이트 PR**: 기존 적용 저장소를 새 Hyper-Waterfall release/tag로 올리기 위해 만드는 issue-backed PR. 상세는 [`release_update_protocol.md`](release_update_protocol.md)와 `docs/lifecycle/update_pr.md`를 따른다.

## 브랜치 관리

| 브랜치 | 용도 |
|--------|------|
| `main` | 최종 릴리즈. 태그(v0.5.0 등)로 안정 버전 보존 |
| `main` | 개발 통합 |
| `local/task{num}` | 타스크별 작업 |
| `publish/task{num}` | `main` 대상 PR 생성을 위한 원격 게시 브랜치. PR merge 후 삭제 |

## Git 워크플로우

```
local/task{N} ── 커밋 · 커밋 · 커밋 ──→ origin/main rebase · 재검증
                                                   │
                                                   └─→ publish/task{N} push → main 대상 PR → merge 승인
                                                                                                  │
                                                           재충돌 시 rebase · 재검증 · head 갱신 ─┤
                                                                                                  │
                                                           └─→ squash commit → main 누적
                                                                                                                         │
                                                                                                                         └─→ main PR (릴리즈 시점) → 태그
```

병렬 task는 각각 독립적인 `local/task{N}` 브랜치로 위 흐름을 반복한다.

- **타스크 브랜치**: `local/task{N}`에서 잘게 커밋. 작업 단위마다 커밋.
- **최초 게시 전 rebase**: 최종 커밋 후 `local/task{N}`을 최신 `origin/main`에 rebase하고 충돌 해결과 통합 검증을 완료한 뒤에만 게시한다.
- **원격 게시 브랜치**: rebase와 재검증을 마친 `local/task{N}`을 `publish/task{N}` 이름으로 원격에 push하고 `main` 대상 PR을 생성한다.
- **원격 push**: `local/task` 브랜치는 **로컬 유지 (원격 push 금지)**를 원칙으로 한다. 원격에는 `publish/task{N}`와 merge 결과 브랜치만 유지한다.
- **`main` 대상 PR**: 작업 단위 PR은 기본적으로 Open PR로 생성하고, 최종 보고와 검증 결과를 PR 본문에 반영한 상태에서 review/merge 한다.
- **PR 생성 후 재충돌**: 다른 PR merge로 현재 PR이 충돌하거나 저장소 정책상 최신화가 필요하면 최신 `origin/main`에 다시 rebase하고 전체 검증 후 `--force-with-lease`로 기존 PR head를 갱신한다. 새 head 기준 merge 승인을 다시 확인하며 충돌이 재발하면 반복한다.
- **merge 전략**: `main` 대상 task PR은 승인된 head를 `--match-head-commit`으로 고정한 뒤 `gh pr merge --squash`로 squash commit 하나를 만든다. 단계 커밋과 세부 작업 흔적은 연결 PR·Issue·작업 문서에서 보존하고, `main` 이력은 task 단위로 간결하게 유지한다. rebase merge는 사용하지 않는다.
- **squash subject/body**: task PR subject는 `type(#task): {task 제목의 압축 버전} (PR #{pr})` 형식을 사용한다. 예: `docs(#101): squash merge·커밋 규칙 정리 (PR #102)`. release PR subject는 `chore(release): {version} 릴리즈 (PR #{pr})` 형식을 사용한다. body에는 `요약 / 주요 변경 / 검증 / 추적`을 짧게 기록한다.
- **`main` merge (PR 기반)**: 릴리즈 시점에 `main` → `main` PR 생성 → 리뷰(approve) → merge 후 태그 생성.
- **merge 후 worktree 정리**: 현재 worktree에서 `main`으로 전환할 수 있으면 최신화 후 PR의 `mergeCommit`이 반영되었는지와 승인된 `headRefOid`가 `local/task{N}`의 tip과 같은지 확인한 뒤 조건부 `git branch -D local/task{N}`으로 정리한다. `main`이 다른 worktree에 연결되어 전환할 수 없으면 `git fetch origin --prune` 후 `git merge-base --is-ancestor {mergeCommit} origin/main`으로 squash merge 반영을 확인하고, 현재 worktree에서 `git switch --detach HEAD`를 실행한다. detached 상태·승인된 head SHA·merge commit 반영을 모두 확인한 뒤에만 동일한 조건부 `git branch -D`를 실행한다. 기존 worktree와 분리 worktree는 보존하며 조건 없는 `git branch -D`, `git worktree remove`, `git worktree prune`은 사용하지 않는다.

## PR 유형 구분

일반 task PR과 release PR은 분리한다. task PR은 `local/taskN -> publish/taskN -> main` 흐름을 따르고, release PR은 `main -> main` 흐름을 따른다. 기존 적용 저장소 업데이트는 release 이후 별도 Hyper-Waterfall 버전 업데이트 PR로 수행한다. Release/tag와 update protocol 상세는 [`release_update_protocol.md`](release_update_protocol.md)를 따른다.

| 유형 | 목적 | 브랜치 흐름 | PR 제목 |
|---|---|---|---|
| task PR | 저장소 기능, 문서, 운영 작업을 이슈 단위로 반영 | `local/task{N}` -> `publish/task{N}` -> `main` | `Task #{N}: {작업 제목}` |
| release PR | `main`에 누적된 프레임워크 변경을 `main`로 승격하고 tag 기준을 만든다 | `main` -> `main` | `Release: {version}` |
| Hyper-Waterfall 버전 업데이트 PR | 기존 적용 저장소를 현재 version에서 목표 release/tag로 올린다 | `local/task{N}` -> `publish/task{N}` -> `main` | `Task #{N}: Hyper-Waterfall {fromVersion} -> {toVersion} 버전 업데이트` |

## 메인테이너 워크플로우

```bash
# 1. 최초 게시 전 최신 main rebase + 통합 재검증
git checkout local/task17
git status --short
git fetch origin
git rebase origin/main
# 충돌 시 해결한 파일을 git add한 뒤 git rebase --continue 반복
# 구현계획서의 통합 검증 명령 재실행
git status --short

# 2. local/taskN → publish/taskN 최초 push + main 대상 Open PR
git push origin local/task17:publish/task17
gh pr create --base main --head publish/task17 --title "Task #17: 제목" --body-file /tmp/task17-pr-body.md

# 3. PR URL·head SHA·검증 결과 보고 + merge 승인 대기
gh pr view {PR번호} --json number,url,headRefOid,mergeable,mergeStateStatus,statusCheckRollup

# 4. 다른 PR merge로 재충돌하거나 최신화가 필요할 때만 반복
git fetch origin
git rebase origin/main
# 충돌 해결 후 통합 검증 재실행
git status --short
git push --force-with-lease origin local/task17:publish/task17
# 새 head SHA·검증 결과 보고 + merge 승인 재확인

# 5. 승인된 최신 head와 검증 상태 확인 후 squash 병합
gh pr view {PR번호} --json state,headRefOid,mergeable,mergeStateStatus,statusCheckRollup
gh pr merge {PR번호} \
  --squash \
  --match-head-commit {승인된 head SHA} \
  --subject "type(#17): 압축된 task 제목 (PR #{PR번호})" \
  --body-file /tmp/task17-squash-body.md
gh pr view {PR번호} --json state,mergedAt,mergeCommit,url
# MERGED와 squash 결과 commit 확인 후 pr-merge-cleanup으로 인계

# 6. main → main PR (릴리즈 시)
gh pr create --base main --head main --title "Release: 제목"
gh pr review --approve
gh pr merge {PR번호} \
  --squash \
  --match-head-commit {승인된 head SHA} \
  --subject "chore(release): {version} 릴리즈 (PR #{PR번호})" \
  --body-file /tmp/release-squash-body.md \
  --delete-branch=false

# 7. 릴리즈 tag 생성 전 manifest/migration 확인
ruby -rjson -e 'JSON.parse(File.read("templates/manifest.json"))'
grep -nE '대상 버전|추가 파일|수정 파일|수동 확인|충돌 가능성|검증' docs/migrations/v{from}-to-v{to}.md
```

## 컨트리뷰터 워크플로우 (Fork 기반)

```bash
# 1. 원본 저장소 Fork (GitHub에서 1회)
# 2. Fork한 저장소에서 작업
git clone https://github.com/{contributor}/ttscore.git
git checkout -b feature/my-task
# ... 작업 + 커밋 ...
git push origin feature/my-task

# 3. 원본 저장소의 main로 PR 생성
gh pr create --repo kdm1jkm/ttscore --base main --head {contributor}:feature/my-task --title "제목"

# 4. 메인테이너가 리뷰 + merge
```

## FAQ / 흔한 실수

### 다른 에이전트와 메인 worktree가 충돌할 때

먼저 `git status --short --branch`로 현재 브랜치와 미커밋 변경을 확인한다. 다른 작업자의 변경이 있으면 되돌리지 말고, 새 작업은 분리 worktree에서 시작하는 쪽을 우선 검토한다. 이미 진행 중인 타스크와 같은 파일을 건드려야 한다면 작업지시자에게 충돌 범위를 공유하고 순서를 정한다. 정리 단계에서 `main`이 다른 worktree에 연결되어 있으면 그 worktree를 제거하거나 강제로 checkout하지 않고, [`pr-merge-cleanup`](../skills/pr-merge-cleanup/SKILL.md)의 detached fallback을 적용한다.

### `main`에 rebase가 필요해 보일 때

기본 흐름은 `main`을 `git pull --ff-only`로 최신화하고, 새 `local/taskN` 브랜치를 최신 `origin/main`에서 만드는 것이다. 진행 중인 작업 브랜치를 임의로 rebase하지 않는다. 예외는 모든 단계와 최종 커밋이 승인된 뒤 `task-final-report`로 수행하는 최초 PR 게시·merge 준비 구간이다. 이 구간에서는 최신 `origin/main` rebase, 충돌 해결과 통합 재검증을 표준 절차로 수행한다.

### PR 생성 후 다른 PR이 먼저 merge되어 충돌할 때

먼저 `git fetch origin`과 PR의 `headRefOid`, `mergeable`, `mergeStateStatus`, 필수 검증 상태를 확인한다. 현재 PR이 충돌하거나 저장소 정책상 최신 기준 브랜치가 필요하면 `local/taskN`을 최신 `origin/main`에 다시 rebase하고, 충돌 해결 후 전체 검증을 재실행한다. 게시된 `publish/taskN`은 일반 `--force`가 아니라 `--force-with-lease`로만 갱신한다. 새 head SHA와 검증 결과를 보고해 merge 승인을 다시 확인하고, 충돌이 재발하면 같은 절차를 반복한다. 단순히 `origin/main`이 전진했다는 사실만으로 불필요한 이력 재작성을 강제하지 않는다.

### 잘못된 브랜치를 원격에 push했을 때

원격에 `local/taskN`을 직접 올렸거나 잘못된 이름으로 push한 경우 즉시 추가 push를 멈춘다. 아직 PR을 만들지 않았다면 올바른 `publish/taskN` 브랜치를 새로 push하고, 잘못 올라간 원격 브랜치는 작업지시자 확인 후 삭제한다. 이미 PR을 만들었다면 PR base/head와 diff를 확인한 뒤, 새 PR을 만들지 기존 PR head를 보정할지 결정한다.

### PR 본문에 문서 링크를 넣을 때

PR 생성 명령, `--body-file`, SHA 고정 GitHub blob URL, 작업 문서 링크 형식은 [`pr_command_guide.md`](pr_command_guide.md)를 따른다. 이 Git 문서에는 브랜치 흐름과 PR 유형만 둔다.

### merge 후에도 로컬 브랜치가 남아 있을 때

PR이 `MERGED` 상태인지 먼저 확인한다. 현재 worktree에서 `main`으로 돌아갈 수 있으면 `main`을 최신화한 뒤 PR의 `mergeCommit`과 승인된 `headRefOid`를 확인하고 원격 `publish/taskN`과 로컬 `local/taskN`을 정리한다. `main`이 다른 worktree에 체크아웃되어 전환할 수 없으면 `git fetch origin --prune` 후 `git merge-base --is-ancestor {mergeCommit} origin/main`으로 squash merge 반영을 확인하고, 현재 worktree를 `git switch --detach HEAD`로 전환한다. detached 상태와 `local/taskN` tip의 승인 head SHA 일치를 확인한 뒤에만 조건부 `git branch -D local/taskN`을 실행한다. 이 fallback에서도 기존 worktree와 분리 worktree는 보존하며, 조건 없는 강제 삭제나 worktree 제거 명령으로 우회하지 않는다. 상세 절차는 [`pr-merge-cleanup`](../skills/pr-merge-cleanup/SKILL.md) SKILL을 따른다.

## 관련 매뉴얼

- [`task_workflow_guide.md`](task_workflow_guide.md): 이슈 기반 타스크 시작, 단계 승인, 최종 보고, PR 게시 순서.
- [`document_structure_guide.md`](document_structure_guide.md): 계획서, 단계 보고서, 최종 보고서의 문서 위치와 파일명.
- [`pr_command_guide.md`](pr_command_guide.md): PR 생성 명령과 문서 링크 규칙.
- [`pr_process_guide.md`](pr_process_guide.md): PR 처리 entrypoint.
- [`release_update_protocol.md`](release_update_protocol.md): release/tag와 update protocol.
