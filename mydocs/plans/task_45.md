# 수행계획서 — Task #45

GitHub Issue: [#45](https://github.com/kdm1jkm/ttscore/issues/45)

## 목적

rebase merge된 PR 뒤에도 로컬 작업 브랜치를 일관되게 정리할 수 있도록, merge 후 정리 절차의 브랜치 삭제 규칙을 `git branch -D` 사용 가능 정책으로 명확히 한다. 동시에 기존 작업 폴더와 분리 worktree 디렉터리를 정리 대상에서 제외해 작업 환경이 의도치 않게 사라지지 않도록 한다.

## 배경

현재 `pr-merge-cleanup` 스킬은 로컬 작업 브랜치에 기본 삭제 명령 `git branch -d`를 제시하고 `-D`는 작업지시자 명시 승인 후에만 허용한다. rebase merge에서는 Git의 병합 여부 판정 때문에 정상적으로 반영된 작업도 `-d`로 삭제되지 않을 수 있다.

또한 같은 스킬은 분리 worktree를 제거하도록 안내한다. 작업지시자 요청에 따라 기존 작업 폴더는 삭제하지 않는 정책으로 전환한다. 실제 삭제 정책이 있는 진실 원천은 PR 게시 전 절차인 `task-final-report`가 아니라 PR merge 후 정리 절차인 `pr-merge-cleanup` 스킬이므로, 중복 규칙을 만들지 않고 해당 스킬을 수정 대상으로 삼는다.

## 범위

### 포함

- `mydocs/skills/pr-merge-cleanup/SKILL.md`의 로컬 작업 브랜치 삭제 지침을 `git branch -D local/task{N}` 기준으로 변경
- rebase merge에서도 `-D` 사용이 허용되는 이유와 적용 범위를 명확히 기술
- 기존 작업 폴더와 분리 worktree 디렉터리를 삭제하지 않는 정책으로 변경
- 보존된 worktree에서 대상 브랜치가 여전히 체크아웃된 경우, 폴더 삭제나 강제 조작 없이 상태를 보고하도록 절차와 검증 기준을 보완
- `task-final-report` 및 관련 운영 문서와의 책임 경계·표현 일관성 검토

### 제외

- 실제 로컬 브랜치, 원격 브랜치, worktree 또는 작업 폴더 삭제
- PR 생성·병합 방식 변경
- 제품 소스 코드·애플리케이션 동작 변경
- `task-final-report`에 중복된 삭제 규칙 추가
- 기존 작업 폴더의 자동 checkout·이동·이름 변경

## 설계 방향

- merge 후 브랜치 정리에서 대상 `local/task{N}` 브랜치를 삭제할 때는 `git branch -D`를 표준 명령으로 사용한다. 이는 rebase merge가 Git의 병합 이력 판정을 만족하지 않아도 제거할 수 있게 하기 위한 절차 정책이다.
- `git worktree remove`와 `git worktree prune`은 기존 작업 폴더를 삭제·정리할 수 있으므로 이 task의 정책에서 실행하지 않는다.
- 보존된 worktree가 대상 브랜치를 사용 중이면 Git이 브랜치 삭제를 거부할 수 있다. 이 경우 폴더나 worktree를 제거하지 않고, 브랜치가 보존되었음을 결과로 보고한다. 작업지시자 승인 없는 강제 상태 변경으로 성공을 가장하지 않는다.
- 삭제 지침의 진실 원천은 `mydocs/skills/pr-merge-cleanup/SKILL.md`로 유지한다. `task-final-report`는 PR 게시 전 절차이므로 삭제 정책을 복제하지 않고 책임 경계만 검토한다.

## 문서 위치 판단

이번 변경은 제품·사용자·기여자·외부 통합·API·아키텍처·로드맵 문서가 아니라 반복 적용되는 Hyper-Waterfall 운영 절차를 다룬다. 따라서 공식 문서 루트가 아닌 `mydocs/skills/`의 해당 스킬 진실 원천을 수정한다.

| 파일 | 분류 | 대상 독자 | 선택 위치 | 대안 위치 | 선택 이유 |
|---|---|---|---|---|---|
| `mydocs/skills/pr-merge-cleanup/SKILL.md` | 운영 절차 | 에이전트·내부 작업자 | `mydocs/skills/` | `mydocs/manual/` | 실행 가능한 반복 절차의 진실 원천은 스킬이며, 수동 매뉴얼에 중복 정책을 만들지 않는다. |
| `mydocs/orders/20260716.md` | 작업 산출물 | 내부 작업자 | `mydocs/orders/` | 해당 없음 | 당일 task 상태를 기록하는 표준 위치다. |
| `mydocs/plans/task_45.md` | 작업 산출물 | 내부 작업자·작업지시자 | `mydocs/plans/` | 해당 없음 | 이슈 기반 수행계획서의 표준 위치다. |

## 예상 변경 파일

신규:

- `mydocs/orders/20260716.md`
- `mydocs/plans/task_45.md`
- `mydocs/plans/task_45_impl.md`
- `mydocs/working/task_45_stage{N}.md`
- `mydocs/report/task_45_report.md`

수정:

- `mydocs/skills/pr-merge-cleanup/SKILL.md`

## 잠정 단계

- **Stage 1 — merge 후 정리 정책 수정**
  - `pr-merge-cleanup` 스킬의 브랜치 삭제 명령, worktree 보존 규칙, 금지 사항을 수정한다.
  - rebase merge 상황에서 `-D` 기준이 명확하고 기존 작업 폴더 삭제 명령이 남아 있지 않은지 확인한다.
- **Stage 2 — 절차 책임 경계 검토**
  - `task-final-report`, Git 워크플로우 매뉴얼 및 변경 스킬의 역할이 중복·모순되지 않는지 검토한다.
  - 동일 정책을 설명하는 곳에 모순이 발견된 경우에만 최소 범위로 보정한다.
- **Stage 3 — 통합 검증과 결과 정리**
  - 검색 기반 검증과 diff 점검으로 수용 기준을 확인하고, 단계·최종 보고 산출물을 작성한다.
  - 실제 브랜치·worktree·작업 폴더가 삭제되지 않았음을 확인한다.

## 검증 계획

### 단계별 검증

- Stage 1
  - `rg -n -- '-d|git branch -D|worktree remove|worktree prune|작업 폴더' mydocs/skills/pr-merge-cleanup/SKILL.md`
  - `git diff --check`
- Stage 2
  - `rg -n -- 'pr-merge-cleanup|git branch -d|git branch -D|worktree remove' mydocs/manual mydocs/skills/task-final-report`
  - 책임 경계와 상호 참조를 수동 검토한다.
- Stage 3
  - `git diff --check`
  - `git status --short`
  - `git worktree list`와 `git branch --show-current`으로 실제 정리 명령이 실행되지 않았음을 확인한다.

### 통합 검증

- 로컬 작업 브랜치 삭제에 `git branch -D local/task{N}` 사용 가능 정책이 명확하다.
- 기존 작업 폴더와 분리 worktree 디렉터리를 삭제하지 않는 정책이 명확하다.
- 브랜치가 보존 worktree에 체크아웃된 경우의 제한과 결과 보고 기준이 명확하다.
- `task-final-report`와 `pr-merge-cleanup`의 책임 경계가 모순되지 않는다.
- `git diff --check`가 경고 없이 통과한다.

## 리스크

- **보존된 worktree가 대상 브랜치를 사용 중인 경우**: Git은 해당 브랜치의 `-D` 삭제를 거부할 수 있다. 폴더 보존 원칙을 우선해 작업 폴더를 제거하거나 상태를 강제로 바꾸지 않고, 보존 사실을 결과로 보고한다.
- **정책 중복으로 인한 불일치**: 삭제 규칙은 `pr-merge-cleanup` 스킬에만 두고, 인접 절차는 책임 경계만 확인한다.
- **강제 삭제의 오해**: `-D`는 브랜치 참조 삭제 정책이며 작업 폴더 삭제 권한이 아님을 명시한다.

## 승인 요청 사항

- 로컬 작업 브랜치 삭제 시 `git branch -D local/task{N}`를 표준 명령으로 채택하는 범위
- 기존 작업 폴더와 분리 worktree 디렉터리를 삭제하지 않는 범위
- 보존된 worktree가 대상 브랜치를 체크아웃한 경우, 폴더를 건드리지 않고 브랜치를 보존·보고하는 처리 방향
- 삭제 정책의 진실 원천을 `mydocs/skills/pr-merge-cleanup/SKILL.md`로 한정하고 `task-final-report`에는 중복 규칙을 추가하지 않는 방향

승인되면 `task_45_impl.md`에서 단계별 산출물, 검증 명령, 커밋 메시지를 구체화한다.
