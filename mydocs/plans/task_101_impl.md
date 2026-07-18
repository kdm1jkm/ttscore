# 구현계획서 — Task #101 PR squash merge 정책과 커밋 메시지 규칙 정리

수행계획서: [`task_101.md`](task_101.md)
GitHub Issue: [#101](https://github.com/kdm1jkm/ttscore/issues/101)

## 단계 개요

| Stage | 제목 | 주요 산출 | 검증 |
|---|---|---|---|
| 1 | task/release PR squash 계약과 명령 갱신 | `mydocs/manual/{git_workflow,task_workflow,pr_command,release_update_protocol}_guide.md` | merge 전략·명령·subject/body 규칙 검색 및 CLI 옵션 확인 |
| 2 | 최종 보고·cleanup SKILL의 squash 절차 적용 | `mydocs/skills/task-final-report/SKILL.md`, `mydocs/skills/pr-merge-cleanup/SKILL.md` | 승인 게이트, `MERGED` 확인, squash 후 branch cleanup 조건 대조 |
| 3 | PR entrypoint·템플릿과 전체 문서 일관성 검증 | `mydocs/manual/pr_process_guide.md`, `.github/pull_request_template.md` 및 단계 보고서 | 잔여 금지 문구 검색, 링크·명령 교차 검토, diff 검증 |

## 문서 위치 확인

수행계획서의 문서 위치 판단과 Stage 산출물 경로가 일치한다. 제품 공식 문서를 변경하지 않고, 하이퍼-워터폴 운영 매뉴얼은 `mydocs/manual/`, 실행 절차는 `mydocs/skills/`, GitHub PR 입력 형식은 `.github/pull_request_template.md`에 둔다.

| 파일 | 수행계획서상 선택 위치 | Stage 산출물 경로 | 일치 여부 | 비고 |
|---|---|---|---|---|
| PR merge·workflow 매뉴얼 | `mydocs/manual/` | `mydocs/manual/git_workflow_guide.md`, `mydocs/manual/task_workflow_guide.md`, `mydocs/manual/pr_command_guide.md`, `mydocs/manual/release_update_protocol.md` | OK | 기존 merge 전략 진실 원천 갱신 |
| PR 처리 entrypoint | `mydocs/manual/` | `mydocs/manual/pr_process_guide.md` | OK | 세부 명령 문서 링크와 용어 정리 |
| 최종 보고·cleanup 절차 | `mydocs/skills/` | `mydocs/skills/task-final-report/SKILL.md`, `mydocs/skills/pr-merge-cleanup/SKILL.md` | OK | 실제 에이전트 실행 절차 갱신 |
| PR 입력 형식 | `.github/` | `.github/pull_request_template.md` | OK | squash subject/body 작성 안내 추가 여부 확인 |

## Stage 1 — task/release PR squash 계약과 명령 갱신

### 산출물

신규:

- `mydocs/working/task_101_stage1.md`

수정:

- `mydocs/manual/git_workflow_guide.md`
- `mydocs/manual/task_workflow_guide.md`
- `mydocs/manual/pr_command_guide.md`
- `mydocs/manual/release_update_protocol.md`

### 변경 내용

- task PR과 release PR의 merge 전략을 `--squash`로 변경한다.
- task PR squash subject를 `docs(#101): squash merge·커밋 규칙 정리 (PR #102)` 형식으로 설명하고, 일반 task에는 `type(#task): {압축된 task 제목} (PR #{pr})` 규칙을 적용한다.
- release PR에는 `chore(release): vX.Y.Z 릴리즈 (PR #N)` 형식을 적용한다.
- squash body를 `요약 / 주요 변경 / 검증 / 추적` 구조로 작성하고 `--body-file`로 전달하도록 명령 예시를 정리한다.
- merge 승인 전 `headRefOid`, 필수 검증, merge 가능 상태를 확인하고 `--match-head-commit`으로 승인된 head를 고정한다.
- 단계 커밋과 연결 문서는 유지되며 `main`에는 squash 결과 commit만 남는다는 이력 원칙을 명시한다.

### 검증

```bash
gh pr merge --help
rg -n -i "squash|merge commit|gh pr merge|merge 전략|subject|body-file|match-head-commit" mydocs/manual/git_workflow_guide.md mydocs/manual/task_workflow_guide.md mydocs/manual/pr_command_guide.md mydocs/manual/release_update_protocol.md
git diff --check
```

### 커밋

```text
Task #101 Stage 1: PR squash merge 계약과 명령 갱신
```

## Stage 2 — 최종 보고·cleanup SKILL의 squash 절차 적용

### 산출물

- `mydocs/working/task_101_stage2.md`
- `mydocs/skills/task-final-report/SKILL.md`
- `mydocs/skills/pr-merge-cleanup/SKILL.md`

### 변경 내용

- `task-final-report`의 PR merge 절차를 squash subject/body와 `--match-head-commit` 사용 기준으로 갱신한다.
- `task-final-report`의 검증 항목과 금지 항목에서 merge commit 강제·squash 금지 문구를 제거하고 squash 결과 commit 확인으로 바꾼다.
- `pr-merge-cleanup`에서 squash commit은 source branch의 조상이 아닐 수 있음을 설명한다.
- PR `MERGED`, `mergeCommit`, 승인된 source head, 원격 publish branch 상태를 확인한 뒤에만 local branch를 정리하도록 순서를 고정한다.
- `git branch -d`가 squash 이력 때문에 거부될 수 있는 경우의 제한된 cleanup 명령과 강제 삭제 금지 조건을 명확히 한다. worktree 보존 규칙은 유지한다.

### 검증

```bash
rg -n -i "squash|merge commit|gh pr merge|branch -d|branch -D|MERGED|mergeCommit|headRefOid" mydocs/skills/task-final-report/SKILL.md mydocs/skills/pr-merge-cleanup/SKILL.md
git diff --check
```

### 커밋

```text
Task #101 Stage 2: 최종 보고와 cleanup의 squash 절차 적용
```

## Stage 3 — PR entrypoint·템플릿과 전체 문서 일관성 검증

### 산출물

- `mydocs/working/task_101_stage3.md`
- `mydocs/manual/pr_process_guide.md`
- `.github/pull_request_template.md` (필요한 경우에만 수정)

### 변경 내용

- PR 처리 entrypoint가 `git_workflow_guide.md`와 `pr_command_guide.md`의 squash 전략을 정확히 가리키는지 정리한다.
- PR 템플릿에 squash subject/body를 별도로 작성할 필요가 있는지 판단하고, 필요할 때만 짧은 안내를 추가한다.
- `mydocs/manual/`, `mydocs/skills/`, `.github/`의 잔여 merge commit 강제 또는 squash 금지 문구를 의도별로 제거·수정한다.
- task/release PR 명령, 제목 형식, body 구조, 승인 게이트, cleanup 조건이 서로 모순되지 않는지 교차 검토한다.

### 검증

```bash
rg -n -i "squash|merge commit|gh pr merge|merge 전략|PR 제목|subject|body-file|match-head-commit" mydocs .github AGENTS.md README.md
git diff --check
git status --short
```

### 커밋

```text
Task #101 Stage 3: PR squash 규칙 전체 일관성 검증
```

## 검증

- 각 Stage 검증 명령은 단계 보고서 작성 전에 실행한다.
- 실제 PR을 생성하거나 merge하지 않고, 설치된 `gh` CLI help와 정적 문서 검증으로 명령 계약을 확인한다.
- 실행하지 않은 Next.js 서버 검증은 기록하지 않는다. 제품 소스와 런타임 동작을 변경하지 않는 운영 문서 task이므로 서버 포트 `10101`은 사용하지 않는다.
- 실패한 검증은 단계 완료로 처리하지 않는다.
- 계획 변경이 필요하면 구현계획서를 먼저 갱신하고 작업지시자 승인을 받는다.

## 커밋

- 각 Stage 커밋은 해당 Stage 소스 산출물과 `mydocs/working/task_101_stage{N}.md`를 함께 묶는다.
- 커밋 메시지는 `Task #101 Stage {N}: {핵심 내용 요약}` 형식을 따른다.
- 최종 보고서와 오늘할일 완료 갱신은 최종 보고 단계에서 별도 규칙에 따라 커밋한다.

## 단계 의존성

- Stage 2는 Stage 1의 명령·subject/body 계약 확정과 승인 후 진행한다.
- Stage 3은 Stage 2의 SKILL 변경과 검증·보고서 승인 후 진행한다.
- 최종 보고·PR 준비는 Stage 3 승인 후 `task-final-report` 절차로 전환한다.

## 위험과 대응

- **squash 후 branch 조상 검사**: `main`의 squash commit이 local source branch tip을 조상으로 갖지 않을 수 있다. `MERGED`·`mergeCommit`·승인 head를 확인한 후에만 제한된 branch cleanup을 수행한다.
- **subject 식별자와 길이 균형**: `type(#task): 압축 제목 (PR #pr)` 형식을 사용하고 Stage·검증·링크는 body로 이동한다.
- **문서 잔존 규칙**: Stage 1~3에서 manual·SKILL·template를 단계별로 검색하고 최종 `rg` 결과를 보고서에 남긴다.
- **GitHub CLI 버전**: Stage 1에서 `gh pr merge --help`를 확인하고 실제 지원되는 `--subject`, `--body-file`, `--match-head-commit` 옵션만 문서화한다.

## 승인 요청 사항

- Stage 1~3 분할과 산출물 범위
- `type(#task): {압축된 task 제목} (PR #{pr})` 및 release subject 형식
- `요약 / 주요 변경 / 검증 / 추적` squash body 구조
- `--match-head-commit`을 포함한 승인·merge 절차
- squash 후 local branch cleanup의 조건과 문서화 범위

