# 단계 보고서 — Task #148 Stage 3

GitHub Issue: [#148](https://github.com/kdm1jkm/ttscore/issues/148)
구현계획서: [`task_148_impl.md`](../plans/task_148_impl.md)
Stage: 3

## 단계 목적

Stage 3은 Stage 2에서 확인한 Actions/deployment 실패를 PR, Issue, 기존 `mydocs/` 산출물과 교차 검토해 실제 적발 사례와 제외 사례를 확정하는 단계다. 특히 PR #131, PR #135, PR #147 및 Issue #28, #128, #134, #148의 merge 전 검증·pending 항목을 대조했다.

## 산출물

| 파일 | 변경 요약 |
|---|---|
| `mydocs/working/task_148_stage3.md` | PR/Issue/report 교차 검토 결과, 적발·제외 사례 확정 근거 기록 |

## 본문 변경 정도 / 본문 무손실 여부

문서 신규 작성만 수행했다. 기존 task 산출물은 읽기 전용으로 확인했고 원문을 수정하지 않았다.

## PR·Issue 교차 검토 요약

| 대상 | Merge/head | 확인 근거 | 판정 |
|---|---|---|---|
| PR #131 / Task #128 | head `c7cb2115936f2f29acfc8ca3440abf762084161b`, merge `4da1f4a626f84b43355164b7c030ffd1678a93c4` | run `29686810215` failure, deployment `5510576801` failure, Issue #134 본문, `task_134.md`·`task_134_report.md` | 적발 사례. PR #135/Task #134로 후속 처리 완료 |
| PR #135 / Task #134 | head `3147450e1ac5b47fd8c6b7377cfb5b826833a308`, merge `06487b05bbe66dba1be56a1af9a28a3ac45a0543` | run `29689284803` success, `task_134_report.md`의 pending 원격 apply 한계 | 제외. PR #131 실패를 복구한 수정 PR이며 post-merge deploy 성공 |
| PR #147 / Task #28 | head `91bcc937e78983359626b4321516442b77519f4b`, merge `cc83402187b4231501b9e3309f6727ade4bf6878` | run `29935079818` failure, deployment `5558492594` failure, Issue #148 본문, `task_28_report.md`, `task_28_stage6.md` | 적발 사례. 후속 처리 필요 |
| `Verify` failure `29673671376` | head `8c0c2e9901085d8db28c7e02b437ed77e61cfc19` | `Verify` workflow failure 목록, PR 검색 결과는 PR #113이나 merge commit `ac661247817f5e8c09bc3842043f5d11830aacb3`와 불일치 | 제외. main merge commit의 post-merge production 검증 실패가 아닌 branch/head 단계 실패 |
| `Verify` failure `29667743956`, `29667539015` | heads `226e008fe0a6f7786891314517429b8a7d7c84b8`, `5154f5b2d6ba63e75ba6710714f010d5ec60b39d` | PR 검색 결과는 PR #103이나 merge commit `6438ad0588d660b46ebc8a725797cef78b08dfa9` 및 head `bdf3d418c6b6647a62271dbc9bd93377e4cdfebb`와 불일치 | 제외. PR 내부 반복 실패로 보이며 main merge 후 운영 배포 검증 실패가 아님 |

## 기존 보고서 근거

### PR #131 / Task #128 → Issue #134로 복구된 사례

- Issue #134 본문은 PR #131 merge 후 Supabase migration 배포 workflow `29686810215`가 `Preview pending migrations`에서 실패했다고 기록한다.
- `task_134.md`는 운영 DB에 `20260719153000_decouple_room_broadcast.sql`이 이미 적용되어 있고 로컬에는 더 이른 `20260719120000_separate_room_realtime_event.sql`이 남아 있어 Supabase CLI 선형 history가 충돌한다고 설명한다.
- `task_134_report.md`는 중복 migration 제거와 canonical 5개 history 계약 테스트를 완료했으나, PR 전 production DB dry-run/apply/final list는 pending이라고 기록했다.
- Stage 2 원격 조회 결과 PR #135 merge 후 `Deploy Supabase migrations` run `29689284803`은 success였으므로 이 사례는 적발·후속 완료로 분류한다.

### PR #147 / Task #28 신규 실패 사례

- `task_28_stage6.md`에는 Stage 6 당시 Docker 통합 검증이 포트 충돌과 구 schema 때문에 MISS였고, PR 전 실제 Supabase 통합 검증이 필수라면 별도 환경이 필요하다는 위험이 남아 있었다.
- `task_28_report.md`에는 PR 직전 최종 검증에서 로컬 `ttscore-supabase-28` stack up/verify/down이 OK로 갱신되어 로컬 Supabase 계약은 충족된 것으로 기록되어 있다.
- 그러나 production DB migration history against actual remote DB를 사전 검증한 근거는 보고서에 없다. post-merge `Deploy Supabase migrations` run `29935079818`이 실제 remote history에서 `20260719090000_add_event_competition_storage.sql`, `20260719120000_add_room_tournament_ownership.sql`의 timestamp 역삽입을 감지해 실패했다.
- 따라서 누락된 merge gate는 "migration 추가·변경 PR이 main merge되기 전 production migration list/dry-run으로 remote history와 local history의 단조 증가 여부를 확인하는 gate"다.

### PR #135 / Task #134 제외 사례

- `task_134_stage4.md`는 PR 전 production apply workflow 재실행과 final migration list 확인을 pending으로 남겼지만, PR #135 merge 후 `Deploy Supabase migrations` run `29689284803`은 success였다.
- 따라서 PR #135는 운영 배포 검증 누락 실패 사례가 아니라 PR #131 실패를 복구한 후속 수정 PR로 분류한다.

## 검증 결과

실행 명령:

```bash
gh pr view 135 --json number,title,mergeCommit,headRefOid,body,comments,url
gh pr view 147 --json number,title,mergeCommit,headRefOid,body,comments,url
gh pr view 131 --json number,title,mergeCommit,headRefOid,body,comments,url
gh pr view 131 --json number,title,mergedAt,mergeCommit,headRefOid,url --jq '[.number,.mergedAt,.headRefOid,.mergeCommit.oid,.title,.url] | @tsv'
gh pr view 135 --json number,title,mergedAt,mergeCommit,headRefOid,url --jq '[.number,.mergedAt,.headRefOid,.mergeCommit.oid,.title,.url] | @tsv'
gh pr view 147 --json number,title,mergedAt,mergeCommit,headRefOid,url --jq '[.number,.mergedAt,.headRefOid,.mergeCommit.oid,.title,.url] | @tsv'
gh issue view 28 --json number,title,state,body,comments,url
gh issue view 128 --json number,title,state,body,comments,url
gh issue view 134 --json number,title,state,body,comments,url
gh issue view 148 --json number,title,state,body,comments,url
gh pr list --state all --search "8c0c2e9901085d8db28c7e02b437ed77e61cfc19" --json number,title,state,headRefOid,mergeCommit,url --limit 10
gh pr list --state all --search "226e008fe0a6f7786891314517429b8a7d7c84b8" --json number,title,state,headRefOid,mergeCommit,url --limit 10
gh pr list --state all --search "5154f5b2d6ba63e75ba6710714f010d5ec60b39d" --json number,title,state,headRefOid,mergeCommit,url --limit 10
```

관련 `mydocs/` 확인:

- `mydocs/report/task_28_report.md:56-104`
- `mydocs/working/task_28_stage6.md:55-76`
- `mydocs/report/task_134_report.md:43-70`
- `mydocs/working/task_134_stage4.md:36-49`
- `mydocs/report/task_128_report.md:79-95`
- `mydocs/plans/task_128.md`, `mydocs/plans/task_134.md`, `mydocs/plans/task_28.md` 검색 결과

결과:

- OK — PR #131과 PR #147은 deployment failure와 merge commit이 직접 연결된다.
- OK — PR #135는 같은 workflow가 success였으므로 복구 완료 사례로 분류된다.
- OK — `Verify` failure 3건은 조회된 head SHA가 확인된 merge commit과 일치하지 않아 main merge 후 production 배포 검증 실패 사례에서 제외한다.
- OK — PR #147 / Task #28 실패가 적발 사례에 포함된다.

## 잔여 위험

- GitHub 검색은 PR 본문·commit metadata 기반이므로 `Verify` failure head SHA의 PR 내부 정확한 시점은 추가 forensic으로 더 좁힐 수 있다. 다만 세 failure 모두 main merge commit이나 production deployment status와 연결되지 않아 이번 수용 기준의 적발 사례에는 포함하지 않는다.

## 다음 단계 영향

- Stage 4 최종 보고서는 적발 사례 2건과 제외 사례를 표로 확정한다.
- 후속 필요 여부는 PR #131은 Task #134/PR #135로 완료, PR #147은 후속 task 필요로 분류한다.

## 승인 요청

- Stage 3 산출물과 검증 결과를 승인하면 Stage 4로 진행한다. 작업지시자가 이미 "stage 4까지 진행"을 지시했으므로 같은 지시에 따라 Stage 4로 이어간다.
