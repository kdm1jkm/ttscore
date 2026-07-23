# Git 워크플로우 매뉴얼

본 매뉴얼은 본 저장소의 브랜치 정책, Git 워크플로우 다이어그램, 메인테이너/컨트리뷰터 워크플로우 스크립트를 정의한다. 새 타스크 브랜치를 만들거나 PR 게시·merge를 수행하기 전에 읽는다. 문서 파일 위치와 타스크 승인 절차는 각각 `document_structure_guide.md`, `task_workflow_guide.md`에서 다룬다.

## 핵심 용어

- **`main`**: 모든 작업 PR이 모이는 개발 통합 브랜치. 새 작업 브랜치는 최신 `origin/main` 기준으로 만든다.
- **`local/taskN`**: 이슈 번호 N의 로컬 작업 브랜치. 단계 커밋과 보고서 커밋은 이 브랜치에 쌓는다.
- **`publish/taskN`**: `local/taskN`을 원격에 게시하기 위한 PR용 브랜치. PR merge 후 GitHub 정책으로 자동 삭제되며 직접 삭제하지 않는다.
- **Open PR**: 검토 가능한 상태의 PR. 하이퍼-워터폴 최종 보고 후 `main` 대상으로 만든다.
- **분리 worktree**: 메인 worktree가 다른 작업에 쓰이고 있을 때 별도 디렉터리에서 같은 저장소의 다른 브랜치를 작업하는 방식.
- **GitHub Release/tag**: Hyper-Waterfall의 canonical 배포 단위. 상세는 [`release_update_protocol.md`](release_update_protocol.md)를 따른다.
- **Hyper-Waterfall 버전 업데이트 PR**: 기존 적용 저장소를 새 Hyper-Waterfall release/tag로 올리기 위해 만드는 issue-backed PR. 상세는 [`release_update_protocol.md`](release_update_protocol.md)와 `docs/lifecycle/update_pr.md`를 따른다.
- **`origin/main` merge 예외**: 작업 브랜치에 최신 기준을 반영해야 할 때도 rebase나 squash를 사용하지 않는다. `origin/main` merge는 작업지시자의 명시 요청이 있거나 진행이 불가능한 경우에만 수행한다.

## 브랜치 관리

| 브랜치 | 용도 |
|--------|------|
| `main` | 최종 릴리즈. 태그(v0.5.0 등)로 안정 버전 보존 |
| `main` | 개발 통합 |
| `local/task{num}` | 타스크별 작업 |
| `publish/task{num}` | `main` 대상 PR 생성을 위한 원격 게시 브랜치. PR merge 후 GitHub 정책으로 자동 삭제 |

## Git 워크플로우

```
fetch origin → origin/main 기준 local/task{N} ── 커밋 · 커밋 · 커밋 ──→ clean · 검증 ─→ publish/task{N} push → main 대상 PR → merge 승인
                                                                                                   │
                                                           실제 충돌 시 origin/main merge · 재검증 · head 갱신 ─┤
                                                                                                  │
                                                           └─→ merge commit → main 누적
                                                                                                                         │
                                                                                                                         └─→ main PR (릴리즈 시점) → 태그
```

병렬 task는 각각 독립적인 `local/task{N}` 브랜치로 위 흐름을 반복한다.

- **타스크 브랜치**: `local/task{N}`에서 잘게 커밋. 작업 단위마다 커밋.
- **최초 게시 전 상태 확인**: 최종 커밋 후 `git fetch origin`, clean working tree와 통합 검증을 확인한 뒤 `publish/task{N}`으로 게시한다. 단순히 `origin/main`이 전진했다는 이유만으로 merge하지 않는다.
- **원격 게시 브랜치**: clean 상태와 검증을 마친 `local/task{N}`을 `publish/task{N}` 이름으로 원격에 push하고 `main` 대상 PR을 생성한다.
- **원격 push**: `local/task` 브랜치는 **로컬 유지 (원격 push 금지)**를 원칙으로 한다. 원격에는 `publish/task{N}`와 merge 결과 브랜치만 유지한다.
- **`main` 대상 PR**: 작업 단위 PR은 기본적으로 Open PR로 생성하고, 최종 보고와 검증 결과를 PR 본문에 반영한 상태에서 review/merge 한다.
- **작업 브랜치 merge와 PR merge commit 구분**: `origin/main` merge는 작업지시자 요청 또는 진행 불가능 상황에서 작업 브랜치에 최신 기준을 통합하는 예외 절차이고, 승인된 PR head의 `gh pr merge --merge --match-head-commit`은 `main`에 최종 반영하는 절차다. 두 절차를 rebase merge나 하나의 동기화 단계로 합치지 않는다.
- **PR 생성 후 실제 충돌**: 작업지시자가 요청했거나 PR 상태가 충돌을 나타내거나 `gh pr merge`가 실제 충돌로 거부되면 `git fetch origin` 후 최신 `origin/main`을 merge하고 전체 검증 후 일반 push로 기존 PR head를 갱신한다. 새 head 기준 merge 승인을 다시 확인하며 충돌이 재발하면 반복한다. 단순히 `origin/main`이 전진했다는 이유만으로 게시된 PR head를 갱신하지 않는다.
- **merge 전략**: `main` 대상 PR은 승인된 head를 `--match-head-commit`으로 고정한 뒤 `gh pr merge --merge`로 merge commit을 만든다. 단계 커밋과 세부 작업 흔적은 연결 PR·Issue·작업 문서 및 merge commit의 부모 이력에서 보존한다. squash merge와 rebase merge는 사용하지 않는다.
- **merge commit subject/body**: task PR subject는 `Task #{task}: {task 제목} (PR #{pr})` 형식을 사용한다. release PR subject는 `Release: {version} (PR #{pr})` 형식을 사용한다. body에는 `요약 / 주요 변경 / 검증 / 추적`을 짧게 기록한다.
- **`main` merge (PR 기반)**: 릴리즈 시점에 `main` → `main` PR 생성 → 리뷰(approve) → merge 후 태그 생성.

## Semantic conflict resolution

Git merge 충돌 해결은 conflict marker를 지우는 작업이 아니라 양쪽 변경의 의도를 보존하거나 명시적으로 한쪽 의도를 버리는 설계 판단이다. `origin/main` merge 예외, PR head 갱신, release 준비 중 실제 충돌이 발생하면 다음 기준을 먼저 적용한다.

1. **Conflict inventory 작성**: 충돌 파일, 충돌 symbol/section, 양쪽 commit 또는 PR이 해결하려던 이슈·단계 문서를 확인한다.
2. **양쪽 의도 확인**: `ours`와 `theirs` 중 하나를 기계적으로 고르지 않는다. 두 변경이 각각 추가한 API 계약, 문서 절차, workflow 순서, migration/history 전제, 테스트 기대값을 읽는다.
3. **주변 계약 대조**: 충돌 marker가 있는 파일만 보지 않는다. 관련 callsite, import/export, 타입, 테스트, 문서 링크, workflow job 순서, 배포·migration 후조건을 함께 확인한다. exported symbol이나 public API가 얽혀 있으면 언어 서버의 references/definition 같은 symbol-aware 확인을 우선한다.
4. **의미 충돌 확인**: 텍스트 충돌이 없어도 양쪽 변경이 같은 계약을 서로 다른 방식으로 바꾸면 semantic conflict다. 자동 merge가 성공해도 변경 영역별 smoke 또는 targeted 검증으로 최종 의미를 확인한다.
5. **금지 패턴**: `git checkout --ours`, `git checkout --theirs`, editor의 accept current/incoming, formatter 재실행, conflict marker 삭제만으로 해결 완료 처리하지 않는다. 한쪽을 버려야 한다면 버리는 이유와 보존한 후조건을 보고서에 남긴다.
6. **검증과 보고**: 충돌 해결 후 전체 검증만 막연히 실행하지 않고, 충돌이 건드린 계약을 직접 방어하는 targeted 검증을 먼저 실행한다. 단계 보고서 또는 PR 갱신 보고에는 conflict inventory, resolution summary, 실행한 targeted 검증과 결과를 남긴다.

미해결 충돌, 의미 충돌 미판정, targeted 검증 실패, dirty working tree 상태에서는 PR head 갱신이나 merge commit 병합으로 진행하지 않는다.


## PR 유형 구분

일반 task PR과 release PR은 분리한다. task PR은 `local/taskN -> publish/taskN -> main` 흐름을 따르고, release PR은 `main -> main` 흐름을 따른다. 기존 적용 저장소 업데이트는 release 이후 별도 Hyper-Waterfall 버전 업데이트 PR로 수행한다. Release/tag와 update protocol 상세는 [`release_update_protocol.md`](release_update_protocol.md)를 따른다.

| 유형 | 목적 | 브랜치 흐름 | PR 제목 |
|---|---|---|---|
| task PR | 저장소 기능, 문서, 운영 작업을 이슈 단위로 반영 | `local/task{N}` -> `publish/task{N}` -> `main` | `Task #{N}: {작업 제목}` |
| release PR | `main`에 누적된 프레임워크 변경을 `main`로 승격하고 tag 기준을 만든다 | `main` -> `main` | `Release: {version}` |
| Hyper-Waterfall 버전 업데이트 PR | 기존 적용 저장소를 현재 version에서 목표 release/tag로 올린다 | `local/task{N}` -> `publish/task{N}` -> `main` | `Task #{N}: Hyper-Waterfall {fromVersion} -> {toVersion} 버전 업데이트` |

## 메인테이너 워크플로우

```bash
# 1. 최초 게시 전 clean 상태 + 통합 재검증
git checkout local/task17
git fetch origin
git status --short
# 구현계획서의 통합 검증 명령 재실행
git status --short

# 2. local/taskN → publish/taskN 최초 push + main 대상 Open PR
git push origin local/task17:publish/task17
gh pr create --base main --head publish/task17 --title "Task #17: 제목" --body-file /tmp/task17-pr-body.md

# 3. PR URL·head SHA·검증 결과 보고 + merge 승인 대기
gh pr view {PR번호} --json number,url,headRefOid,mergeable,mergeStateStatus,statusCheckRollup

# 4. 작업지시자 요청 또는 merge 시도에서 실제 충돌이 발생할 때만 반복
git fetch origin
gh pr view {PR번호} --json state,headRefOid,mergeable,mergeStateStatus,statusCheckRollup
git merge origin/main
# 충돌 시 해결한 파일을 git add한 뒤 git merge --continue 반복
# merge 완료 후 통합 검증 재실행
git status --short
git push origin local/task17:publish/task17
# 새 head SHA·검증 결과 보고 + merge 승인 재확인

# 5. 승인된 최신 head와 검증 상태 확인 후 merge commit 병합
gh pr view {PR번호} --json state,headRefOid,mergeable,mergeStateStatus,statusCheckRollup
gh pr merge {PR번호} \
  --merge \
  --match-head-commit {승인된 head SHA} \
  --subject "Task #17: task 제목 (PR #{PR번호})" \
  --body-file /tmp/task17-merge-body.md
gh pr view {PR번호} --json state,mergedAt,mergeCommit,closingIssuesReferences,url
# MERGED·merge commit·PR 연결 Issue 확인 후 task 완료 결과 보고

# 6. main → main PR (릴리즈 시)
gh pr create --base main --head main --title "Release: 제목"
gh pr review --approve
gh pr merge {PR번호} \
  --merge \
  --match-head-commit {승인된 head SHA} \
  --subject "Release: {version} (PR #{PR번호})" \
  --body-file /tmp/release-merge-body.md \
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

먼저 `git status --short --branch`로 현재 브랜치와 미커밋 변경을 확인한다. 다른 작업자의 변경이 있으면 되돌리지 말고, 새 작업은 분리 worktree에서 시작하는 쪽을 우선 검토한다. 이미 진행 중인 타스크와 같은 파일을 건드려야 한다면 작업지시자에게 충돌 범위를 공유하고 순서를 정한다. 대상이 아닌 worktree와 브랜치는 작업 범위에 포함하지 않는다.

### `origin/main`의 최신 변경을 작업 브랜치에 반영할 때

새 작업은 `git fetch origin` 직후 최신 `origin/main`을 기준으로 `local/taskN`을 만든다. 진행 중인 작업에서 `origin/main` merge는 작업지시자의 명시 요청이 있거나 진행이 불가능한 경우에만 수행한다. 최초 PR 게시 직전에도 단순히 `origin/main`이 전진했다는 이유만으로 merge하지 않는다.

이 절차에서 작업 브랜치 이력을 재작성하지 않는다. `git rebase origin/main`, `git pull --rebase`, task branch squash를 사용하지 않고, 실제 충돌이 있으면 merge 충돌 해결과 통합 검증을 수행한다.

### PR 생성 후 다른 PR이 먼저 merge되어 충돌할 때

먼저 `git fetch origin`과 PR의 `headRefOid`, `mergeable`, `mergeStateStatus`, 필수 검증 상태를 확인한다. 작업지시자가 명시 요청했거나 PR 상태가 실제 충돌을 나타내거나 `gh pr merge`가 실제 충돌로 거부된 경우에만 `local/taskN`에 최신 `origin/main`을 merge하고, 충돌 해결 후 전체 검증을 재실행한다. 게시된 `publish/taskN`은 일반 push로 갱신하며, push가 거부되면 force 옵션으로 우회하지 않고 원격 상태를 확인한다. 새 head SHA와 검증 결과를 보고해 merge 승인을 다시 확인하고, 충돌이 재발하면 같은 절차를 반복한다. 단순히 `origin/main`이 전진했다는 사실만으로 PR head를 갱신하지 않는다.

### 잘못된 브랜치를 원격에 push했을 때

원격에 `local/taskN`을 직접 올렸거나 잘못된 이름으로 push한 경우 즉시 추가 push를 멈춘다. 아직 PR을 만들지 않았다면 올바른 `publish/taskN` 브랜치를 새로 push하고, 잘못 올라간 원격 브랜치는 작업지시자 확인 후 삭제한다. 이미 PR을 만들었다면 PR base/head와 diff를 확인한 뒤, 새 PR을 만들지 기존 PR head를 보정할지 결정한다.

### PR 본문에 문서 링크를 넣을 때

PR 생성 명령, `--body-file`, SHA 고정 GitHub blob URL, 작업 문서 링크 형식은 [`pr_command_guide.md`](pr_command_guide.md)를 따른다. 이 Git 문서에는 브랜치 흐름과 PR 유형만 둔다.

## 관련 매뉴얼

- [`task_workflow_guide.md`](task_workflow_guide.md): 이슈 기반 타스크 시작, 단계 승인, 최종 보고, PR 게시 순서.
- [`document_structure_guide.md`](document_structure_guide.md): 계획서, 단계 보고서, 최종 보고서의 문서 위치와 파일명.
- [`pr_command_guide.md`](pr_command_guide.md): PR 생성 명령과 문서 링크 규칙.
- [`pr_process_guide.md`](pr_process_guide.md): PR 처리 entrypoint.
- [`release_update_protocol.md`](release_update_protocol.md): release/tag와 update protocol.
