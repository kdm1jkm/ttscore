# Task #204 Stage 1 완료 보고서

GitHub Issue: [#204](https://github.com/kdm1jkm/ttscore/issues/204)
구현계획서: [`task_204_impl.md`](../plans/task_204_impl.md)
Stage: 1

## 단계 목적

기존 Supabase migration 배포와 분리된 read-only keep-alive GitHub Actions workflow를 테스트 우선으로 추가한다. 예약·수동 트리거, 최소 권한, production secret, URL 검증, 고정 liveness query 계약을 구현하고 기존 배포 workflow 회귀가 없음을 확인한다.

## 산출물

| 파일 | 변경 요약 |
|---|---|
| `.github/workflows/keep-supabase-active.yml` | 주 2회 cron과 수동 실행으로 운영 DB에 `SELECT 1`을 수행하는 별도 workflow |
| `tests/integration/supabase/supabase-keep-alive-workflow.test.ts` | 트리거·환경·권한·secret·read-only 쿼리 계약 테스트 |
| `mydocs/working/task_204_stage1.md` | Stage 1 구현·검증 증거 |

## 본문 변경 정도 / 본문 무손실 여부

기존 애플리케이션 코드, API, schema, migration, `.github/workflows/deploy-supabase.yml`은 수정하지 않았다. 신규 workflow와 테스트만 추가했으므로 기존 동작은 보존된다.

## 검증 결과

실행 명령:

```bash
node --env-file-if-exists=.env --test tests/integration/supabase/supabase-deploy-workflow.test.ts
node --env-file-if-exists=.env --test tests/integration/supabase/supabase-keep-alive-workflow.test.ts
node --env-file-if-exists=.env --test tests/integration/supabase/supabase-deploy-workflow.test.ts tests/integration/supabase/supabase-keep-alive-workflow.test.ts
pnpm lint
git diff --check
git diff --exit-code -- .github/workflows/deploy-supabase.yml
```

결과:

- PIN GREEN: 기존 deploy workflow 테스트 4개 통과, 실패 0.
- RED: 새 테스트가 `.github/workflows/keep-supabase-active.yml` 부재 `ENOENT`로 exit 1.
- GREEN: 새 keep-alive 계약 테스트 14개 통과, 실패 0.
- 결합 회귀: deploy 4개와 keep-alive 14개가 모두 통과.
- `pnpm lint`: 324개 파일 검사, 오류 0.
- `git diff --check`: 출력 없이 통과.
- 기존 deploy workflow 비변경 검증: 출력 없이 exit 0.
- TypeScript LSP는 의존성 설치 후 첫 진단에서 오류 0을 반환했으나, 후속 fresh diagnostics 요청은 언어 서버 응답 지연으로 timeout되었다. Biome lint와 Node test는 통과했다.
- YAML LSP는 저장소에 설치되어 있지 않다. Stage 3 이후 GitHub의 workflow parser와 post-merge 실제 실행을 최종 표면 검증으로 사용한다.

## 잔여 위험

- GitHub-hosted runner의 `psql` 가용성과 운영 secret 연결은 local contract test만으로 증명할 수 없다. main merge 후 실제 `workflow_dispatch` 성공으로 검증한다.
- GitHub schedule은 정확한 실행 시각을 보장하지 않지만 월·목 주 2회로 최대 간격을 7일보다 짧게 설정했다.

## 다음 단계 영향

- Stage 2에서 `pnpm verify`로 전체 lint, coverage, build 회귀를 검증한다.
- secret 노출, 권한, read-only 쿼리, 기존 migration workflow 비변경을 보안 관점에서 재검토한다.

## 승인 요청

- 현재 스레드의 “PR merge까지 수행” 명시 지시에 따라 Stage 1 산출물과 검증 결과를 승인된 것으로 적용하고 Stage 2로 진행한다.
