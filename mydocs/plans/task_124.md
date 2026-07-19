# 수행계획서

GitHub Issue: [#124](https://github.com/kdm1jkm/ttscore/issues/124)

## 목적

Hyper-Waterfall의 PR merge 후 정리 단계를 현재 저장소의 운영 정책과 일치시킨다. `publish/task{N}` 원격 브랜치는 GitHub 정책에 따라 자동 삭제되는 것으로 간주하고 직접 삭제하지 않으며, `local/task{N}` 작업 worktree와 브랜치는 worktrunk의 `wt remove`로 정리하는 기준을 확정한다.

현재 작업 폴더에 먼저 반영된 세 문서의 미커밋 변경을 Issue #124의 승인된 범위 안에서 재검토하고, 수행계획서 승인 이후 단계별 검증과 보고 절차를 거쳐 확정한다.

## 배경

기존 `AGENTS.md`, `mydocs/skills/pr-merge-cleanup/SKILL.md`, `mydocs/manual/git_workflow_guide.md`는 PR merge 후 `publish/task{N}` 원격 브랜치를 직접 삭제하고, `local/task{N}`을 `git branch -D`로 정리하거나 worktree를 보존하는 경로를 설명했다. 이 규칙은 GitHub의 merged PR head 브랜치 자동 삭제 정책 및 worktrunk의 worktree·브랜치 동시 정리 기능과 맞지 않는다.

관련 기존 작업으로 worktree에서 main 전환 불가 시 fallback을 다룬 [Issue #95](https://github.com/kdm1jkm/ttscore/issues/95), origin/main merge 절차를 통일한 [Issue #117](https://github.com/kdm1jkm/ttscore/issues/117), 최종 PR 절차를 문서화한 [Issue #56](https://github.com/kdm1jkm/ttscore/issues/56)을 참고한다. 이번 task는 해당 문서들의 후속 정합화이며 제품 기능 변경은 포함하지 않는다.

## 범위

### 포함

- `AGENTS.md`의 PR merge 후 cleanup 규칙을 `wt remove local/task{N} --foreground` 기준으로 정합화
- `mydocs/skills/pr-merge-cleanup/SKILL.md`에서 publish 브랜치 직접 삭제 절차를 제거하고 worktrunk 기반 local 작업 worktree·브랜치 정리 절차를 명시
- `mydocs/manual/git_workflow_guide.md`의 브랜치 용어, merge 후 정리, FAQ를 같은 정책으로 정합화
- worktrunk의 squash merge·patch-id 안전성 검사, `--foreground` 동작, 안전성 검사 실패 시 우회 금지 규칙을 문서에 반영
- 문서 간 금지 명령·정리 명령·보존 대상의 정적 대조와 Markdown diff 검증

### 제외

- 제품 코드, UI, API, 데이터 모델 변경
- GitHub 저장소 설정이나 자동 삭제 정책 자체의 변경
- 실제 PR merge 또는 실제 task worktree 삭제 실행
- `publish/task{N}` 최초 push·PR 생성·merge 절차 변경
- `task-register` Issue 등록 절차 자체의 변경
- 공식 제품 문서 루트 신규 선택이나 제품 사용자 문서 작성

## 설계 방향

- `publish/task{N}`는 PR merge 후 GitHub가 자동 삭제하므로 cleanup Skill에서 삭제 명령과 원격 존재 확인을 수행하지 않는다. 정책과 실제 원격 상태가 다르면 직접 삭제하지 않고 보고한다.
- `local/task{N}` cleanup의 단일 실행 경로는 `wt remove local/task{N} --foreground`로 한다. worktrunk가 기본 브랜치와의 squash merge·patch-id 등을 검사하므로 직접 SHA 비교와 `git branch -D`를 기본 절차로 사용하지 않는다.
- `wt remove`의 안전성 검사 또는 미커밋 변경으로 실패하면 `-f`, `-D`, `git branch -D`, `git worktree remove/prune`, 파일 시스템 삭제로 우회하지 않는다. 실패 원인과 보존된 worktree·브랜치를 보고한다.
- 대상 task worktree는 worktrunk 정리 대상이지만, 대상이 아닌 작업자의 worktree·브랜치와 메인 worktree는 보존한다.
- 기존 미커밋 변경은 되돌리거나 덮어쓰지 않고, 본 계획의 승인된 범위에 포함된 문서 변경으로 검토한다.

## 문서 위치 판단

이번 task는 제품·사용자·기여자·외부 통합·API·아키텍처·로드맵 문서를 변경하지 않는다. Hyper-Waterfall 에이전트 절차의 진실 원천인 `mydocs/skills/`, 저장소 운영 규칙인 `AGENTS.md`, 내부 브랜치 운영 매뉴얼인 `mydocs/manual/`을 사용한다.

| 파일 | 분류 | 대상 독자 | 선택 위치 | 대안 위치 | 선택 이유 |
|---|---|---|---|---|---|
| `AGENTS.md` | 저장소 에이전트 운영 규칙 | Codex·Claude Code·작업자 | 저장소 루트 | `mydocs/manual/` | 모든 에이전트가 먼저 읽는 전역 규칙이다. |
| `mydocs/skills/pr-merge-cleanup/SKILL.md` | Agent Skill | Codex·Claude Code·작업자 | `mydocs/skills/` | 공식 문서 루트 | PR merge 후 cleanup 자동화 절차의 진실 원천이다. |
| `mydocs/manual/git_workflow_guide.md` | 운영 매뉴얼 | 작업자·에이전트 | `mydocs/manual/` | 공식 문서 루트 | 브랜치와 worktree 운용의 반복 적용 기준이다. |

## 예상 변경 파일

신규:

- `mydocs/plans/task_124.md`
- `mydocs/plans/task_124_impl.md`
- `mydocs/working/task_124_stage1.md`
- `mydocs/working/task_124_stage2.md`
- `mydocs/working/task_124_stage3.md`
- `mydocs/report/task_124_report.md`

수정:

- `AGENTS.md`
- `mydocs/skills/pr-merge-cleanup/SKILL.md`
- `mydocs/manual/git_workflow_guide.md`

이번 task 산출물:

- 수행계획서와 구현계획서
- 단계별 완료보고서 3개
- 최종 결과보고서
- 승인된 문서 변경과 정적 검증 결과

## 잠정 단계

- **Stage 1 — 정리 정책과 worktrunk 동작 기준 확정**
  - GitHub 자동 삭제 정책, 기존 문서의 충돌 지점, `wt remove`의 squash·patch-id 안전성 검사와 `--foreground` 사용 기준을 대조한다.
  - 대상 task worktree만 정리하고 다른 worktree는 보존하는 종료 상태와 실패 보고 기준을 확정한다.
- **Stage 2 — Skill·운영 규칙·브랜치 매뉴얼 정합화**
  - 승인된 설계에 따라 세 대상 파일의 기존 미커밋 변경을 검토·보완한다.
  - publish 직접 삭제, detached fallback, 직접 Git 삭제 명령과 새 worktrunk 절차 사이의 모순을 제거한다.
- **Stage 3 — 정적 검증과 문서 인계**
  - 금지 명령과 정리 명령의 잔존 문구를 대상 파일 기준으로 대조하고 `git diff --check`를 실행한다.
  - `wt remove --help`의 문서 근거를 확인하고 단계 보고서·최종 보고서에 검증 결과와 제한 사항을 기록한다.

## 검증 계획

### 단계별 검증

- Stage 1
  - `wt remove --help`에서 branch 인자, `--foreground`, squash merge·patch-id 안전성 검사와 `-D` 강제 삭제 의미를 확인한다.
  - `gh issue view 124 --repo kdm1jkm/ttscore --json number,title,state,labels`로 Issue가 `OPEN`이고 `documentation` label인지 확인한다.
- Stage 2
  - `rg -n -i "git push origin --delete publish|git branch -D local/task|detached fallback|git worktree remove|git worktree prune|wt remove" AGENTS.md mydocs/skills/pr-merge-cleanup/SKILL.md mydocs/manual/git_workflow_guide.md`
  - 세 파일의 publish 자동 삭제, local `wt remove`, 대상 외 worktree 보존 규칙을 수동 대조한다.
- Stage 3
  - `git diff --check`
  - `git status --short`로 의도한 문서와 보고서 외 변경이 없는지 확인한다.
  - 실제 `wt remove`, 원격 브랜치 삭제, 파일 시스템 삭제는 실행하지 않는다.

### 통합 검증

- 세 대상 문서가 같은 cleanup 정책을 설명한다.
- `publish/task{N}` 직접 삭제 명령과 local task 직접 강제 삭제 절차가 활성 절차로 남아 있지 않다.
- `wt remove local/task{N} --foreground`가 local task worktree·브랜치 정리의 표준 명령으로 명시돼 있다.
- Issue #124의 수용 기준별 검증 결과가 최종 보고서에 기록된다.
- 이 task는 제품 코드를 변경하지 않으므로 Next.js 서버 검증은 해당 없음이다. 서버 검증이 추가로 필요해질 경우 Issue 번호 기준 포트 `10124`를 사용한다.
- `git status --short`가 PR 준비 전 빈 출력이다.
- `git diff --check`가 경고 없이 통과한다.

## 리스크

- **worktrunk 버전·환경 차이**: `wt remove`의 실제 옵션이나 안전성 판단이 환경별로 다를 수 있다. 현재 설치된 `wt remove --help`를 기준으로 문서화하고, 실행 실패 시 강제 삭제로 우회하지 않고 원인을 보고한다.
- **기존 미커밋 변경의 선행 반영**: 계획 승인 전에 문서 변경이 작업 폴더에 존재한다. 해당 변경을 되돌리지 않고 Issue #124의 범위·수용 기준과 대조한 뒤 필요한 최소 수정만 남긴다.
- **GitHub 자동 삭제 정책 불일치**: 원격 브랜치가 자동 삭제되지 않을 수 있다. cleanup 단계에서 직접 삭제하지 않고 정책 불일치와 원격 상태를 보고한다.

## 승인 요청 사항

- Issue #124 범위에 따라 `AGENTS.md`, `mydocs/skills/pr-merge-cleanup/SKILL.md`, `mydocs/manual/git_workflow_guide.md`를 수정하는 범위를 승인해 주십시오.
- `publish/task{N}` 직접 삭제를 제거하고 `local/task{N}` 정리를 `wt remove local/task{N} --foreground`로 표준화하는 설계 방향을 승인해 주십시오.
- 대상 task worktree는 worktrunk로 정리하되, 대상이 아닌 worktree와 브랜치를 보존하고 안전성 검사 실패 시 강제 삭제하지 않는 예외 처리를 승인해 주십시오.

승인되면 `task_124_impl.md`에서 단계별 산출물, 검증 명령, 커밋 메시지를 구체화한다.
