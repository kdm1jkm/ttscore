# Task #204 수행계획서

GitHub Issue: [#204](https://github.com/kdm1jkm/ttscore/issues/204)

## 목적

운영 Supabase 프로젝트에 데이터 변경 없는 경량 요청을 정기적으로 보내 장기간 비활성으로 인한 자동 pause 가능성을 줄인다. 예약 실행과 수동 실행을 모두 제공하고, 실패 원인이 GitHub Actions에서 명확히 드러나도록 한다.

## 배경

현재 [운영 migration workflow](../../.github/workflows/deploy-supabase.yml)는 `main`의 migration 관련 변경을 운영 DB에 반영하지만, 주기적인 활성 상태 유지 용도로 실행되지는 않는다. keep-alive를 migration 배포와 결합하면 예약 실행이 스키마 작업을 반복할 수 있으므로 별도 workflow로 분리해야 한다.

Issue #204의 수용 기준에 따라 기존 `production` environment와 `SUPABASE_DB_URL` secret 계약을 재사용하되, read-only SQL만 실행하고 권한을 최소화한다.

## 범위

### 포함

- `schedule`과 `workflow_dispatch`를 제공하는 별도 GitHub Actions workflow
- `production` environment의 `SUPABASE_DB_URL` 검증
- 데이터 변경 없는 경량 SQL 실행
- workflow 트리거, 권한, secret, 쿼리 계약을 검증하는 integration test
- 기존 Supabase migration workflow 회귀 검증
- merge 후 실제 `workflow_dispatch` 성공 확인

### 제외

- Supabase 요금제 또는 프로젝트 설정 변경
- 애플리케이션 API, 화면, 런타임 데이터 계층 변경
- database migration 또는 schema 변경
- 기존 migration 배포 workflow의 트리거·작업 순서 변경
- 신규 GitHub secret 또는 environment 생성

## 설계 방향

- migration 배포와 독립된 `.github/workflows/keep-supabase-active.yml`을 추가한다.
- GitHub Actions의 cron은 월·수·금 주 3회로 설정한다. 한 번 실행이 실패해도 다음 성공까지 최대 5일이므로 7일 임계점에 2일의 여유를 유지한다.
- workflow 권한은 `contents: read`로 제한하고, `production` environment의 기존 `SUPABASE_DB_URL`만 사용한다.
- 쿼리 전에 secret 존재 여부와 PostgreSQL URL scheme을 검증한다.
- runner에 제공되는 PostgreSQL client로 `SELECT 1`만 실행하며 migration CLI와 애플리케이션 secret은 사용하지 않는다.
- 기존 workflow 계약 테스트와 같은 `node:test` 기반 파일 내용 검증 패턴을 따른다.

## 문서 위치 판단

제품·사용자·기여자·외부 통합·API·아키텍처·로드맵 공식 문서는 변경하지 않는다. 이번 문서는 Hyper-Waterfall 작업 추적 산출물이므로 기존 정책에 따라 `mydocs/plans`, `mydocs/working`, `mydocs/report`에 둔다.

| 파일 | 분류 | 대상 독자 | 선택 위치 | 대안 위치 | 선택 이유 |
|---|---|---|---|---|---|
| Task 계획·단계·최종 보고서 | 작업 산출물 | 내부 작업자 | `mydocs/` | 공식 문서 루트 | 제품 사용법이 아니라 Issue #204의 실행·검증 기록이다. |

## 예상 변경 파일

신규:

- `.github/workflows/keep-supabase-active.yml`
- `tests/integration/supabase/supabase-keep-alive-workflow.test.ts`
- `mydocs/plans/task_204.md`
- `mydocs/plans/task_204_impl.md`
- `mydocs/working/task_204_stage1.md`
- `mydocs/working/task_204_stage2.md`
- `mydocs/working/task_204_stage3.md`
- `mydocs/report/task_204_report.md`

수정:

- 해당 없음

이번 task 산출물:

- `mydocs/plans/task_204.md`
- `mydocs/plans/task_204_impl.md`
- `mydocs/working/task_204_stage1.md`
- `mydocs/working/task_204_stage2.md`
- `mydocs/working/task_204_stage3.md`
- `mydocs/report/task_204_report.md`

## 잠정 단계

- **Stage 1 — keep-alive workflow 구현**
  - 기존 deploy workflow PIN과 새 계약 테스트 RED를 먼저 캡처한다.
  - 별도 workflow를 최소 구현하고 관련 테스트 GREEN을 캡처한다.
- **Stage 2 — 통합·보안 검증**
  - lint, 전체 test, build를 포함한 통합 검증을 실행한다.
  - secret·permission·read-only 쿼리 경계와 기존 migration workflow 회귀를 검토한다.
- **Stage 3 — 최종 QA와 게시 준비**
  - 병렬 post-implementation review와 전체 검증을 통과한다.
  - 최종 보고서, PR 검증 근거, merge 후 실제 workflow 실행 시나리오를 확정한다.

## 검증 계획

### 단계별 검증

- Stage 1
  - `node --env-file-if-exists=.env --test tests/integration/supabase/supabase-deploy-workflow.test.ts`
  - `node --env-file-if-exists=.env --test tests/integration/supabase/supabase-keep-alive-workflow.test.ts`
  - `pnpm lint`
  - 변경 파일 LSP diagnostics
- Stage 2
  - `pnpm verify`
  - `git diff --check`
  - security review checklist
- Stage 3
  - review-work 병렬 검토에서 blocking finding 0
  - `pnpm verify`
  - `git status --short`

### 통합 검증

- main merge 후 `gh workflow run keep-supabase-active.yml --repo kdm1jkm/ttscore --ref main`으로 수동 실행한다.
- 해당 run을 `gh run watch <run-id> --repo kdm1jkm/ttscore --exit-status`로 관찰해 `success`를 확인한다.
- PR이 `MERGED`이고 연결된 Issue #204가 GitHub에 의해 자동 `CLOSED` 되었는지 확인한다.
- `git status --short`가 PR 준비 전 빈 출력이다.
- `git diff --check`가 경고 없이 통과한다.

## 리스크

- **GitHub cron 지연·단일 실패**: schedule 실행 시각은 보장되지 않으므로 월·수·금 주 3회로 실행해 한 번 실패해도 다음 성공까지 최대 5일을 유지한다.
- **secret 형식 오류**: 쿼리 전 scheme 검증으로 잘못된 값의 사용을 차단한다.
- **migration 결합 위험**: keep-alive를 별도 workflow로 분리하고 기존 deploy workflow 파일을 수정하지 않는다.
- **쓰기 쿼리 위험**: 고정된 `SELECT 1`만 실행하도록 테스트와 리뷰에서 검증한다.
- **runner 도구 가용성**: GitHub-hosted Ubuntu runner의 PostgreSQL client를 실제 post-merge dispatch로 검증한다.

## 승인 요청 사항

- 별도 workflow 분리, 주 3회 cron, 기존 production DB secret 재사용, `SELECT 1` read-only 쿼리 방향
- 애플리케이션·schema·migration workflow 변경 제외
- Issue 등록부터 PR merge까지 수행하라는 현재 스레드의 명시 지시에 따라 후속 Hyper-Waterfall 단계 산출물과 검증을 연속 수행

승인된 범위를 `task_204_impl.md`에서 단계별 산출물, 검증 명령, 커밋 메시지로 구체화한다.
