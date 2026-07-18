# Task #101 최종 결과보고서 — PR squash merge 정책과 커밋 메시지 규칙 정리

GitHub Issue: [#101](https://github.com/kdm1jkm/ttscore/issues/101)

## 작업 요약

- 대상 이슈: #101
- 단계 수: 3
- 작업 목적: task/release PR을 squash merge로 통일하고, 간결한 Conventional Commit subject와 추적 가능한 body 규칙을 정리했다.

## 변경 파일 목록과 영향 범위

| 경로 | 변경 요약 | 영향 범위 |
|---|---|---|
| `mydocs/manual/git_workflow_guide.md` | squash workflow, subject/body, 승인 head 고정, task/release 명령 갱신 | 내부 작업자의 브랜치·PR 운영 |
| `mydocs/manual/task_workflow_guide.md` | task 진행 절차의 squash 병합과 결과 commit 확인 갱신 | 하이퍼-워터폴 task 진행 |
| `mydocs/manual/pr_command_guide.md` | `--squash`, `--match-head-commit`, `--subject`, `--body-file` 명령과 body 형식 추가 | PR 게시·merge 실행 |
| `mydocs/manual/pr_process_guide.md` | PR 본문과 squash body의 역할 분리, merge 전후 entrypoint 갱신 | PR 작성·처리 탐색 |
| `mydocs/manual/release_update_protocol.md` | release PR squash 명령과 `chore(release)` subject 규칙 추가 | release PR 처리 |
| `mydocs/skills/task-final-report/SKILL.md` | 최종 PR merge를 squash 방식으로 변경하고 결과 commit 검증 추가 | 에이전트 최종 보고·PR 절차 |
| `mydocs/skills/pr-merge-cleanup/SKILL.md` | squash 후 source branch 조상 검사 차이와 조건부 local branch 삭제 경계 추가 | merge 후 cleanup |
| `.github/pull_request_template.md` | PR 본문과 squash commit body를 별도 산출물로 안내 | GitHub PR 작성 |
| `mydocs/plans/task_101.md`, `mydocs/plans/task_101_impl.md` | 승인된 범위·subject 형식·3단계 구현계획 기록 | task 계획 추적 |
| `mydocs/working/task_101_stage{1,2,3}.md` | 각 Stage 산출물과 검증 결과 기록 | 단계별 작업 추적 |
| `mydocs/report/task_101_report.md`, `mydocs/orders/20260719.md` | 최종 결과와 완료 상태 기록 | task 종료·PR 준비 |

## 문서 위치 검증

제품·사용자·기여자·외부 통합/API·아키텍처/로드맵 문서는 변경하지 않았다. 하이퍼-워터폴 운영 매뉴얼은 `mydocs/manual/`, 에이전트 실행 절차는 `mydocs/skills/`, GitHub PR 입력 형식은 `.github/`에 두어 수행계획서의 위치 판단과 일치한다.

| 파일 | 계획된 위치 | 실제 위치 | 결과 | 근거 |
|---|---|---|---|---|
| 운영 merge 매뉴얼 | `mydocs/manual/` | `mydocs/manual/` | OK | 기존 운영 규칙 진실 원천의 해당 파일만 수정 |
| merge·cleanup SKILL | `mydocs/skills/` | `mydocs/skills/` | OK | 실제 에이전트 절차 파일을 갱신 |
| PR 입력 템플릿 | `.github/` | `.github/pull_request_template.md` | OK | GitHub PR 템플릿 위치 유지 |

## 변경 전·후 정량 비교

| 지표 | 변경 전 | 변경 후 |
|---|---|---|
| 운영 규칙 변경 파일 | merge commit 기반 매뉴얼·SKILL | squash 정책 기반 운영 문서·SKILL·PR 템플릿 8개 |
| task PR 표준 merge | `gh pr merge --merge`, squash 금지 | `gh pr merge --squash` + `--match-head-commit` |
| squash subject | 별도 규칙 없음 | `type(#task): {압축된 task 제목} (PR #{pr})` |
| squash body | 별도 구조 없음 | `요약 / 주요 변경 / 검증 / 추적` |
| 단계 산출물 | 없음 | Stage 보고서 3개와 계획·최종 보고서 기록 |

## 검증 결과

| 수용 기준 | 결과 |
|---|---|
| task/release PR의 표준 반영 방식이 squash merge다. | OK — 운영 매뉴얼과 `task-final-report`의 표준 명령이 `--squash`이며 release subject도 별도 정의했다. |
| 기존 squash 금지·merge commit 강제 규칙이 현재 운영 문서에서 정리됐다. | OK — 관련 운영 파일의 기존 표준 명령을 갱신하고 `--merge`·`--rebase`는 금지 설명으로만 남겼다. 과거 완료 task 기록은 보존했다. |
| squash subject가 Conventional Commit, task/PR 식별자, 압축 제목을 포함한다. | OK — `docs(#101): squash merge·커밋 규칙 정리 (PR #102)` 예시와 일반 task/release 형식을 반영했다. |
| squash body가 변경 요약·검증·추적 정보를 포함한다. | OK — `요약 / 주요 변경 / 검증 / 추적` 구조와 실행한 검증만 기록하는 규칙을 추가했다. |
| merge 후 `MERGED` 확인·cleanup·worktree 보존 규칙이 유지된다. | OK — `mergeCommit`, 승인 head SHA, `main` 복귀, worktree 보존 및 조건부 local branch cleanup을 명시했다. |

### 단계별 검증 결과

- Stage 1: [단계 보고서](../working/task_101_stage1.md) — `gh pr merge --help`에서 `--squash`, `--subject`, `--body-file`, `--match-head-commit` 지원을 확인하고 네 운영 매뉴얼을 갱신했다.
- Stage 2: [단계 보고서](../working/task_101_stage2.md) — 최종 보고·cleanup SKILL의 squash 전환과 `MERGED`·`mergeCommit`·승인 head 확인 조건을 검증했다.
- Stage 3: [단계 보고서](../working/task_101_stage3.md) — PR entrypoint·템플릿을 정리하고 현재 운영 파일과 과거 기록을 구분해 전체 일관성을 검증했다.

## 잔여 위험과 후속 작업

### 잔여 위험

- 실제 PR 생성·merge 전에는 해당 PR 번호, 승인된 `headRefOid`, 실제 검증 결과를 subject/body에 채워야 한다.
- squash commit은 source branch의 조상이 아닐 수 있으므로 cleanup 시 `MERGED`·`mergeCommit`·승인 head SHA·`main` 복귀를 확인하지 않으면 local branch를 삭제하지 않는다.
- 과거 Task #56·#79 등 완료 task 문서에는 당시 merge commit 정책이 남아 있으므로 검색 결과는 현재 운영 규칙과 역사적 기록을 구분해 해석한다.

### 후속 작업 후보

- 없음. 다음 절차는 승인 후 `task-final-report`의 PR 게시, 리뷰·merge 승인, squash merge 및 `pr-merge-cleanup` 실행이다.

## 작업지시자 승인 요청

- 최종 보고서와 수용 기준 검증 결과를 승인하면 `publish/task101` 게시와 `main` 대상 Open PR 생성 절차로 진행한다.
