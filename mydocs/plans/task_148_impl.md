# 구현계획서 — main merge 후 배포 검증 누락 사례 전수 조사

수행계획서: [`task_148.md`](task_148.md)
GitHub Issue: [#148](https://github.com/kdm1jkm/ttscore/issues/148)

## 단계 개요

| Stage | 제목 | 주요 산출 | 검증 |
|---|---|---|---|
| 1 | 조사 기준과 데이터 수집 범위 확정 | `mydocs/working/task_148_stage1.md` | merged PR, `Deploy Supabase migrations`, `Verify` 목록 조회 |
| 2 | GitHub Actions·deployment 이력 전수 조사 | `mydocs/working/task_148_stage2.md` | 실패 run 상세, 실패 로그, deployment API 조회 |
| 3 | PR·Issue·보고서 교차 검토 | `mydocs/working/task_148_stage3.md` | 관련 PR/Issue 및 `mydocs/` 산출물 확인 |
| 4 | 조사 보고서 작성과 검증 | `mydocs/report/task_148_report.md`, `mydocs/working/task_148_stage4.md` | 수용 기준 자체 검증, `git diff --check`, `git status --short` |

## 문서 위치 확인

수행계획서의 "문서 위치 판단"과 실제 Stage 산출물 경로가 일치한다. 이번 task는 제품/사용자/기여자/외부 통합/API/아키텍처/로드맵 문서를 만들거나 수정하지 않고, 조회 기반 조사 산출물만 `mydocs/`에 남긴다.

| 파일 | 수행계획서상 선택 위치 | Stage 산출물 경로 | 일치 여부 | 비고 |
|---|---|---|---|---|
| `mydocs/report/task_148_report.md` | `mydocs/report/` | `mydocs/report/task_148_report.md` | OK | 내부 조사 최종 보고서 |
| `mydocs/working/task_148_stage{N}.md` | `mydocs/working/` | `mydocs/working/task_148_stage{N}.md` | OK | 단계별 완료 보고서 |
| 제품/운영 절차 문서 | 변경 없음 | 해당 없음 | OK | 이번 task 제외 범위 |

## Stage 1 — 조사 기준과 데이터 수집 범위 확정

### 산출물

신규:

- `mydocs/working/task_148_stage1.md`

수정:

- 없음

### 변경 내용

- main merge 후 production 배포 실패, 배포 전제 검증 실패, 단순 CI 실패의 분류 기준을 고정한다.
- merged PR, `Deploy Supabase migrations`, `Verify` workflow 목록을 조회해 다음 단계 수집 범위를 확정한다.
- 조회 조건, 기준 run, 기준 PR 목록을 단계 보고서에 기록한다.

### 검증

```bash
gh pr list --state merged --base main --json number,title,mergedAt,mergeCommit,headRefOid,url --limit 100
gh run list --workflow "Deploy Supabase migrations" --json databaseId,displayTitle,headSha,conclusion,createdAt,url --limit 100
gh run list --workflow "Verify" --json databaseId,displayTitle,headSha,conclusion,createdAt,url --limit 100
git diff --check
```

### 커밋

```text
Task #148 Stage 1: 조사 기준 확정
```

## Stage 2 — GitHub Actions·deployment 이력 전수 조사

### 산출물

- `mydocs/working/task_148_stage2.md`

### 변경 내용

- Stage 1 범위에서 실패 또는 운영 배포 검증 누락 의심 run을 상세 조회한다.
- `Deploy Supabase migrations` 실패 run의 job, 실패 로그, head SHA, run URL을 기록한다.
- GitHub deployment와 deployment status API를 조회해 production 배포 상태와 Actions run을 대조한다.

### 검증

```bash
gh run view 29935079818 --json databaseId,name,displayTitle,headSha,conclusion,jobs,url
gh run view 29935079818 --log-failed
gh api repos/kdm1jkm/ttscore/deployments?per_page=100
git diff --check
```

### 커밋

```text
Task #148 Stage 2: Actions 배포 이력 조사
```

## Stage 3 — PR·Issue·보고서 교차 검토

### 산출물

- `mydocs/working/task_148_stage3.md`

### 변경 내용

- Issue #28, Issue #134, Issue #148, PR #135, PR #147의 본문·댓글·merge commit/head SHA를 확인한다.
- 관련 `mydocs/plans/`, `mydocs/working/`, `mydocs/report/` 산출물을 조회해 pending 검증 항목과 merge gate 누락 여부를 확인한다.
- Stage 2의 GitHub 원본 데이터와 문서 근거를 대조해 적발 사례와 제외 사례를 확정한다.

### 검증

```bash
gh pr view 135 --json number,title,mergeCommit,headRefOid,body,comments,url
gh pr view 147 --json number,title,mergeCommit,headRefOid,body,comments,url
gh issue view 28 --json number,title,state,body,comments,url
gh issue view 134 --json number,title,state,body,comments,url
gh issue view 148 --json number,title,state,body,comments,url
git diff --check
```

### 커밋

```text
Task #148 Stage 3: PR Issue 근거 교차 검토
```

## Stage 4 — 조사 보고서 작성과 검증

### 산출물

- `mydocs/report/task_148_report.md`
- `mydocs/working/task_148_stage4.md`

### 변경 내용

- 전수 조사 범위, 제외 기준, 적발 사례 표, 제외 사례, 후속 필요 여부를 최종 보고서에 작성한다.
- PR #147 / Task #28 실패 run `29935079818`을 조사 결과에 포함한다.
- 수용 기준별 충족 여부와 남은 후속 작업 후보를 정리한다.

### 검증

```bash
git diff --check
git status --short
```

### 커밋

```text
Task #148 Stage 4 + 최종 보고서: 조사 결과 정리
```

## 검증

- 각 Stage 검증 명령은 단계 보고서 작성 전에 실행한다.
- 실패한 검증은 단계 완료로 처리하지 않는다.
- GitHub 조회는 읽기 전용으로 수행하고 workflow 재실행, 운영 DB 변경, migration history 변경은 하지 않는다.
- Next.js 서버 검증은 기본 수행하지 않는다. 필요 시 계산 포트 `10148`을 사용한다.

## 커밋

- 단계 커밋은 단계 산출물과 `mydocs/working/task_148_stage{N}.md`를 함께 묶는다.
- Stage 4는 최종 보고서와 `mydocs/working/task_148_stage4.md`를 함께 묶어 `Task #148 Stage 4 + 최종 보고서: 조사 결과 정리`로 커밋한다.

## 단계 의존성

- Stage 2는 Stage 1의 조회 범위와 분류 기준 확정 후 진행한다.
- Stage 3은 Stage 2의 실패 run·deployment 근거 수집 후 진행한다.
- Stage 4는 Stage 3의 교차 검토 결과로 적발·제외 사례가 확정된 뒤 진행한다.

## 위험과 대응

- **GitHub API 페이지네이션 누락**: `--limit 100`, `per_page=100`을 사용하고 필요 시 조회 범위를 보고서에 명시한다.
- **운영 검증 실패 과대 분류**: main merge 이후 production 배포 또는 배포 전제 검증과 연결되는지 확인해 단순 CI 실패와 분리한다.
- **문서 근거와 Actions 근거 불일치**: Actions run/deployment 식별자를 1차 근거로 두고 PR/Issue/mydocs 기록은 보조 근거로 표시한다.
- **조회 중 부작용 위험**: `gh` 조회와 GET API만 사용하고 workflow 재실행·운영 DB 변경은 수행하지 않는다.

## 승인 요청 사항

- Stage 1~4 분할, 산출물, 검증 명령, 커밋 메시지 기준
- Stage 4에서 최종 보고서까지 작성하고 `Task #148 Stage 4 + 최종 보고서: 조사 결과 정리`로 커밋하는 방식
- 이번 task에서 소스 코드·migration·운영 DB·절차 문서 수정을 제외하는 범위
