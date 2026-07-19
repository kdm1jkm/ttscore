# 수행계획서

GitHub Issue: [#95](https://github.com/kdm1jkm/ttscore/issues/95)

## 목적

Worktree 기반 작업 환경에서 PR merge 후 `main`이 다른 worktree에 체크아웃되어 현재 worktree에서 전환할 수 없는 경우에도, 현재 상태를 detached HEAD로 전환한 뒤 병합된 `local/taskN` 브랜치를 안전하게 정리할 수 있도록 Hyper-Waterfall의 정리 절차를 보완한다.

## 배경

현재 `pr-merge-cleanup` Skill은 `main`으로 전환한 뒤 로컬 task 브랜치를 삭제하는 흐름을 전제로 한다. 그러나 worktree를 병렬로 사용하는 환경에서는 `main`이 기존 worktree에 연결되어 있어 현재 worktree의 `git checkout main`이 실패할 수 있다. 이 경우 기존 worktree를 제거하거나 강제 브랜치 삭제를 하지 않고도 정리를 완료할 수 있는 명시적인 fallback이 필요하다.

이번 task는 제품 코드가 아닌 Hyper-Waterfall 운영 Skill과 관련 매뉴얼의 반복 적용 절차를 수정한다. 근거 이슈는 [#95](https://github.com/kdm1jkm/ttscore/issues/95)이다.

## 범위

### 포함

- `mydocs/skills/pr-merge-cleanup/SKILL.md`에 `main` 전환 실패 시 현재 worktree를 detached HEAD로 전환하는 fallback 추가
- detached 상태에서 승인된 PR head SHA와 squash `mergeCommit` 반영을 확인한 뒤 `local/taskN`을 조건부 `git branch -D`로 삭제하는 조건·순서·검증 기준 명시
- `mydocs/manual/git_workflow_guide.md`의 worktree 기반 정리 규칙과 Skill 절차 정합성 보완
- 기존 worktree 보존, 비강제 삭제, 실패 시 보고 원칙 유지
- 임시 Git 저장소와 worktree를 이용한 절차 재현 검증

### 제외

- 제품 코드, 사용자 기능, API, 데이터 모델 변경
- 기존 worktree 디렉터리 제거, `git worktree remove`, `git worktree prune` 실행
- 조건 확인 없이 실행하는 `git branch -D`를 통한 강제 삭제
- 다른 task 브랜치, 원격 `publish/taskN` 정책, PR merge 전략 변경
- 공식 제품 문서 루트 신규 선택 또는 제품 문서 작성

## 설계 방향

- 정상 경로에서는 최신 `main` 복귀 후 PR의 `mergeCommit`과 승인된 `headRefOid`를 확인하고 조건부 `git branch -D local/taskN`을 실행한다.
- `main` 전환이 worktree 점유로 실패하는 경우에는 `git switch --detach HEAD`를 실행하고, 최신 `origin/main`에 squash `mergeCommit`이 포함되며 승인된 `headRefOid`가 `local/taskN`의 tip과 같은지 확인한 뒤 동일한 조건부 삭제를 수행한다.
- detached fallback은 현재 worktree의 브랜치 연결만 해제하며, 기존 `main` worktree와 다른 분리 worktree는 보존한다.
- `MERGED`·`mergeCommit`·승인 head SHA·detached 상태·worktree 비점유 조건 중 하나라도 충족하지 않으면 삭제하지 않고 원인과 보존 대상을 보고한다.
- 검증 결과는 정상 경로에서 `main`, fallback 경로에서 detached HEAD임을 각각 명시할 수 있도록 구분한다.

## 문서 위치 판단

이번 task는 제품·사용자·기여자·외부 통합·API·아키텍처·로드맵 문서를 수정하지 않는다. 반복 적용되는 Hyper-Waterfall 운영 절차와 Agent Skill만 수정하므로 공식 문서 루트 판단은 해당 없음이다.

| 파일 | 분류 | 대상 독자 | 선택 위치 | 대안 위치 | 선택 이유 |
|---|---|---|---|---|---|
| `mydocs/skills/pr-merge-cleanup/SKILL.md` | Agent Skill | Codex·Claude Code·작업자 | `mydocs/skills/` | 공식 문서 루트 | PR merge 후 정리 자동화 절차의 진실 원천이다. |
| `mydocs/manual/git_workflow_guide.md` | 운영 매뉴얼 | 작업자·에이전트 | `mydocs/manual/` | `docs/` | worktree와 브랜치 운용에 대한 반복 적용 기준이며 제품 문서가 아니다. |

## 예상 변경 파일

신규:

- 없음

수정:

- `mydocs/skills/pr-merge-cleanup/SKILL.md`
- `mydocs/manual/git_workflow_guide.md`

이번 task 산출물:

- `mydocs/orders/20260719.md`
- `mydocs/plans/task_95.md`
- `mydocs/plans/task_95_impl.md`
- `mydocs/working/task_95_stage{N}.md`
- `mydocs/report/task_95_report.md`

## 잠정 단계

- **Stage 1 — 정리 절차와 worktree fallback 설계**
  - `pr-merge-cleanup`의 정상 경로·fallback 경로·실패 보고 기준을 구체화한다.
  - `git_workflow_guide`와의 중복·모순 여부를 확인한다.
- **Stage 2 — Skill 및 운영 매뉴얼 반영**
  - 승인된 설계에 따라 두 문서를 수정한다.
  - 조건부 `git branch -D`, 검증 명령, detached 상태의 결과 표현을 정합화한다.
- **Stage 3 — 재현 검증 및 문서 품질 확인**
  - 임시 Git 저장소에서 `main` 점유 worktree, squash merge 반영, detached 전환, 조건부 `git branch -D`, worktree 보존을 재현한다.
  - 문서 diff와 `git diff --check`를 검증하고 단계 보고서를 작성한다.

## 검증 계획

### 단계별 검증

- Stage 1
  - 현재 `pr-merge-cleanup` 및 `git_workflow_guide`의 브랜치·worktree 규칙을 대조한다.
  - 정상 경로와 fallback 경로의 전제·종료 상태가 구분되는지 확인한다.
- Stage 2
  - 문서 내 `git checkout main`, `git switch --detach HEAD`, 조건부 `git branch -D`, squash `mergeCommit`, worktree 보존 규칙을 상호 검토한다.
  - `git diff --check`를 실행한다.
- Stage 3
  - 임시 Git 저장소에서 `main`이 다른 worktree에 체크아웃된 상태와 squash merge 결과를 만들고 현재 task worktree의 detached 전환과 조건부 로컬 브랜치 삭제를 확인한다.
  - `git worktree list`로 기존 worktree가 보존되는지 확인한다.
  - 본 task는 Next.js 서버·제품 코드 변경이 없으므로 Issue #95 기준 포트 `10095`를 사용하는 `pnpm dev`/`pnpm start` 검증은 해당 없음이다.

### 통합 검증

- 정상 경로에서는 정리 후 `git branch --show-current`가 `main`이다.
- fallback 경로에서는 정리 후 `git branch --show-current`가 빈 값이고 detached 상태임을 확인할 수 있다.
- `local/task95`와 원격 `publish/task95` 정리 규칙이 기존 PR 절차와 충돌하지 않는다.
- 기존 worktree와 분리 worktree 디렉터리를 제거하지 않는다.
- `git status --short`가 PR 준비 전 빈 출력이다.
- `git diff --check`가 경고 없이 통과한다.

## 리스크

- **브랜치 삭제 조건 오판**: squash merge에서는 source branch가 `main`의 조상이 아닐 수 있으므로 `MERGED`·`mergeCommit`·승인 head SHA·detached 상태·worktree 비점유를 모두 확인한 경우에만 `git branch -D`를 허용하고, 그 외에는 보존한다.
- **worktree 보존 규칙 모호성**: detached 전환 대상과 보존 대상이 혼동될 수 있으므로 절차에 현재 worktree와 기존 worktree의 역할을 구분해 적는다.
- **문서 간 불일치**: Skill과 매뉴얼의 명령·검증 결과가 달라질 수 있으므로 같은 Stage에서 함께 대조하고 검증한다.

## 승인 요청 사항

- `mydocs/skills/pr-merge-cleanup/SKILL.md`와 `mydocs/manual/git_workflow_guide.md`를 수정 대상으로 승인해 주십시오.
- `main` 전환 실패 시 현재 worktree를 `git switch --detach HEAD`로 전환한 뒤 안전 삭제를 시도하는 설계를 승인해 주십시오.
- 기존 worktree 제거와 조건 없는 `git branch -D`를 계속 금지하고, 최신 squash 정책의 제한된 삭제 조건을 적용하는 범위를 승인해 주십시오.

승인되면 `task_95_impl.md`에서 단계별 산출물, 검증 명령, 커밋 메시지를 구체화한다.
