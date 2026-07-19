# 최종 보고서 — Task #105 PR merge 시 연결된 Issue 자동 종료로 타스크 정리 절차 표준화

GitHub Issue: [#105](https://github.com/kdm1jkm/ttscore/issues/105)

## 작업 요약

- 대상 이슈: #105
- 단계 수: 3
- 작업 목적: 내부 task PR 생성 시 대상 Issue를 `Closes #N`으로 연결하고, merge 후 GitHub 자동 종료 상태만 검증하도록 하이퍼-워터폴 PR·cleanup 절차를 표준화한다.

## 변경 파일 목록과 영향 범위

| 경로 | 변경 요약 | 영향 범위 |
|---|---|---|
| `AGENTS.md` | Issue 완료를 PR merge 후 자동 종료 결과로만 처리하도록 핵심 규칙 갱신 | 모든 코딩 에이전트 |
| `.github/pull_request_template.md` | `추적` 섹션과 대상 Issue `Closes #N` 입력 규칙 추가 | 내부 task PR 작성 |
| `mydocs/manual/agent_code_hyperfall_rule_conflict.md` | Issue 자동 종료·미종료 보고 원칙 반영 | 에이전트 충돌 해소 |
| `mydocs/manual/internal_pr_guide.md` | 대상 Issue 단일 연결, 관련 Issue 분리, 연결 검증 규칙 추가 | 내부 PR 본문 |
| `mydocs/manual/pr_command_guide.md` | PR 생성 예시와 `closingIssuesReferences` 확인 명령 추가 | PR 게시 |
| `mydocs/manual/pr_process_guide.md` | PR entrypoint의 merge 전후 Issue 연결·상태 검증 추가 | PR 처리 안내 |
| `mydocs/manual/task_workflow_guide.md` | 타스크 완료·merge 후 cleanup을 자동 종료 검증 중심으로 정렬 | 내부 task 흐름 |
| `mydocs/skills/task-final-report/SKILL.md` | PR 생성 후 Issue 연결 검증과 Issue 상태 직접 변경 금지 추가 | 최종 보고·PR 게시 |
| `mydocs/skills/pr-merge-cleanup/SKILL.md` | 직접 Issue close 제거, merge·연결·자동 `CLOSED` 검증과 fallback cleanup 보존 | merge 후 정리 |
| `mydocs/plans/task_105.md`, `mydocs/plans/task_105_impl.md` | 최신 저장소 기준의 계획·Stage·문서 위치 정합화 | 작업 추적 |
| `mydocs/working/task_105_stage{1,2,3}.md` | 단계별 변경·검증·위험·승인 기록 | 장기 작업 이력 |

## 문서 위치 검증

제품 공식 문서는 변경하지 않았다. 에이전트 규칙은 루트와 `mydocs/manual/`, 실행 절차는 `mydocs/skills/`, GitHub PR 입력 형식은 `.github/`에 유지해 수행계획서의 위치 판단과 일치한다.

| 파일 | 계획된 위치 | 실제 위치 | 결과 | 근거 |
|---|---|---|---|---|
| 에이전트 핵심 규칙 | 저장소 루트 | `AGENTS.md` | OK | 수행계획서의 루트 규칙 판단과 일치 |
| PR·task 운영 매뉴얼 | `mydocs/manual/` | `mydocs/manual/*.md` | OK | 기존 Hyper-Waterfall 매뉴얼 위치 유지 |
| 실행 Skill | `mydocs/skills/` | `mydocs/skills/*/SKILL.md` | OK | 호출·검증 절차의 기존 위치 유지 |
| GitHub PR 템플릿 | `.github/` | `.github/pull_request_template.md` | OK | 플랫폼 입력 형식 경계 유지 |

## 변경 전·후 정량 비교

| 지표 | 변경 전 | 변경 후 |
|---|---|---|
| 내부 PR의 대상 Issue 자동 연결 검증 | 필수 규칙 없음 | `Closes #N` 및 `closingIssuesReferences` 검증 필수 |
| 내부 cleanup의 직접 Issue close 명령 | 존재 | 0건 |
| 단계 완료보고서 | 0건 | 3건 |
| 제품 코드·런타임 변경 | 대상 아님 | 0건 |

## 검증 결과

| 수용 기준 | 결과 |
|---|---|
| 내부 task PR 생성 시 대상 Issue 자동 종료 키워드 포함 | OK — PR 템플릿·내부 PR 가이드·PR 생성 Skill에 `Closes #N` 규칙 반영 |
| PR 생성 후 대상 Issue 연결 검증 | OK — `gh pr view {PR번호} --json closingIssuesReferences` 절차 반영 및 CLI help 필드 확인 |
| cleanup에서 직접 Issue close 제거 | OK — 내부 범위 검색에서 직접 close 명령 0건 |
| PR merge 후 대상 Issue 자동 종료 상태 검증 | OK — `MERGED`, `mergeCommit`, `closingIssuesReferences`, Issue `CLOSED` 확인 절차 반영 |
| 자동 종료 실패 시 수동 상태 변경 금지 | OK — 미종료 시 중단·원인·후속 조치 보고 규칙 반영 |
| 내부 문서의 상충 규칙 제거 | OK — conflict marker 0건 및 내부 범위 정적 검색 통과 |

### 단계별 검증 결과

- Stage 1: [task_105_stage1.md](../working/task_105_stage1.md) — `gh pr view --help`, 연결 규칙 검색, `git diff --check` 통과
- Stage 2: [task_105_stage2.md](../working/task_105_stage2.md) — 직접 close 제거, 자동 종료·fallback cleanup 규칙 검색, `git diff --check` 통과
- Stage 3: [task_105_stage3.md](../working/task_105_stage3.md) — PR entrypoint 정합화, conflict marker·내부 직접 close 검색, `git diff --check` 통과

## 잔여 위험과 후속 작업

### 잔여 위험

- 실제 PR을 생성·merge하지 않았으므로 GitHub 원격에서 `closingIssuesReferences`가 대상 Issue #105를 가리키고 merge 후 Issue가 자동으로 `CLOSED`가 되는지는 PR 게시·merge 단계에서 확인해야 한다.
- PR 게시 전 최신 `origin/main`이 계속 갱신될 수 있으므로 최종 보고서 커밋 후 rebase와 통합 검증을 다시 수행해야 한다.
- 외부 기여 PR 전용 매뉴얼은 별도 정책이므로 내부 task 규칙과 혼용하지 않는다.

### 후속 작업 후보

- 없음

## 작업지시자 승인 요청

- 최종 보고서와 수용 기준 검증 결과를 승인하면 `task-final-report`의 PR 게시 절차로 진행한다.
