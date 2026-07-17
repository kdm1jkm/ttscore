# Task #73 Stage 5 단계 보고서

GitHub Issue: [#73](https://github.com/kdm1jkm/ttscore/issues/73)
구현계획서: [`task_73_impl.md`](../plans/task_73_impl.md)
Stage: 5

## 단계 목적

Task #73의 최종 저장 계약을 공식 아키텍처 문서에 반영하고, 로컬 Supabase에서 metadata column, legacy backfill, v3 single-write, CAS 및 Broadcast transaction rollback을 실제로 검증한다.

## 산출물

| 파일 | 변경 요약 |
|---|---|
| `docs/architecture.md` | 승인된 metadata 5개, v3 JSONB, 설정·결과 union, transaction, backfill과 rollback 원칙을 일반적인 아키텍처 수준으로 문서화했다. |
| `scripts/verify-local-supabase.mjs` | 실제 legacy row backfill, v3 생성·전환, unknown 보존, CAS 충돌, Broadcast 실패 rollback 검증으로 갱신했다. |
| `tests/realtime-publish.test.ts` | adapter의 metadata RPC 인자와 로컬 검증 스크립트의 v3·rollback 범위를 정적 계약으로 고정했다. |
| `mydocs/working/task_73_stage5.md` | Stage 5 구현·검증·잔여 위험을 기록했다. |

## 본문 변경 정도 / 본문 무손실 여부

`docs/architecture.md`의 기존 계층·Next.js·Realtime 구조 설명은 보존했다. 구식 v2 JSONB 문서 계약을 v3 원칙으로 교체하되 특정 함수 본문이나 검증 구현에 종속된 설명은 제외하고 저장 책임과 불변 조건 중심으로 정리했다.

공식 문서에는 다음 경계를 명시했다.

- 실제 column은 `schema_version`, `name`, `phase`, `score_mode`, `handicap_enabled`만 사용한다.
- `matchFormat`, `pointRule`은 JSONB settings에 남고 handicap 세부값은 enabled variant에만 존재한다.
- detailed 결과와 winner-only `{ winner }` 결과는 혼합하지 않는다.
- v1/v2 metadata backfill은 임의 기본값 없이 실패 우선으로 실행하고 JSONB 본문은 최초 mutation 전까지 쓰지 않는다.
- create/replace RPC는 metadata, JSONB, revision, access code/Broadcast를 각 transaction 안에서 원자적으로 처리한다.
- v3 rollback 대상은 metadata column과 v3 read를 계속 지원해야 한다.

## 검증 결과

실행 명령:

```powershell
node --env-file-if-exists=.env --test tests/architecture-boundaries.test.ts tests/supabase-schema.test.ts tests/realtime-publish.test.ts
pnpm env:local
pnpm supabase:up -- -p ttscore-supabase-73
pnpm supabase:verify -- -p ttscore-supabase-73
pnpm supabase:down -- -p ttscore-supabase-73
pnpm verify
rg -n 'schema_version|score_mode|handicap_enabled|data jsonb|v1|v2|v3|unknown|transaction' docs/architecture.md supabase/schema.sql src tests scripts
git diff --check
```

결과:

- OK: Stage 5 정적 계약 테스트 15개 통과, 실패 0개.
- OK: 실제 DB에서 metadata 5개 backfill 후 not-null/check constraint 재적용 성공.
- OK: legacy v1 조회는 revision 1과 JSONB를 변경하지 않았다.
- OK: 실제 CAS 충돌 1회를 주입했으며 두 번째 replace에서 최신 name과 unknown root/settings field를 보존한 v3 row를 저장했다.
- OK: 신규 방 생성이 `schema_version=3` metadata와 v3 JSONB를 create RPC 한 번으로 저장했다.
- OK: CAS miss는 row와 Broadcast를 모두 만들지 않았다.
- OK: 검증 trigger로 `realtime.messages` insert를 강제 실패시켰고 metadata, JSONB, revision update가 모두 rollback됐다.
- OK: anonymous client는 private Broadcast를 수신했지만 publish할 수 없었다.
- OK: JSONB 실측은 v1 733 B에서 v3 734 B로 `+0.1%`였다.
- OK: 최신 `origin/main` rebase 후 `pnpm verify` — lint 통과, 전체 테스트 231개 통과, Next.js 16.2.10 production build 성공.
- OK: 계약 키 검색과 `git diff --check` 성공.
- OK: `pnpm supabase:down` 후 실행 중인 compose service 0개 확인.
- OK: 이번 검증에서 생성한 `.env.local` 제거. Docker volume은 운영 규칙에 따라 보존했다.

## 잔여 위험

- 운영 배포 시 실제 기존 데이터 중 malformed legacy row가 있으면 의도대로 migration이 중단된다. 배포 전 운영 데이터 점검과 backup이 필요하다.
- v3 배포 후 rollback은 metadata column과 v3 read를 지원하는 버전으로만 가능하다.

## 다음 단계 영향

- 구현 Stage 1~5가 모두 완료됐다. Stage 5 승인 후 `task-final-report` 절차로 최종 보고서, 오늘할일 완료, 최종 검증과 PR 게시를 진행한다.
- PR 설명에는 운영 migration의 실패 우선 정책과 rollback 조건을 명시해야 한다.

## 승인 요청

- Stage 5 산출물과 검증 결과를 승인하면 최종 보고 및 PR 단계로 진행한다.
