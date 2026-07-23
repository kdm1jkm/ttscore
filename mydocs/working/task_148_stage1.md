# 단계 보고서 — Task #148 Stage 1

GitHub Issue: [#148](https://github.com/kdm1jkm/ttscore/issues/148)
구현계획서: [`task_148_impl.md`](../plans/task_148_impl.md)
Stage: 1

## 단계 목적

Stage 1은 main merge 후 production 배포 검증 누락 사례 전수 조사의 기준과 수집 범위를 고정하는 단계다. main merge, production 배포, 배포 전제 검증, 단순 CI 실패를 분리하고, 이후 Stage에서 상세 조회할 GitHub PR/run 범위를 확정했다.

## 산출물

| 파일 | 변경 요약 |
|---|---|
| `mydocs/working/task_148_stage1.md` | 조사 기준, 조회 범위, Stage 1 검증 결과 기록 |

## 본문 변경 정도 / 본문 무손실 여부

문서 신규 작성만 수행했다. 기존 제품 코드, migration, 운영 DB, 절차 문서는 변경하지 않았다.

## 조사 기준

| 분류 | 포함 여부 | 기준 |
|---|---:|---|
| main merge 후 production 배포 실패 | 포함 | merged PR의 merge commit SHA에서 `Deploy Supabase migrations` 또는 deployment status가 failure인 경우 |
| main merge 후 배포 전제 검증 실패 | 포함 | main merge 직후 `Verify` 등 배포 전제 workflow가 실패해 운영 배포 gate가 충족되지 않은 경우 |
| merge 전 PR/head SHA의 일반 CI 실패 | 제외 | main merge commit이 아니고 PR 내부에서 수정·재실행 가능한 실패인 경우 |
| workflow 취소·skipped | 제외 후보 | 운영 배포 또는 배포 전제 검증을 실제로 막거나 실패시키지 않은 경우 |
| 운영 변경 없는 문서/로컬 검증 실패 | 제외 후보 | production 배포 검증과 직접 연결되지 않는 경우 |

## 수집 범위

- merged PR: `main` 대상 merged PR 71건, PR #1부터 PR #147까지 조회.
- `Deploy Supabase migrations`: 최근 100건 요청 기준 실제 10건 조회.
- `Verify`: 최근 100건 조회.
- Stage 2 상세 조회 대상:
  - `Deploy Supabase migrations` failure run `29935079818` — PR #147 merge commit `cc83402187b4231501b9e3309f6727ade4bf6878`.
  - `Deploy Supabase migrations` failure run `29686810215` — PR #131 관련 head SHA `4da1f4a626f84b43355164b7c030ffd1678a93c4`.
  - `Verify` failure run `29673671376`, `29667743956`, `29667539015` — main merge commit 여부와 운영 배포 관련성은 Stage 2·3에서 제외 기준으로 확인.

## 검증 결과

실행 명령:

```bash
gh pr list --state merged --base main --json number,title,mergedAt,mergeCommit,headRefOid,url --limit 100
gh run list --workflow "Deploy Supabase migrations" --json databaseId,displayTitle,headSha,conclusion,createdAt,url --limit 100
gh run list --workflow "Verify" --json databaseId,displayTitle,headSha,conclusion,createdAt,url --limit 100
gh pr list --state merged --base main --json number,title,mergedAt,mergeCommit,headRefOid,url --limit 100 --jq "{count:length, newest:.[0], oldest:.[length-1], recent:.[0:10]}"
gh run list --workflow "Deploy Supabase migrations" --json databaseId,displayTitle,headSha,conclusion,createdAt,url --limit 100 --jq ".[] | select(.conclusion != \"success\") | [.databaseId,.createdAt,.conclusion,.displayTitle,.headSha,.url] | @tsv"
gh run list --workflow "Deploy Supabase migrations" --json databaseId,displayTitle,headSha,conclusion,createdAt,url --limit 100 --jq ".[] | [.databaseId,.createdAt,.conclusion,.displayTitle,.headSha] | @tsv"
gh run list --workflow "Verify" --json databaseId,displayTitle,headSha,conclusion,createdAt,url --limit 100 --jq ".[] | select(.conclusion != \"success\" and .conclusion != \"skipped\") | [.databaseId,.createdAt,.conclusion,.displayTitle,.headSha,.url] | @tsv"
```

결과:

- OK — merged PR 조회 결과: 71건, 최신 PR #147, 최구 PR #1.
- OK — `Deploy Supabase migrations` 조회 결과: 10건, failure 2건.
  - `29935079818`, `2026-07-22T15:48:08Z`, failure, `Task #28: 예선과 토너먼트를 지원하는 대회 기능 도입 (PR #147)`, `cc83402187b4231501b9e3309f6727ade4bf6878`.
  - `29686810215`, `2026-07-19T12:20:51Z`, failure, `feat(#128): 경기방 Realtime snapshot 통합 (PR #131)`, `4da1f4a626f84b43355164b7c030ffd1678a93c4`.
- OK — `Verify` 최근 100건 조회 결과: failure 3건.
  - `29673671376`, `2026-07-19T04:40:13Z`, failure, `Task #111: 개발 Origin 환경변수 관리 일반화`, `8c0c2e9901085d8db28c7e02b437ed77e61cfc19`.
  - `29667743956`, `2026-07-19T00:55:14Z`, failure, `Task #96: 사용자용 자동 랜덤 식별자 기반 devup·produp 및 단일 Docker Compose 통합`, `226e008fe0a6f7786891314517429b8a7d7c84b8`.
  - `29667539015`, `2026-07-19T00:47:55Z`, failure, `Task #96: 사용자용 자동 랜덤 식별자 기반 devup·produp 및 단일 Docker Compose 통합`, `5154f5b2d6ba63e75ba6710714f010d5ec60b39d`.

## 잔여 위험

- GitHub Actions 목록은 `--limit 100` 기준이다. 현재 `Deploy Supabase migrations`는 실제 10건만 반환되어 workflow 전체 범위로 볼 수 있으나, `Verify`는 100건 상한에 걸렸다. Stage 2·3에서는 실패 run과 main merge commit 연결 여부를 우선 확인한다.

## 다음 단계 영향

- Stage 2는 `Deploy Supabase migrations` failure run 2건과 GitHub deployment API를 상세 조회한다.
- Stage 3은 `Verify` failure 3건이 main merge 후 배포 전제 검증 실패인지, PR 내부 실패인지 교차 검토한다.

## 승인 요청

- Stage 1 산출물과 검증 결과를 승인하면 Stage 2로 진행한다. 작업지시자가 이미 "stage 4까지 진행"을 지시했으므로 같은 지시에 따라 Stage 2로 이어간다.
