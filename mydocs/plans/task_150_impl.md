# Task #150 구현계획서

수행계획서: [`task_150.md`](task_150.md)
GitHub Issue: [#150](https://github.com/kdm1jkm/ttscore/issues/150)

## 단계 개요

| Stage | 제목 | 주요 산출 | 검증 |
|---|---|---|---|
| 1 | 기존 merge/conflict 절차 대조 | `mydocs/working/task_150_stage1.md` | 기존 manual의 충돌 해결 공백과 반영 위치 수동 대조, `git diff --check` |
| 2 | semantic conflict resolution 기준 문서화 | `mydocs/manual/git_workflow_guide.md`, `mydocs/manual/task_workflow_guide.md`, `tests/hyper-waterfall/merge-conflict-docs.test.ts` | 문서 계약 테스트, `git diff --check` |
| 3 | head 갱신 표면과 통합 검증 보강 | `mydocs/manual/pr_command_guide.md`, `mydocs/manual/pr_process_guide.md`, `.github/pull_request_template.md` | 문서 계약 테스트, `pnpm lint`, `git diff --check` |

## 문서 위치 확인

| 파일 | 수행계획서상 선택 위치 | Stage 산출물 경로 | 일치 여부 | 비고 |
|---|---|---|---|---|
| `mydocs/manual/git_workflow_guide.md` | `mydocs/manual/` | Stage 2 | OK | Git merge/conflict 기준 1차 진실 원천 |
| `mydocs/manual/task_workflow_guide.md` | `mydocs/manual/` | Stage 2 | OK | 단계 진행 중 merge 예외·검증·승인 경계 |
| `mydocs/manual/pr_command_guide.md` | `mydocs/manual/` | Stage 3 | OK | 실제 충돌 발생 시 head 갱신 명령과 재승인 흐름 |
| `mydocs/manual/pr_process_guide.md` | `mydocs/manual/` | Stage 3 | OK | PR 처리 entrypoint에서 충돌 해결 기준 연결 |
| `.github/pull_request_template.md` | `.github/` | Stage 3 | OK | 충돌 해결 요약·검증 근거를 PR 표면에 남기는 선택지 |
| `tests/hyper-waterfall/merge-conflict-docs.test.ts` | `tests/hyper-waterfall/` | Stage 2 | OK | merge conflict 절차 문서 계약 테스트 |

## Stage 1 — 기존 merge/conflict 절차 대조

### 산출물

신규:

- `mydocs/working/task_150_stage1.md`

수정:

- 없음

### 변경 내용

- `git_workflow_guide.md`, `task_workflow_guide.md`, `pr_command_guide.md`, `pr_process_guide.md`의 기존 merge/conflict 관련 문구를 대조한다.
- 현재 문서가 `origin/main` merge 예외와 PR head 갱신은 다루지만 conflict resolution 품질 기준은 충분히 다루지 않는지 확인한다.
- Stage 2/3에서 반영할 문서 위치와 테스트 계약을 Stage 1 보고서에 고정한다.

### 검증

```bash
git diff --check
```

### 커밋

```text
Task #150 Stage 1: merge conflict 절차 대조
```

## Stage 2 — semantic conflict resolution 기준 문서화

### 산출물

신규:

- `tests/hyper-waterfall/merge-conflict-docs.test.ts`
- `mydocs/working/task_150_stage2.md`

수정:

- `mydocs/manual/git_workflow_guide.md`
- `mydocs/manual/task_workflow_guide.md`

### 변경 내용

- `git_workflow_guide.md`에 semantic conflict resolution 원칙을 추가한다.
  - 충돌 해결 전 양쪽 변경 의도 확인
  - `ours`, `theirs`, marker 삭제, formatter 실행만으로 종료 금지
  - conflict inventory 작성
  - 충돌 파일 밖 callsite, import/export, 문서 링크, workflow 순서, 테스트 계약 확인
  - conflict-free merge의 의미 충돌 가능성 확인
  - targeted 검증과 smoke 검증 기준
- `task_workflow_guide.md`에 단계 진행 중 merge 예외가 발생했을 때 충돌 해결·검증·보고·재승인 경계를 추가한다.
- 문서 계약 테스트를 추가해 위 기준이 manual에 남아 있는지 확인한다.

### 검증

```bash
node --env-file-if-exists=.env --test tests/hyper-waterfall/merge-conflict-docs.test.ts
git diff --check
```

### 커밋

```text
Task #150 Stage 2: semantic conflict resolution 기준 문서화
```

## Stage 3 — head 갱신 표면과 통합 검증 보강

### 산출물

신규:

- `mydocs/working/task_150_stage3.md`

수정:

- `mydocs/manual/pr_command_guide.md`
- `mydocs/manual/pr_process_guide.md`
- `.github/pull_request_template.md`
- `tests/hyper-waterfall/merge-conflict-docs.test.ts`

### 변경 내용

- `pr_command_guide.md`의 실제 충돌/head 갱신 절차에 conflict inventory, resolution summary, targeted 검증, 새 head 재승인 기준을 추가한다.
- `pr_process_guide.md`는 conflict resolution 원칙의 entrypoint 링크를 제공한다.
- PR template는 충돌 해결이 있었던 PR에서 해결 요약과 검증 근거를 남길 수 있게 갱신한다.
- 문서 계약 테스트를 Stage 3 변경까지 확장한다.

### 검증

```bash
node --env-file-if-exists=.env --test tests/hyper-waterfall/merge-conflict-docs.test.ts
pnpm lint
git diff --check
```

### 커밋

```text
Task #150 Stage 3: conflict resolution 표면 보강
```

## 검증

- 각 Stage 검증 명령은 단계 보고서 작성 전에 실행한다.
- 실패한 검증은 단계 완료로 처리하지 않는다.
- 문서 위치가 수행계획서 판단과 달라지면 구현계획서를 먼저 갱신한다.
- 작업지시자가 "pr까지 승인"을 명시했으므로 단계 보고서 작성·커밋 후 승인 대기 없이 다음 단계와 최종 PR 게시까지 진행한다.

## 커밋

- 단계 커밋은 단계 산출물과 `mydocs/working/task_150_stage{N}.md`를 함께 묶는다.
- 커밋 메시지는 `Task #150 Stage {N}: {핵심 내용 요약}` 형식을 따른다.
- 최종 보고서 커밋은 `Task #150 Stage 3 + 최종 보고서: semantic merge conflict 절차 보강` 형식을 사용한다.

## 단계 의존성

- Stage 2는 Stage 1의 대조 결과 확정 후 진행한다.
- Stage 3은 Stage 2의 manual 원칙과 테스트 기반 위에서 진행한다.
- 최종 보고와 PR 게시는 Stage 3 통합 검증 후 진행한다.

## 위험과 대응

- **절차 추상화 과다**: conflict inventory, 양쪽 의도 확인, 주변 계약 확인, targeted 검증처럼 관찰 가능한 행동으로 문서화한다.
- **기존 merge 정책 약화**: rebase/squash/force 금지와 `origin/main` merge 예외 조건은 유지하고, 충돌 해결 품질 기준만 추가한다.
- **문서 중복**: `git_workflow_guide.md`를 원칙의 진실 원천으로 두고 다른 문서는 사용 시점의 체크포인트와 링크만 둔다.

## 승인 요청 사항

- 작업지시자가 "pr까지 승인"을 명시했으므로 이 구현계획서 기준으로 Stage 1부터 최종 PR 게시까지 계속 진행한다.
