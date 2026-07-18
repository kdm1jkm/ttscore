# Task #101 Stage 3 — PR entrypoint·템플릿과 전체 문서 일관성 검증

GitHub Issue: [#101](https://github.com/kdm1jkm/ttscore/issues/101)
구현계획서: [`task_101_impl.md`](../plans/task_101_impl.md)
Stage: 3

## 단계 목적

PR 처리 entrypoint와 GitHub PR 본문 템플릿이 Stage 1·2의 squash 정책을 정확히 가리키는지 확인하고, PR 본문과 squash commit body의 역할을 분리해 안내한다. 운영 진실 원천의 merge 명령·subject/body·승인 게이트·cleanup 조건을 교차 검토하고, 과거 완료 task 기록은 역사적 추적성을 위해 재작성하지 않는다.

## 산출물

| 파일 | 변경 요약 |
|---|---|
| `mydocs/manual/pr_process_guide.md` | squash merge entrypoint, PR 본문과 squash body의 역할, merge 전후 확인 기준을 명시 |
| `.github/pull_request_template.md` | PR 본문과 squash commit body가 별도 산출물임을 작성자에게 안내 |

## 본문 변경 정도 / 본문 무손실 여부

기존 PR 본문 섹션·검증 표·문서 링크 형식은 유지했다. 템플릿에는 안내용 HTML 주석만 추가했고 렌더링되는 PR 본문 구조는 바꾸지 않았다. `mydocs/plans/`, `mydocs/working/`, `mydocs/orders/`에 남은 과거 task의 merge commit 기록은 기존 작업 이력으로 보존했다.

## 검증 결과

실행 명령:

```bash
rg -n -i "squash|merge commit|gh pr merge|--merge|--rebase|merge 전략|subject|body-file|match-head-commit" mydocs/manual mydocs/skills .github AGENTS.md README.md
rg -n '^gh pr merge.*--(squash|merge|rebase)' mydocs/manual mydocs/skills .github
rg -n -i -- "squash merge.*사용하지 않는다|gh pr merge.*--merge|gh pr merge.*--rebase" mydocs/manual mydocs/skills .github
git diff --check
```

결과:

- OK — 운영 매뉴얼과 관련 SKILL의 실제 merge 예시는 `--squash`, `--match-head-commit`, `--subject`, `--body-file` 계약을 가리킨다.
- OK — `--merge`·`--rebase`는 task 절차의 금지 설명에만 남아 있고 표준 실행 명령으로 제시되지 않는다.
- OK — PR 처리 entrypoint가 `pr_command_guide.md`, `task-final-report`, `pr-merge-cleanup`의 squash 흐름을 일관되게 연결한다.
- OK — PR 템플릿은 리뷰용 상세 본문과 squash commit body를 별도 산출물로 안내한다.
- OK — 과거 Task #56·#79 기록과 이전 오늘할일의 merge commit 문구는 역사적 기록으로 분류하고 변경하지 않았다.
- OK — `git diff --check`가 경고 없이 통과했다.

## 잔여 위험

- 실제 PR 생성·merge 시 subject의 task/PR 번호와 body의 검증 결과를 사람이 정확히 채워야 한다.
- 과거 task 문서에 이전 merge 전략이 남아 있으므로, 전체 저장소 검색 결과를 현재 운영 규칙과 역사적 기록으로 구분해 해석해야 한다.

## 다음 단계 영향

- 모든 계획된 Stage 산출물이 완료되었으며, 다음은 최종 결과보고서·오늘할일 완료 갱신과 통합 검증이다.
- 최종 보고와 PR 준비 전 `task-final-report`를 적용하고, 실제 PR merge 전에는 현재 정책에 따라 squash subject/body와 승인 head를 다시 확인한다.

## 승인 요청

- Stage 3 산출물과 전체 문서 일관성 검증 결과를 승인하면 Task #101 최종 보고 단계로 진행한다.
