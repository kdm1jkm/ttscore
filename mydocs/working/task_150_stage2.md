# Task #150 Stage 2 보고서

GitHub Issue: [#150](https://github.com/kdm1jkm/ttscore/issues/150)
구현계획서: [`task_150_impl.md`](../plans/task_150_impl.md)
Stage: 2

## 단계 목적

Git merge conflict를 marker 삭제나 `ours/theirs` 선택으로 끝내지 않고 양쪽 변경 의도와 최종 의미를 확인하도록 manual의 1차 기준을 보강했다. Stage 2는 `git_workflow_guide.md`를 conflict resolution 원칙의 진실 원천으로 만들고, 단계 진행 중 `origin/main` merge 예외에서 같은 기준을 적용하도록 `task_workflow_guide.md`를 연결했다.

## 산출물

| 파일 | 변경 요약 |
|---|---|
| `mydocs/manual/git_workflow_guide.md` | `Semantic conflict resolution` 섹션을 추가해 conflict inventory, 양쪽 의도 확인, 주변 계약 대조, 의미 충돌 확인, 금지 패턴, targeted 검증·보고 기준을 정의했다. |
| `mydocs/manual/task_workflow_guide.md` | `Merge conflict 처리 기준` 섹션을 추가해 단계 중 `origin/main` merge 예외에서 semantic conflict 기준을 적용하도록 했다. |
| `tests/hyper-waterfall/merge-conflict-docs.test.ts` | merge conflict manual 기준이 유지되는지 검증하는 문서 계약 테스트를 추가했다. |
| `mydocs/working/task_150_stage2.md` | Stage 2 변경과 검증 결과를 기록했다. |

## 본문 변경 정도 / 본문 무손실 여부

기존 merge 전략, `origin/main` merge 예외, rebase/squash/force 금지 기준은 삭제하거나 완화하지 않았다. 새 섹션을 추가해 충돌 해결 품질 기준만 보강했다. 기존 문단의 의미는 보존했다.

## 검증 결과

실행 명령:

```bash
node --env-file-if-exists=.env --test tests/hyper-waterfall/merge-conflict-docs.test.ts
git diff --check
```

결과:

- OK. `merge-conflict-docs.test.ts` 3개 테스트 통과, 실패 0개.
- OK. `git diff --check` 출력 없음.

## 잔여 위험

- Stage 3에서 PR head 갱신 명령 흐름과 PR 표면이 Stage 2의 원칙을 실제 사용 시점에 참조하도록 보강해야 한다.

## 다음 단계 영향

- Stage 3은 `pr_command_guide.md`에 conflict inventory, resolution summary, targeted 검증, 새 head 재승인 기준을 추가한다.
- `pr_process_guide.md`와 `.github/pull_request_template.md`는 Stage 2 원칙으로 연결한다.

## 승인 요청

- 작업지시자가 `pr까지 승인`을 명시했으므로 별도 대기 없이 Stage 3로 진행한다.
