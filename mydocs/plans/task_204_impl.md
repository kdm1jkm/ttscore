# Task #204 구현계획서

수행계획서: [`task_204.md`](task_204.md)
GitHub Issue: [#204](https://github.com/kdm1jkm/ttscore/issues/204)

## 단계 개요

| Stage | 제목 | 주요 산출 | 검증 |
|---|---|---|---|
| 1 | keep-alive workflow 구현 | `.github/workflows/keep-supabase-active.yml`, 계약 테스트 | PIN GREEN, RED→GREEN, lint |
| 2 | 통합·보안 검증 | Stage 2 보고서와 검증 기록 | `pnpm verify`, security review |
| 3 | 최종 QA와 게시 준비 | review-work 결과, 최종 검증·보고 | 병렬 review, `pnpm verify` |

## 문서 위치 확인

수행계획서의 문서 위치 판단과 동일하게 제품 공식 문서는 변경하지 않고 Hyper-Waterfall 작업 산출물만 `mydocs/`에 둔다.

| 파일 | 수행계획서상 선택 위치 | Stage 산출물 경로 | 일치 여부 | 비고 |
|---|---|---|---|---|
| 수행·구현계획서 | `mydocs/plans/` | `mydocs/plans/task_204*.md` | OK | 작업 계획 |
| 단계 보고서 | `mydocs/working/` | `mydocs/working/task_204_stage{1,2,3}.md` | OK | 단계별 근거 |
| 최종 보고서 | `mydocs/report/` | `mydocs/report/task_204_report.md` | OK | PR 게시 근거 |

## Stage 1 — keep-alive workflow 구현

### 산출물

신규:

- `.github/workflows/keep-supabase-active.yml`
- `tests/integration/supabase/supabase-keep-alive-workflow.test.ts`
- `mydocs/working/task_204_stage1.md`

수정:

- 해당 없음

### 변경 내용

- 기존 deploy workflow 계약 테스트를 변경 전 PIN GREEN으로 기록한다.
- 새 계약 테스트를 먼저 작성해 workflow 부재로 인한 RED를 확인한다.
- 월·수·금 주 3회 cron과 수동 실행 트리거를 제공하는 별도 workflow를 추가한다.
- `contents: read`, `production` environment, `SUPABASE_DB_URL` 검증, 고정 `SELECT 1` 계약을 테스트한다.
- 기존 migration workflow 파일은 수정하지 않는다.

### 검증

```bash
node --env-file-if-exists=.env --test tests/integration/supabase/supabase-deploy-workflow.test.ts
node --env-file-if-exists=.env --test tests/integration/supabase/supabase-keep-alive-workflow.test.ts
pnpm lint
git diff --check
```

변경 TypeScript 테스트 파일의 LSP diagnostics 오류가 0인지 확인한다.

### 커밋

```text
Task #204 Stage 1: Supabase keep-alive workflow 추가
```

## Stage 2 — 통합·보안 검증

### 산출물

- `mydocs/working/task_204_stage2.md`

### 변경 내용

- 전체 lint, test coverage, core coverage, build를 실행한다.
- workflow secret 검증, 최소 권한, read-only SQL, migration workflow 비변경을 보안 관점에서 재검토한다.
- 검증 실패가 이번 변경에서 발생했다면 Stage 2 범위 안에서 최소 수정하고 관련 검증을 다시 실행한다.

### 검증

```bash
pnpm verify
git diff --check
git status --short
```

### 커밋

```text
Task #204 Stage 2: 통합 및 보안 검증 완료
```

## Stage 3 — 최종 QA와 게시 준비

### 산출물

- `mydocs/working/task_204_stage3.md`
- review-work 병렬 검토 근거

### 변경 내용

- 목표·제약, 코드 품질, 보안, hands-on QA, 저장소 맥락을 독립 검토한다.
- 각 finding을 직접 확인하고 success criterion을 막는 finding을 모두 해소한다.
- cron 표현을 정확히 고정하고 한 번 실행 실패 후에도 다음 성공까지 최대 5일인 주 3회 cadence로 보강한다.
- 최종 diff, diagnostics, 전체 검증, clean working tree를 확인한다.
- merge 후 main에서 실행할 `workflow_dispatch` 시나리오를 확정한다.

### 검증

```bash
pnpm verify
git diff --check
git status --short
```

review-work의 모든 필수 검토가 blocking finding 없이 완료되어야 한다.

### 커밋

```text
Task #204 Stage 3: 최종 QA 및 게시 준비 완료
```

## 검증

- 각 Stage 검증 명령은 단계 보고서 작성 전에 실행한다.
- 실패한 검증은 단계 완료로 처리하지 않는다.
- 계획 변경이 필요하면 구현계획서를 먼저 갱신하고 현재 스레드의 작업지시자 승인 범위를 재확인한다.
- 문서 위치가 수행계획서 판단과 달라지면 구현 전에 계획 문서를 갱신한다.
- post-merge 실제 GitHub Actions 실행은 최종 보고서와 PR 본문의 원격 검증 한계로 명시하고 merge 직후 실행 결과를 추가 증거로 남긴다.

## 커밋

- 단계 커밋은 단계 산출물과 `mydocs/working/task_204_stage{N}.md`를 함께 묶는다.
- 커밋 메시지는 `Task #204 Stage {N}: {핵심 내용 요약}` 형식을 따른다.

## 단계 의존성

- Stage 2는 Stage 1의 산출물 확정 후 진행한다.
- Stage 3은 Stage 2의 검증과 보고서 커밋 후 진행한다.
- PR 게시와 merge는 Stage 3 및 최종 보고서 완료 후 진행한다.
- post-merge workflow QA와 Issue 자동 종료 확인은 merge 완료 후 진행한다.

## 위험과 대응

- **cron 간격 오류·단일 실패**: 테스트에서 `17 3 * * 1,3,5` 표현을 고정하고, 한 번 실패해도 다음 성공까지 최대 5일인 주 3회 실행을 검증한다.
- **secret 노출**: workflow와 로그에서 URL을 출력하지 않고 GitHub secret expression만 사용한다.
- **쓰기 작업 혼입**: 쿼리를 고정 `SELECT 1`로 제한하고 mutation keyword 부재를 테스트한다.
- **배포 회귀**: 기존 deploy workflow 파일 비변경과 기존 계약 테스트 GREEN을 확인한다.
- **runner 환경 차이**: merge 후 main workflow를 실제 dispatch하여 `psql` 실행 성공을 검증한다.

## 승인 요청 사항

- 3개 Stage 분할, 산출물, 검증 명령, 커밋 메시지
- 현재 스레드의 “PR merge까지 수행” 지시를 각 Stage 진행과 최종 merge의 명시 승인으로 적용
