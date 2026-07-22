# 단계 보고서

GitHub Issue: [#134](https://github.com/kdm1jkm/ttscore/issues/134)
구현계획서: [`task_134_impl.md`](../plans/task_134_impl.md)
Stage: 2

## 단계 목적

canonical 5개 migration history를 공식 Supabase 배포 문서와 문서 계약 테스트에 반영하고, 기존 production workflow의 안전한 목록 조회·dry-run·apply·최종 확인 경계를 유지한다.

## 산출물

| 파일 | 변경 요약 |
|---|---|
| `docs/deployment.md` | 신규 프로젝트, baseline, dry-run, post-deploy 예시를 5개 canonical migration에 맞게 갱신 |
| `tests/deployment/deployment-docs.test.ts` | 최신 두 migration version을 검증하고 제거된 중복 version의 문서 재등장을 방지 |
| `.github/workflows/deploy-supabase.yml` | 변경 없음; 기존 안전한 실행 순서와 금지 우회가 이미 충족됨 |
| `tests/integration/supabase/supabase-deploy-workflow.test.ts` | 변경 없음; 기존 workflow 계약 테스트가 요구사항을 충족함 |

## 본문 변경 정도 / 본문 무손실 여부

`docs/deployment.md`의 기존 운영 원칙과 직접 repair·reset 금지 경계는 보존했다. 오래된 3개 migration 예시만 canonical 5개 목록과 최신 baseline 단계로 확장했으며, 운영 자격 증명·직접 SQL 실행 정책은 변경하지 않았다.

## 검증 결과

실행 명령:

```powershell
node --env-file-if-exists=.env --test tests/integration/supabase/supabase-deploy-workflow.test.ts tests/deployment/deployment-docs.test.ts
rg -n -i "migration list|dry-run|db push|migration repair|db reset|include-all|20260719120000|20260719153000" docs/deployment.md .github/workflows/deploy-supabase.yml tests/integration/supabase tests/deployment
git diff --check
```

결과:

- OK — 배포 문서·workflow 계약 테스트 8개 통과, 실패 0개.
- OK — workflow에서 `migration list` → `db push --dry-run` → `db push` → 최종 JSON list 확인 순서를 유지한다.
- OK — workflow 계약 테스트에서 `migration repair`, `db reset`, `--include-all`과 secret 출력 우회가 금지되어 있다.
- OK — 문서에는 5개 canonical version이 기록되고 `20260719120000`은 포함되지 않는다. 테스트의 해당 version 부재 assertion은 재발 방지 검증이다.
- OK — `git diff --check` 경고 없음.

## 잔여 위험

- 문서와 정적 workflow 계약은 통과했지만 실제 production DB의 migration list·dry-run·apply·final list는 아직 실행하지 않았다.

## 다음 단계 영향

- Stage 3에서 동일 canonical history를 로컬 Supabase 빈 DB에 적용하고 schema·RPC·Realtime 계약을 검증한다.

## 승인 요청

- Stage 2 산출물과 검증 결과를 승인하면 Stage 3으로 진행한다.
