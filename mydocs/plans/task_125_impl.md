# 구현계획서

수행계획서: [`task_125.md`](task_125.md)
GitHub Issue: [#125](https://github.com/kdm1jkm/ttscore/issues/125)

## 단계 개요

| Stage | 제목 | 주요 산출 | 검증 |
|---|---|---|---|
| 1 | 에이전트 진입점과 Skill의 merge 동기화 규칙 보강 | `AGENTS.md`, `mydocs/skills/task-start/SKILL.md`, `mydocs/skills/task-final-report/SKILL.md` | `origin/main` merge 표준·rebase 금지 문맥 대조, `git diff --check` |
| 2 | 운영 매뉴얼과 회귀 기록 정합화 | `mydocs/manual/*.md`, `mydocs/troubleshootings/task_125_merge_sync_policy.md` | 활성 절차 교차 검색, 작업 브랜치 merge와 PR squash merge 구분 확인 |
| 3 | 로컬 정책 검증 자동화와 최종 감사 | `scripts/verify-git-sync-policy.mjs`, `package.json`, 관련 매뉴얼 보완 | `pnpm verify:git-policy`, 전체 `rg`, `git diff --check` |

## 문서 위치 확인

수행계획서의 문서 위치 판단과 Stage 산출물 경로는 다음과 같이 일치한다. 제품 공식 문서 루트에는 변경을 추가하지 않는다.

| 파일 | 수행계획서상 선택 위치 | Stage 산출물 경로 | 일치 여부 | 비고 |
|---|---|---|---|---|
| `AGENTS.md` | 저장소 루트 에이전트 운영 규칙 | `AGENTS.md` | OK | 모든 에이전트의 진입점이다. |
| `mydocs/manual/*.md` | `mydocs/manual/` 운영 매뉴얼 | `mydocs/manual/git_workflow_guide.md`, `mydocs/manual/task_workflow_guide.md`, 필요 시 `mydocs/manual/pr_command_guide.md` | OK | 브랜치·검증 절차의 진실 원천이다. |
| `mydocs/skills/*/SKILL.md` | `mydocs/skills/` Agent Skill | `mydocs/skills/task-start/SKILL.md`, `mydocs/skills/task-final-report/SKILL.md` | OK | 실행 가능한 task 절차의 원본이다. |
| `mydocs/troubleshootings/task_125_merge_sync_policy.md` | `mydocs/troubleshootings/` 재발 방지 기록 | `mydocs/troubleshootings/task_125_merge_sync_policy.md` | OK | 사건 맥락을 일반 운영 매뉴얼과 분리한다. |
| `scripts/verify-git-sync-policy.mjs` | 저장소 로컬 검증 스크립트 | `scripts/verify-git-sync-policy.mjs` | OK | 제품 기능이 아닌 저장소 운영 검증 도구다. |

## Stage 1 — 에이전트 진입점과 Skill의 merge 동기화 규칙 보강

### 산출물

신규:

- `mydocs/working/task_125_stage1.md`

수정:

- `AGENTS.md`
- `mydocs/skills/task-start/SKILL.md`
- `mydocs/skills/task-final-report/SKILL.md`

### 변경 내용

- `AGENTS.md`에 작업 브랜치의 `origin/main` 동기화 표준을 `git fetch origin` 후 `git merge origin/main`으로 명시하고, rebase를 동기화·최신화 수단으로 사용하지 않는다는 금지 규칙을 진입점에 둔다.
- `AGENTS.md`에서 새 작업 브랜치 생성, 진행 중 작업 브랜치 최신화, 최초 게시 전 통합 merge를 구분하고, PR 최종 반영의 squash merge와 혼동하지 않도록 표현한다.
- `task-start` Skill의 기준 커밋 확인과 브랜치 생성 절차에 merge 기반 정책과 rebase 금지를 보강한다. 기존 `origin/main` 기준점과 clean working tree 확인 순서는 보존한다.
- `task-final-report` Skill의 최초 게시 전 merge 및 실제 충돌 대응 절차에 같은 정책을 반영하고, `--rebase` 또는 rebase 기반 동기화를 표준 경로로 해석할 여지를 제거한다.
- 제품 코드, GitHub 설정, 전역 Skill은 수정하지 않는다.

### 검증

```bash
rg -n -i "git fetch origin|git merge origin/main|git rebase|rebase.*origin/main|origin/main.*rebase|--rebase|squash" AGENTS.md mydocs/skills/task-start/SKILL.md mydocs/skills/task-final-report/SKILL.md
git diff --check
```

검색 결과에서 `rebase` 또는 `--rebase`가 금지·오류 예시로만 남고, `origin/main` 동기화 표준이 `git merge origin/main`으로 읽히는지 수동 대조한다. 실패한 검증은 Stage 1 완료로 처리하지 않는다.

### 커밋

```text
Task #125 Stage 1: 에이전트 진입점과 Skill의 merge 동기화 규칙 보강
```

단계 산출물과 `mydocs/working/task_125_stage1.md`를 함께 커밋한다. 커밋 전 단계 보고서의 검증 결과와 미해결 사항을 확인한다.

## Stage 2 — 운영 매뉴얼과 회귀 기록 정합화

### 산출물

신규:

- `mydocs/working/task_125_stage2.md`
- `mydocs/troubleshootings/task_125_merge_sync_policy.md`

수정:

- `mydocs/manual/git_workflow_guide.md`
- `mydocs/manual/task_workflow_guide.md`
- `mydocs/manual/pr_command_guide.md` (교차 검토 결과 활성 절차 보완이 필요한 경우에만)

### 변경 내용

- `git_workflow_guide.md`에서 `origin/main`을 작업 브랜치에 반영하는 표준을 merge로 통일하고, 작업 브랜치 merge와 main 대상 PR의 squash merge를 별도 절차로 설명한다.
- `task_workflow_guide.md`에서 타스크 시작·진행 중 최신화·최초 게시 전 통합의 승인 경계를 merge 기반으로 고정한다. 로컬 정책 검증 명령 또는 Stage 3 검증 스크립트의 실행 위치도 기록한다.
- `pr_command_guide.md`는 `rebase` 문구가 표준 동기화로 오해될 수 있는지 검토한다. 금지 옵션을 설명하는 문맥은 보존하되, 실제 표준 명령처럼 읽히는 문장은 merge 기반으로 최소 수정한다.
- `task_125_merge_sync_policy.md`에는 Task #121 회귀의 증상, 재현 조건, 원인, 해결, 재발 방지, 검증, 참고를 기록한다. 실제 rebase를 실행했다는 사실로 확대하지 않는다.
- 과거 보고서나 작업 기록을 일괄 수정하지 않고, 활성 절차에 필요한 최소 범위만 변경한다.

### 검증

```bash
rg -n -i "origin/main|git fetch origin|git merge origin/main|rebase|--rebase|squash" AGENTS.md mydocs/manual mydocs/skills
rg -n "^## 증상|^## 재현 조건|^## 원인|^## 해결|^## 재발 방지|^## 검증|^## 참고" mydocs/troubleshootings/task_125_merge_sync_policy.md
git diff --check
```

활성 절차에서 `rebase`가 표준 동기화 명령으로 제시되지 않는지, 금지·오류 예시는 허용되는 설명인지 수동 판정한다. 작업 브랜치의 `origin/main` merge와 PR squash merge의 목적·시점·승인 경계가 세 매뉴얼에서 충돌하지 않아야 한다.

### 커밋

```text
Task #125 Stage 2: 운영 매뉴얼과 merge 정책 회귀 기록 정합화
```

단계 산출물과 `mydocs/working/task_125_stage2.md`를 함께 커밋한다. Stage 1 승인 후에만 이 Stage를 시작한다.

## Stage 3 — 로컬 정책 검증 자동화와 최종 감사

### 산출물

신규:

- `scripts/verify-git-sync-policy.mjs`
- `mydocs/working/task_125_stage3.md`

수정:

- `package.json`
- `mydocs/manual/task_workflow_guide.md` (검증 스크립트 실행 명령을 문서화할 때)

### 변경 내용

- Node 표준 라이브러리만 사용하는 `scripts/verify-git-sync-policy.mjs`를 추가한다. 검사 대상은 활성 `AGENTS.md`, `mydocs/manual/`, `mydocs/skills/`로 제한한다.
- 스크립트는 핵심 진입점에 `git fetch origin`과 `git merge origin/main`이 존재하는지 확인하고, 활성 절차 문맥의 `git rebase origin/main`, `git pull --rebase`, rebase 기반 `origin/main` 동기화가 남아 있으면 실패한다.
- 금지 예시나 재발 방지 설명의 `rebase` 언급을 활성 절차로 오인하지 않도록 검사 규칙과 제외 문맥을 코드 주석·출력 메시지로 명확히 한다. 과거 보고서와 `mydocs/troubleshootings/`는 자동 검사 대상에서 제외하고, 전체 교차 검색은 수동 검증으로 수행한다.
- `package.json`에 `verify:git-policy` 명령을 추가하고, `task_workflow_guide.md`에 실행 명령과 검사 범위를 기록한다.
- 스크립트 실행 결과와 전체 수용 기준을 Stage 3 보고서에 기록한다. 제품 테스트와 Next.js 서버는 실행하지 않는다.

### 검증

```bash
pnpm verify:git-policy
rg -n -i "git rebase origin/main|git pull --rebase|rebase.*origin/main|origin/main.*rebase" AGENTS.md mydocs/manual mydocs/skills
rg -n -i "git fetch origin|git merge origin/main|squash|rebase" AGENTS.md mydocs/manual mydocs/skills
git diff --check
git status --short
```

첫 번째 `rg` 결과는 금지·검출 규칙 자체를 제외하고 활성 표준 절차가 없어야 한다. 두 번째 결과는 merge 표준과 PR squash merge가 존재하고, rebase 문구가 금지 또는 설명 문맥인지 수동 확인한다. `git status --short`에는 승인된 Stage 3 산출물과 보고서 외 변경이 없어야 한다.

### 커밋

```text
Task #125 Stage 3: 로컬 merge 정책 검증과 최종 감사 추가
```

단계 산출물과 `mydocs/working/task_125_stage3.md`를 함께 커밋한다. 모든 Stage 커밋 후 최종 결과보고서와 PR 게시 절차는 `task-final-report` 승인 시점에 진행한다.

## 검증

- 각 Stage의 명령은 해당 단계 보고서 작성 전에 실행한다.
- `pnpm verify:git-policy`가 활성 문서의 merge 기반 동기화 정책과 rebase 금지 규칙을 검사한다.
- `rg` 결과는 자동 검사 결과만으로 해석하지 않고, 금지 예시·역사적 설명·활성 절차를 문맥별로 수동 대조한다.
- 실패한 검증 상태에서는 단계 보고서와 커밋을 완료하지 않는다.
- 계획 범위를 벗어난 파일 변경이 필요하면 먼저 구현계획서를 갱신하고 작업지시자 승인을 받는다.
- 제품 코드 변경이 없으므로 Next.js 서버 검증은 해당 없음이다. 필요해질 경우 Issue #125 기준 포트 `10125`를 사용한다.

## 커밋

- Stage 1: `Task #125 Stage 1: 에이전트 진입점과 Skill의 merge 동기화 규칙 보강`
- Stage 2: `Task #125 Stage 2: 운영 매뉴얼과 merge 정책 회귀 기록 정합화`
- Stage 3: `Task #125 Stage 3: 로컬 merge 정책 검증과 최종 감사 추가`
- 각 단계 커밋에는 해당 단계 소스 산출물과 `mydocs/working/task_125_stage{N}.md`를 함께 포함한다.
- 최종 결과보고서와 PR 게시 커밋은 모든 Stage 승인 후 `task-final-report` 절차에 따른다.

## 단계 의존성

- Stage 1은 승인된 수행계획을 구현계획서로 구체화한 뒤 시작한다.
- Stage 2는 Stage 1 소스 변경·검증·단계 보고서가 승인된 후 진행한다.
- Stage 3은 Stage 2 소스 변경·검증·단계 보고서가 승인된 후 진행한다.
- 최종 결과보고서 작성과 최초 게시 전 `origin/main` merge는 Stage 3 승인 후 별도 `task-final-report` 절차로 진행한다.

## 위험과 대응

- **정적 검사 오탐**: `rebase`가 금지 예시나 사건 기록에 등장할 수 있다. 검사 대상 경로와 활성 명령 패턴을 제한하고, Stage별 문맥 수동 검토를 병행한다.
- **문서 간 표현 불일치**: 한 파일만 merge 정책으로 바뀌면 회귀가 남는다. Stage 3에서 전체 활성 경로를 자동·수동으로 교차 검증한다.
- **검증 스크립트의 정책 과잉 해석**: 스크립트가 문서 서술을 실제 실행 절차로 잘못 판단할 수 있다. 표준 라이브러리 기반의 좁은 검사 규칙을 사용하고, 실패 시 임의로 예외를 추가하지 않고 규칙 변경을 검토한다.
- **계획 승인 경계 위반**: Stage 승인 전에 다음 Stage 파일을 수정할 수 있다. 각 Stage 시작 전에 현재 승인 상태와 `git status --short`를 확인하고, 승인되지 않은 변경은 시작하지 않는다.

## 승인 요청 사항

- Stage 1~3 분할과 각 단계의 산출물·검증·커밋 메시지를 승인해 주십시오.
- Stage 3에서 Node 표준 라이브러리 기반 `scripts/verify-git-sync-policy.mjs`와 `pnpm verify:git-policy` 명령을 추가하는 범위를 승인해 주십시오.
- `rebase` 금지 예시와 활성 표준 절차를 정적 검사와 수동 문맥 검토로 함께 판정하는 검증 방식을 승인해 주십시오.

승인되면 Stage 1 구현과 검증을 시작하고, 단계 완료 후 `task-stage-report` 절차로 보고서를 작성해 다음 단계 승인을 요청한다.

## 계획 보정 — Stage 3 검증 방식

PR 검토에서 `scripts/verify-git-sync-policy.mjs`가 `mydocs/skills/` 전체 문서를 해석하고 `package.json` 실행 명령으로 강제하는 방향은 범위와 유지보수 비용이 과하다고 판단했다. 작업지시자 승인에 따라 다음과 같이 보정한다.

- `scripts/verify-git-sync-policy.mjs`와 `package.json`의 `verify:git-policy` 명령은 최종 구현에서 제거한다.
- `mydocs/manual/task_workflow_guide.md`에는 대상 경로와 패턴을 고정한 `rg` 검증 명령 및 수동 문맥 판정 기준만 남긴다.
- 기존 Stage 보고서와 커밋은 수정하지 않고, 최종 보고서에 이 보정 사유와 최종 상태를 별도 기록한다.
