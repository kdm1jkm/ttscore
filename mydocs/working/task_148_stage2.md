# 단계 보고서 — Task #148 Stage 2

GitHub Issue: [#148](https://github.com/kdm1jkm/ttscore/issues/148)
구현계획서: [`task_148_impl.md`](../plans/task_148_impl.md)
Stage: 2

## 단계 목적

Stage 2는 Stage 1에서 확정한 `Deploy Supabase migrations` failure run과 GitHub deployment API를 상세 조회해 main merge 후 production 배포 검증 실패 사례를 원본 run/deployment 근거로 정리하는 단계다.

## 산출물

| 파일 | 변경 요약 |
|---|---|
| `mydocs/working/task_148_stage2.md` | Actions run 상세, failure log 핵심, deployment status 대조 결과 기록 |

## 본문 변경 정도 / 본문 무손실 여부

문서 신규 작성만 수행했다. GitHub 조회는 읽기 전용 명령만 사용했고 workflow 재실행, 운영 DB 변경, migration history 수정은 수행하지 않았다.

## Actions failure 상세

| Run | PR/제목 | Head SHA | Job | 실패 단계 | 실패 원인 로그 핵심 | 1차 분류 |
|---|---|---|---|---|---|---|
| [`29935079818`](https://github.com/kdm1jkm/ttscore/actions/runs/29935079818) | PR #147 / Task #28 대회 기능 도입 | `cc83402187b4231501b9e3309f6727ade4bf6878` | `deploy` | `Preview pending migrations` | `Found local migration files to be inserted before the last migration on remote database`; `20260719090000_add_event_competition_storage.sql`, `20260719120000_add_room_tournament_ownership.sql`; exit code 1 | 적발 사례 |
| [`29686810215`](https://github.com/kdm1jkm/ttscore/actions/runs/29686810215) | PR #131 / Task #128 Realtime snapshot 통합 | `4da1f4a626f84b43355164b7c030ffd1678a93c4` | `deploy` | `Preview pending migrations` | `Found local migration files to be inserted before the last migration on remote database`; `20260719120000_separate_room_realtime_event.sql`; exit code 1 | 적발 후보, Stage 3 교차 검토 필요 |

두 failure 모두 `deploy` job의 실패 단계가 동일하게 `Preview pending migrations`였다. 실패 종류도 production DB의 remote migration history보다 앞선 timestamp의 local migration을 뒤늦게 삽입하려는 Supabase CLI 거부다.

## Deployment API 대조

`gh api repos/kdm1jkm/ttscore/deployments?per_page=100`은 production 계열 deployment 24건을 반환했다. `Deploy Supabase migrations` workflow와 직접 연결되는 최근 `environment=production`, `ref=main` deployment는 10건이다.

| Deployment | SHA | 생성 시각 | 최종 상태 | 연결 run |
|---:|---|---|---|---|
| `5558492594` | `cc83402187b4231501b9e3309f6727ade4bf6878` | 2026-07-22T15:48:09Z | failure | `29935079818` |
| `5542964574` | `35e7b20fd2cf19c20e11d7e1ffdda47b7038ded9` | 2026-07-21T17:39:25Z | success | `29853866778` |
| `5511136832` | `06487b05bbe66dba1be56a1af9a28a3ac45a0543` | 2026-07-19T13:38:59Z | success 후 inactive | `29689284803` |
| `5510576801` | `4da1f4a626f84b43355164b7c030ffd1678a93c4` | 2026-07-19T12:20:51Z | failure | `29686810215` |
| `5509363619` | `ca3bac12ad59c47edc6fb7a9a225396883d79dbc` | 2026-07-19T09:06:39Z | success 후 inactive | `29680996255` |
| `5509127879` | `99499d82df79bbca35c4e88a77b2d6d32abab9c6` | 2026-07-19T08:26:26Z | success 후 inactive | `29679823633` |
| `5508595590` | `538707308c9f075676cac1a4ea492bef2dcd3e35` | 2026-07-19T06:54:19Z | success 후 inactive | `29677196333` |
| `5506818859` | `6438ad0588d660b46ebc8a725797cef78b08dfa9` | 2026-07-19T01:03:41Z | success 후 inactive | `29667983242` |
| `5498257012` | `1f70d4d2d109d7c8eb1e36f543ab41659f47758b` | 2026-07-18T02:50:39Z | success 후 inactive | `29627754988` |
| `5497784022` | `430348ed65a3c8bd2b210b15313e3b9dc89e9826` | 2026-07-18T01:25:14Z | success 후 inactive | `29625154552` |

## 검증 결과

실행 명령:

```bash
gh run view 29935079818 --json databaseId,name,displayTitle,headSha,conclusion,jobs,url
gh run view 29935079818 --log-failed
gh run view 29686810215 --json databaseId,name,displayTitle,headSha,conclusion,jobs,url
gh run view 29686810215 --log-failed
gh run view 29935079818 --json jobs --jq '.jobs[] | [.name,.conclusion,([.steps[] | select(.conclusion == "failure") | .name] | join(", "))] | @tsv'
gh run view 29686810215 --json jobs --jq '.jobs[] | [.name,.conclusion,([.steps[] | select(.conclusion == "failure") | .name] | join(", "))] | @tsv'
gh api repos/kdm1jkm/ttscore/deployments?per_page=100
gh api repos/kdm1jkm/ttscore/deployments?per_page=100 --jq ".[] | [.id,.environment,.sha,.ref,.created_at,.updated_at] | @tsv"
gh api repos/kdm1jkm/ttscore/deployments/5558492594/statuses --jq ".[] | [.id,.state,.created_at,.log_url] | @tsv"
gh api repos/kdm1jkm/ttscore/deployments/5510576801/statuses --jq ".[] | [.id,.state,.created_at,.log_url] | @tsv"
```

결과:

- OK — run `29935079818`: conclusion `failure`, job `deploy`, 실패 단계 `Preview pending migrations`, deployment status `failure`.
- OK — run `29686810215`: conclusion `failure`, job `deploy`, 실패 단계 `Preview pending migrations`, deployment status `failure`.
- OK — deployment API: 최근 production/main deployment 10건 중 failure는 `5558492594`, `5510576801` 2건이고 나머지는 success 또는 이후 inactive였다.
- OK — 두 failure 모두 production migration history와 local migration timestamp 순서 불일치 계열이다.

## 잔여 위험

- Run `29686810215`는 PR #131 관련 표시가 있으나 Issue #148의 참고 목록에는 포함되어 있지 않다. Stage 3에서 PR #131·관련 이슈 문서가 확인 가능하면 적발 사례로 확정하고, 근거 부족 시 별도 조사 필요로 분류한다.

## 다음 단계 영향

- Stage 3은 PR #147/Task #28과 PR #131/Task #128 또는 관련 문서의 merge 전 검증 상태를 교차 확인한다.
- `Verify` failure 3건은 Stage 3에서 main merge 후 배포 전제 검증 실패인지 PR 내부 실패인지 제외 기준으로 판정한다.

## 승인 요청

- Stage 2 산출물과 검증 결과를 승인하면 Stage 3으로 진행한다. 작업지시자가 이미 "stage 4까지 진행"을 지시했으므로 같은 지시에 따라 Stage 3으로 이어간다.
