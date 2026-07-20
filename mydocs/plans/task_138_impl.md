# Task #138 구현계획서

수행계획서: [`task_138.md`](task_138.md)
GitHub Issue: [#138](https://github.com/kdm1jkm/ttscore/issues/138)

## 단계 개요

| Stage | 제목 | 주요 산출 | 검증 |
|---|---|---|---|
| 1 | 진입점과 Skill 정책 전환 | `AGENTS.md`, `task-start`, `task-final-report`, `.github/pull_request_template.md` | Skill·진입점 정책 검색과 수동 검토 |
| 2 | 운영 매뉴얼 정합화 | task/git/PR 매뉴얼 | 매뉴얼 정책 검색과 수동 검토 |
| 3 | 통합 검증과 최종 보고 | Stage 3 보고서, 최종 보고서 | 활성 문서 전체 검색, `git diff --check`, 상태 확인 |

## 문서 위치 확인

| 파일 | 수행계획서상 선택 위치 | Stage 산출물 경로 | 일치 여부 | 비고 |
|---|---|---|---|---|
| `AGENTS.md` | `AGENTS.md` | `AGENTS.md` | OK | 세션 진입점 규칙 |
| `mydocs/skills/task-start/SKILL.md` | `mydocs/skills/` | `mydocs/skills/task-start/SKILL.md` | OK | Skill 진실 원천 |
| `mydocs/skills/task-final-report/SKILL.md` | `mydocs/skills/` | `mydocs/skills/task-final-report/SKILL.md` | OK | Skill 진실 원천 |
| `mydocs/manual/*.md` | `mydocs/manual/` | `mydocs/manual/task_workflow_guide.md`, `mydocs/manual/git_workflow_guide.md`, `mydocs/manual/pr_command_guide.md`, `mydocs/manual/pr_process_guide.md` | OK | 운영 매뉴얼 |
| `.github/pull_request_template.md` | PR 플랫폼 템플릿 | `.github/pull_request_template.md` | OK | 탐색 결과에서 squash body 안내 문구가 확인된 활성 PR 템플릿 |

## Stage 1 — 진입점과 Skill 정책 전환

### 산출물

신규:

- `mydocs/working/task_138_stage1.md`

수정:

- `AGENTS.md`
- `mydocs/skills/task-start/SKILL.md`
- `mydocs/skills/task-final-report/SKILL.md`
- `.github/pull_request_template.md`

### 변경 내용

- 작업 브랜치는 `origin/main`에서 시작하되 진행 중 rebase/squash를 사용하지 않는다고 명시한다.
- `git merge origin/main`은 작업지시자 요청 또는 진행 불가능 상황의 예외 절차로 제한한다.
- 최종 PR 병합을 squash가 아닌 merge commit 방식으로 전환한다.
- PR 템플릿의 squash body 안내를 merge commit body 안내로 바꾼다.

### 검증

```bash
git grep -n -i -E "rebase|squash|merge origin/main|gh pr merge|--merge|--squash" -- AGENTS.md mydocs/skills/task-start/SKILL.md mydocs/skills/task-final-report/SKILL.md .github/pull_request_template.md
git diff --check
```

### 커밋

```text
Task #138 Stage 1: 진입점과 Skill merge commit 정책 전환
```

## Stage 2 — 운영 매뉴얼 정합화

### 산출물

- `mydocs/manual/task_workflow_guide.md`
- `mydocs/manual/git_workflow_guide.md`
- `mydocs/manual/pr_command_guide.md`
- `mydocs/manual/pr_process_guide.md`
- `mydocs/manual/release_update_protocol.md`
- `mydocs/working/task_138_stage2.md`

### 변경 내용

- 작업 브랜치 최신화 정책을 예외적 `origin/main` merge로 제한한다.
- 최종 PR 병합 명령과 확인 기준을 `gh pr merge --merge --match-head-commit` 기반으로 바꾼다.
- squash subject/body 설명과 금지 문구를 merge commit 기준으로 정리한다.
- release PR도 `main`에 들어가는 PR이므로 활성 release protocol의 merge 명령을 같은 기준으로 맞춘다.

### 검증

```bash
git grep -n -i -E "rebase|squash|merge origin/main|gh pr merge|--merge|--squash" -- mydocs/manual/task_workflow_guide.md mydocs/manual/git_workflow_guide.md mydocs/manual/pr_command_guide.md mydocs/manual/pr_process_guide.md mydocs/manual/release_update_protocol.md
git diff --check
```

### 커밋

```text
Task #138 Stage 2: 운영 매뉴얼 merge commit 정책 정합화
```

## Stage 3 — 통합 검증과 최종 보고

### 산출물

- `mydocs/working/task_138_stage3.md`
- `mydocs/report/task_138_report.md`

### 변경 내용

- 활성 문서 전체를 검색해 표준 경로와 예외 경로가 새 정책에 맞는지 확인한다.
- 제품 소스 변경이 없고 정책 문서 변경만 수행했음을 최종 보고서에 기록한다.

### 검증

```bash
git grep -n -i -E "git rebase origin/main|git pull --rebase|gh pr merge .*--squash|gh pr merge .*--rebase|git merge origin/main|gh pr merge .*--merge" -- AGENTS.md mydocs/skills mydocs/manual .github/pull_request_template.md
git diff --check
git status --short
```

### 커밋

```text
Task #138 Stage 3 + 최종 보고서: 정책 검증 완료
```

## 검증

- 각 Stage 검증 명령은 단계 보고서 작성 전에 실행한다.
- 실패한 검증은 단계 완료로 처리하지 않는다.
- `verify:git-policy` 스크립트는 현재 저장소에 없으므로 새 스크립트를 추가하지 않고 grep 기반 수동 검토를 통합 검증으로 사용한다.
- 제품 소스 변경이 없으므로 제품 테스트와 브라우저 수동 검증은 수행하지 않는다.

## 커밋

- 단계 커밋은 단계 산출물과 `mydocs/working/task_138_stage{N}.md`를 함께 묶는다.
- 커밋 메시지는 `Task #138 Stage {N}: {핵심 내용 요약}` 형식을 따른다.

## 단계 의존성

- Stage 2는 Stage 1의 Skill 기준 확정 후 진행한다.
- Stage 3은 Stage 2의 매뉴얼 정합화 후 진행한다.

## 위험과 대응

- **release PR 정책 혼동**: 이번 task는 내부 task PR의 `main` 반영 정책을 다룬다. `release_update_protocol.md`의 release PR squash 정책은 탐색 대상이지만 변경 범위에 포함하지 않는다.
- **검색 노이즈**: `squash` 문구는 금지 또는 release 정책 문맥에 남을 수 있다. 검증에서는 실행 지침인지 금지·범위 외 문맥인지 수동 분류한다.

## 승인 요청 사항

- 작업지시자가 같은 스레드에서 PR 직전까지 진행을 승인했으므로 이 구현계획에 따라 Stage 1~3과 최종 보고서 작성까지 진행한다.
