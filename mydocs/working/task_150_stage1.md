# Task #150 Stage 1 보고서

GitHub Issue: [#150](https://github.com/kdm1jkm/ttscore/issues/150)
구현계획서: [`task_150_impl.md`](../plans/task_150_impl.md)
Stage: 1

## 단계 목적

기존 merge/conflict 관련 문서가 `origin/main` merge 예외, PR head 갱신, merge commit 방식은 다루지만 conflict resolution을 의미적으로 수행하는 기준을 어디까지 다루는지 대조했다. 작업지시자 피드백의 핵심은 PR이나 migration이 아니라 merge conflict를 대충 해결하지 말라는 것이므로, Stage 2/3의 반영 위치를 확정했다.

## 산출물

| 파일 | 변경 요약 |
|---|---|
| `mydocs/working/task_150_stage1.md` | 기존 문서 대조 결과와 다음 단계 반영 위치를 기록했다. |

## 본문 변경 정도 / 본문 무손실 여부

Stage 1은 조사·대조 보고서만 추가했다. 기존 manual 본문은 수정하지 않았다.

대조 결과:

- `mydocs/manual/git_workflow_guide.md`는 `origin/main` merge 예외, PR 생성 후 실제 충돌, rebase/squash 금지를 다루지만 `ours/theirs` 남용 금지, 양쪽 변경 의도 확인, 충돌 파일 밖 계약 대조 기준은 없다.
- `mydocs/manual/task_workflow_guide.md`는 단계 중 merge 예외와 승인 경계를 다루지만 충돌 해결 품질 기준과 targeted 검증 기준은 없다.
- `mydocs/manual/pr_command_guide.md`는 실제 충돌 시 `git merge origin/main`, 검증, push, 새 head 승인 재확인을 다루지만 conflict inventory와 resolution summary는 요구하지 않는다.
- `mydocs/manual/pr_process_guide.md`는 PR 처리 entrypoint 역할만 하므로 conflict resolution 기준 문서로 연결하면 충분하다.
- `.github/pull_request_template.md`는 검증과 리스크를 기록하지만 충돌 해결이 있었을 때 무엇을 보존·변경했는지 쓰는 안내는 없다.

Stage 2는 `git_workflow_guide.md`와 `task_workflow_guide.md`에 semantic conflict resolution 원칙을 추가하고, Stage 3은 `pr_command_guide.md`, `pr_process_guide.md`, PR template 표면을 보강한다.

## 검증 결과

실행 명령:

```bash
git diff --check
```

결과:

- OK. 출력 없음.

## 잔여 위험

- Stage 1은 문서 본문을 바꾸지 않았으므로 실제 guardrail은 Stage 2/3에서 추가해야 한다.

## 다음 단계 영향

- Stage 2에서 `git_workflow_guide.md`를 1차 진실 원천으로 두고 semantic conflict resolution 원칙과 문서 계약 테스트를 추가한다.
- Stage 3에서 PR/head 갱신 절차와 템플릿 표면에 conflict resolution 요약·검증 근거를 연결한다.

## 승인 요청

- 작업지시자가 `pr까지 승인`을 명시했으므로 별도 대기 없이 Stage 2로 진행한다.
