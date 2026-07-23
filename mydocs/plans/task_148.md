# 수행계획서 — main merge 후 배포 검증 누락 사례 전수 조사

GitHub Issue: [#148](https://github.com/kdm1jkm/ttscore/issues/148)

## 목적

main merge 이후 production 배포 또는 배포 전제 검증이 실패한 사례를 GitHub 이력에서 전수 조사한다. 단순 CI 실패와 운영 배포 검증 누락을 분리하고, 각 사례의 PR, merge commit 또는 head SHA, workflow/deployment run, 실패 단계, 원인, 누락된 merge gate, 후속 처리 필요 여부를 표로 남긴다.

이번 조사는 PR #147 / Task #28의 `Deploy Supabase migrations` 실패를 포함하며, 후속 수정 task가 바로 참조할 수 있는 조사 보고서를 산출하는 것을 완료 조건으로 둔다.

## 배경

PR #147 merge 후 production `Deploy Supabase migrations` workflow가 실패했다. 알려진 원인은 production migration history와 merge된 저장소 migration timestamp 순서 불일치다.

작업지시자는 해당 단건 수정이 아니라 "merge를 잘못한 사례 모두 적발"을 요구했다. 따라서 GitHub PR, Actions run, deployment status, 관련 Issue/PR 보고서를 함께 대조해 main merge 후 운영 배포 검증이 누락되었거나 실패한 사례를 식별한다.

참고 대상은 Issue #28, Issue #134, PR #135, PR #147, 실패 run `29935079818`이다.

## 범위

### 포함

- GitHub PR merge 이력과 merge commit/head SHA 조회
- `Deploy Supabase migrations` workflow run 이력 조회 및 실패 run 상세 확인
- `Verify` workflow run 이력 조회 및 배포 전제 검증 실패 여부 확인
- GitHub deployment/deployment status API 조회
- 관련 Issue/PR 보고서와 merge 전 pending 검증 항목 확인
- 사례별 영향도, 누락된 merge gate, 후속 처리 필요 여부 분류
- 문제가 아닌 사례의 제외 기준과 제외 사유 기록

### 제외

- 소스 코드 수정
- Supabase migration history 수정
- 절차 문서 수정
- 운영 DB 변경
- 실패 사례 수정 PR 작성

## 설계 방향

- 이번 task의 산출물은 조사 보고서다. 운영 배포 실패를 고치는 변경은 후속 task로 분리한다.
- 조사 기준은 "main merge 이후 production 배포 또는 배포 전제 검증 실패"로 둔다. PR 내부의 일반 CI 실패, merge 전 수정 완료된 실패, 운영 배포와 무관한 취소 run은 별도 제외 목록으로 분리한다.
- GitHub 데이터는 `gh run list`, `gh run view`, `gh api`의 원본 식별자(run id, URL, SHA)를 보고서 표에 남긴다.
- 관련 문서 검토는 기존 `mydocs/` 산출물과 PR/Issue 본문·댓글을 우선한다. 제품/사용자 문서나 운영 절차 문서는 변경하지 않는다.
- Next.js 서버 검증이 필요한 task가 아니므로 로컬 서버를 실행하지 않는다. 예외적으로 서버 검증이 필요해지면 Issue 번호 기준 포트 `10148`을 `pnpm dev -p 10148` 또는 `pnpm start -p 10148`에 명시하고 종료 결과를 기록한다.

## 문서 위치 판단

이번 task는 제품/사용자/기여자/외부 통합/API/아키텍처/로드맵 문서를 생성, 이동, 수정하지 않는다. 조사 산출물은 Hyper-Waterfall 내부 작업 기록이며 후속 task 참조용이므로 `mydocs/report/`에 최종 보고서를 둔다.

| 파일 | 분류 | 대상 독자 | 선택 위치 | 대안 위치 | 선택 이유 |
|---|---|---|---|---|---|
| `mydocs/report/task_148_report.md` | 기술 조사·작업 산출물 | 내부 작업자·작업지시자 | `mydocs/report/` | 공식 문서 루트 | 배포 검증 누락 전수 조사 결과이며 사용자용 제품 문서가 아니다. |
| 제품/운영 절차 문서 | 공식 문서/운영 매뉴얼 | 사용자·기여자·에이전트 | 변경 없음 | `docs/`, `mydocs/manual/` | 이번 task 범위에서 절차 수정은 제외되어 있다. |

## 예상 변경 파일

신규:

- `mydocs/plans/task_148.md`
- `mydocs/plans/task_148_impl.md`
- `mydocs/working/task_148_stage{N}.md`
- `mydocs/report/task_148_report.md`

수정:

- 없음

이번 task 산출물:

- `mydocs/plans/task_148.md`
- `mydocs/plans/task_148_impl.md`
- `mydocs/working/task_148_stage{N}.md`
- `mydocs/report/task_148_report.md`

## 잠정 단계

- **Stage 1 — 조사 기준과 데이터 수집 범위 확정**
  - main merge, production 배포, 배포 전제 검증, 단순 CI 실패의 분류 기준을 고정한다.
  - GitHub PR/run/deployment 조회 범위와 명령을 기록하고 재현 가능한 수집 목록을 만든다.
- **Stage 2 — GitHub Actions·deployment 이력 전수 조사**
  - `Deploy Supabase migrations`, `Verify` workflow run과 deployment status를 조회한다.
  - 실패 run별 PR/commit/SHA/단계/로그 근거를 정리한다.
- **Stage 3 — PR·Issue·보고서 교차 검토**
  - 관련 PR/Issue 본문, 댓글, 기존 `mydocs/` 보고서에서 pending 검증 항목과 merge gate 누락 여부를 확인한다.
  - 운영 배포 검증 누락 사례와 제외 사례를 분리한다.
- **Stage 4 — 조사 보고서 작성과 검증**
  - 모든 적발 사례를 표로 정리하고 후속 필요 여부를 분류한다.
  - 원본 GitHub run/deployment/PR 링크와 제외 기준을 검증 가능하게 남긴다.

## 검증 계획

### 단계별 검증

- Stage 1
  - `gh pr list --state merged --base main --json number,title,mergedAt,mergeCommit,headRefOid,url`
  - `gh run list --workflow "Deploy Supabase migrations" --json databaseId,displayTitle,headSha,conclusion,createdAt,url`
  - `gh run list --workflow "Verify" --json databaseId,displayTitle,headSha,conclusion,createdAt,url`
- Stage 2
  - `gh run view {run_id} --json databaseId,name,displayTitle,headSha,conclusion,jobs,url`
  - `gh run view {run_id} --log-failed`
  - `gh api repos/kdm1jkm/ttscore/deployments`
- Stage 3
  - `gh pr view {pr_number} --json number,title,mergeCommit,headRefOid,body,comments,url`
  - `gh issue view {issue_number} --json number,title,state,body,comments,url`
  - 관련 `mydocs/plans/`, `mydocs/working/`, `mydocs/report/` 파일 확인
- Stage 4
  - `git diff --check`
  - `git status --short`

### 통합 검증

- 조사 범위와 제외 기준이 `mydocs/report/task_148_report.md`에 명확히 기록된다.
- 적발된 모든 사례 표가 PR 번호, merge commit 또는 head SHA, workflow/deployment run, 실패 단계, 원인, 후속 필요 여부를 포함한다.
- 문제가 아닌 사례는 제외 기준과 함께 설명된다.
- PR #147 / Task #28 실패 run `29935079818`이 조사 결과에 포함된다.
- 후속 수정 task가 보고서의 사례 표와 원본 링크를 참조할 수 있다.
- PR 준비 전 `git status --short`가 비어 있고 `git diff --check`가 통과한다.

## 리스크

- **GitHub API 조회 누락**: 기본 페이지네이션이나 workflow 이름 필터로 오래된 run이 빠질 수 있다. run list와 deployment API를 범위별로 나누고 원본 조회 조건을 보고서에 남긴다.
- **단순 CI 실패와 운영 검증 실패 혼동**: 실패 run만 수집하면 범위가 과대해질 수 있다. main merge 이후 production 배포 또는 배포 전제 검증과 연결되는지 기준으로 분류한다.
- **문서 근거 불일치**: PR/Issue 보고서와 Actions 로그의 표현이 다를 수 있다. 최종 표는 GitHub run/deployment 식별자를 우선 근거로 삼고 문서는 보조 근거로 표시한다.
- **조사 중 운영 변경 위험**: 이번 task는 조회 전용이다. `gh api`는 GET 조회만 사용하고 운영 DB·migration·workflow 재실행은 수행하지 않는다.

## 승인 요청 사항

- 이번 task를 조회·조사·보고서 작성으로 한정하고, 소스 코드·migration·운영 DB·절차 문서 수정은 제외하는 범위
- 단순 CI 실패와 운영 배포 검증 누락을 분리해 적발 사례와 제외 사례를 모두 기록하는 기준
- 최종 조사 보고서를 `mydocs/report/task_148_report.md`에 작성하는 문서 위치 판단
- Next.js 서버 검증은 기본 수행하지 않되, 필요 시 계산 포트 `10148`을 사용하는 검증 정책

수행계획 승인 후 `task_148_impl.md`에서 단계별 수집 명령, 산출물, 검증 기록, 커밋 메시지를 구체화한다.
