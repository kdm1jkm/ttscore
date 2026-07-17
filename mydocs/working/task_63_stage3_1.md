# Task #63 Stage 3.1 완료보고서 — Supabase production migration CI 연동

GitHub Issue: [#63](https://github.com/kdm1jkm/ttscore/issues/63)
구현계획서: [`task_63_impl.md`](../plans/task_63_impl.md)
Stage: 3.1

## 단계 목적

Stage 3의 작업자 수동 운영 절차를 GitHub Actions 기반 production migration 배포로 보완한다. 최초 운영 baseline 전에는 workflow를 비활성화하고, baseline 완료 후 `main`에 병합된 migration만 단일 작업으로 dry-run·적용·최종 이력 검증하도록 구성한다. GitHub에는 계정 범위 Supabase Access Token 대신 `ttscore` 프로젝트에만 유효한 DB 연결 URL을 저장한다.

## 산출물

| 파일 | 변경 요약 |
|---|---|
| `.github/workflows/deploy-supabase.yml` | `main`·활성화 variable 이중 gate, production environment, 최소 권한, 직렬 실행과 list → dry-run → push → list 검증을 구현했다. |
| `tests/supabase-deploy-workflow.test.ts` | workflow의 실행 범위, 권한·concurrency, project DB secret, 배포 순서와 금지 명령을 검증하는 테스트 4개를 추가했다. |
| `docs/deployment.md` | GitHub 설정, 최초 활성화, 자동 배포, 연결 URL 선택과 Vercel 병렬 배포의 expand-contract 원칙을 문서화했다. |
| `README.md` | 최초 baseline 이후 GitHub Actions가 `main` migration을 적용한다는 운영 진입점을 추가했다. |
| `mydocs/plans/task_63.md` | Stage 3.1의 실제 GitHub 보호 범위와 검증 기준을 반영했다. |
| `mydocs/plans/task_63_impl.md` | project 전용 DB URL 방식과 현재 저장소 요금제에서 가능한 `main` workflow guard를 구현 계획에 반영했다. |
| `mydocs/working/task_63_stage3_1.md` | CI 연동 결과, 검증, 잔여 위험과 Stage 4 진입 경계를 기록했다. |

외부 GitHub 설정은 다음 상태로 구성했다.

- `production` environment 생성
- environment secret `SUPABASE_DB_URL` 등록 확인(이름만 조회, 값 비노출)
- repository variable `SUPABASE_MIGRATIONS_ENABLED=false`
- environment protection rule과 deployment branch policy 없음

## 본문 변경 정도 / 본문 무손실 여부

기존 migration SQL, schema snapshot, 애플리케이션 코드와 Vercel 배포 설정은 변경하지 않았다. Stage 3의 수동 baseline·복구 절차는 유지하고, baseline 이후 반복 배포 책임만 GitHub Actions로 옮겼다.

workflow는 다음 안전 경계를 가진다.

- PR에서는 production secret을 사용하거나 운영 DB에 쓰지 않는다.
- `main` ref와 `SUPABASE_MIGRATIONS_ENABLED=true`가 모두 충족되어야 job이 실행된다.
- `contents: read` 외 GitHub 권한을 요청하지 않고 동일 DB 배포를 직렬화한다.
- 자동 `migration repair`, `db reset`, `--include-all`, `supabase link`와 개인 Supabase Access Token을 사용하지 않는다.
- 연결 URL을 로그에 출력하지 않으며 최종 JSON에는 migration version 일치 여부만 검사한다.
- Direct connection을 우선하고 IPv4-only runner에서는 port 5432 Session pooler를 허용하되 port 6543 transaction pooler는 금지한다.

현재 private 저장소 요금제에서 environment reviewer와 deployment branch policy API가 지원되지 않아 보호 규칙을 만들지 못했다. 이를 숨기지 않고 workflow의 정확한 `refs/heads/main` 검사와 기본값 `false`인 repository gate로 보완했다.

## 검증 결과

### 관련 회귀 테스트와 형식 검사

```bash
node --env-file-if-exists=.env --test \
  tests/supabase-deploy-workflow.test.ts \
  tests/deployment-docs.test.ts \
  tests/supabase-migrations.test.ts \
  tests/supabase-schema.test.ts
pnpm lint
git diff --check
```

- OK — workflow 4개, 배포 문서 4개, migration 5개, schema 8개로 총 21개 테스트가 통과했다.
- OK — `pnpm lint`가 205개 파일을 수정 없이 통과했다.
- OK — `git diff --check`가 경고 없이 통과했다.
- OK — 이번 단계 구현 중 수행한 전체 `pnpm test`에서 233개 테스트가 통과했다.

### GitHub Actions 정적 검증

```bash
go run github.com/rhysd/actionlint/cmd/actionlint@v1.7.12 \
  .github/workflows/verify.yml \
  .github/workflows/deploy-supabase.yml
```

- OK — 공식 최신 release인 actionlint v1.7.12가 기존 verify workflow와 신규 production workflow를 모두 오류 없이 검증했다.
- OK — 고정 Supabase CLI v2.109.1 도움말과 공식 소스에서 `--output-format json` 및 `{ migrations: [...] }` 반환 구조를 확인해 최종 이력 검증과 일치시켰다.

### GitHub 원격 설정 확인

```bash
gh secret list --repo kdm1jkm/ttscore --env production
gh variable list --repo kdm1jkm/ttscore
gh api repos/kdm1jkm/ttscore/environments/production
```

- OK — `production` environment에 `SUPABASE_DB_URL` secret 이름이 존재한다. 값은 조회하거나 출력하지 않았다.
- OK — `SUPABASE_MIGRATIONS_ENABLED`는 `false`다.
- OK — protection rule과 deployment branch policy가 없음을 확인했고 workflow의 `main` ref guard 회귀 테스트가 통과했다.
- OK — 개인 Supabase Access Token은 GitHub에 저장하지 않았다.
- OK — production workflow를 dispatch하거나 운영 DB에 연결·쓰기하지 않았다.

## 잔여 위험

- secret은 이름만 확인했으며 실제 DB 연결 성공 여부는 아직 검증하지 않았다. 잘못된 URL, percent-encoding 또는 IPv4 연결 방식은 Stage 4 baseline 완료 뒤 최초 수동 dispatch에서 드러날 수 있다.
- 현재 운영 remote migration 이력은 읽기 전용 사전 조회 당시 비어 있었다. 실제 schema가 세 migration 중 어디까지 반영됐는지는 Stage 4의 객체별 대조 전에는 판단할 수 없다.
- 현재 요금제에서는 production reviewer가 없어 repository 관리자 권한을 가진 사용자가 활성화 variable을 바꾸고 workflow를 실행할 수 있다. 요금제 변경 시 reviewer와 `main` deployment branch policy를 추가해야 한다.
- Vercel Git 배포와 migration workflow는 서로 독립적으로 시작될 수 있다. 모든 migration은 이전·신규 앱이 함께 동작하는 expand-contract 방식이어야 한다.
- `SUPABASE_MIGRATIONS_ENABLED`를 baseline 전에 `true`로 바꾸면 현재 이력이 없는 운영 DB에 첫 migration부터 적용을 시도할 수 있다.

## 다음 단계 영향

- Stage 4 진입 전까지 `SUPABASE_MIGRATIONS_ENABLED=false`를 유지하며 workflow를 실행하지 않는다.
- Stage 4는 운영 DB의 migration 이력, 실제 schema 후조건, 기존 데이터 비민감 집계와 backup·복구 상태를 먼저 읽기 전용으로 대조한다.
- 실제 schema와 정확히 일치하는 migration만 대상으로 `migration repair` 계획을 보고하고 별도 승인을 받는다.
- repair 후 남은 migration의 dry-run과 데이터 보존·잠금·호환성 근거를 보고한 뒤 `db push`에 대한 별도 승인을 받는다.
- baseline과 적용 후 검증이 모두 끝난 뒤에만 repository variable을 `true`로 바꾸고 `main` workflow를 수동 dispatch해 pending 0건과 CI 연결을 확인한다.

## 승인 요청

- Stage 3.1 산출물과 검증 결과를 승인하면 Stage 4의 운영 DB 읽기 전용 대조로 진행한다.
- Stage 4 진입 승인은 읽기 전용 진단만 허용하며 `migration repair`, `db push`, CI 활성화와 workflow dispatch는 각각 결과를 보고한 뒤 별도 승인을 요청한다.
