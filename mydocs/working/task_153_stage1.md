# 단계 보고서 — Task #153 Stage 1

GitHub Issue: [#153](https://github.com/kdm1jkm/ttscore/issues/153)
구현계획서: [`task_153_impl.md`](../plans/task_153_impl.md)
Stage: 1

## 단계 목적

Stage 1은 Task #140 운영 Realtime MISS의 이전 근거를 재확인하고, 현재 저장소와 접근 가능한 운영 설정 표면에서 Supabase Auth, Realtime policy, 배포 env/secret 적용 상태를 비밀값 없이 확인하는 단계다.

이 단계는 조회와 기록만 수행했다. 운영 SQL, Supabase Dashboard 설정, 배포 플랫폼 설정, 애플리케이션 소스는 변경하지 않았다.

## 산출물

| 파일 | 변경 요약 |
|---|---|
| `mydocs/working/task_153_stage1.md` | 이전 MISS 근거, 저장소 설정 계약, 접근 가능한 운영 배포/secret 상태, 확인 불가 경계를 sanitized 형태로 기록 |

## 본문 변경 정도 / 본문 무손실 여부

문서 산출물만 신규 작성했다. 기존 수행계획서와 구현계획서는 변경하지 않았다. 제품 코드, Supabase migration, 공식 운영 문서, 운영 설정은 변경하지 않았다.

## 검증 결과

실행·확인 명령:

```powershell
gh issue view 153 --repo kdm1jkm/ttscore --json number,state,title
읽기 확인: mydocs/report/task_140_report.md, mydocs/working/task_140_stage2.md, mydocs/report/task_148_report.md
read .env.example
read .github/workflows/deploy-supabase.yml
read supabase/config.toml:1-60
read supabase/migrations/20260720090000_add_event_competition_storage.sql:70-100
grep "room:%|realtime|enable_anonymous|anonymous|NEXT_PUBLIC_SUPABASE|SUPABASE_SECRET_KEY"
gh secret list --repo kdm1jkm/ttscore --app actions
gh secret list --repo kdm1jkm/ttscore --env production
gh variable list --repo kdm1jkm/ttscore
gh api repos/kdm1jkm/ttscore/environments/production
gh api repos/kdm1jkm/ttscore/deployments?per_page=5
gh api repos/kdm1jkm/ttscore/deployments/5574277698/statuses
read https://ttscore.kro.kr
vercel --version
환경변수 존재 여부 확인: VERCEL_TOKEN, SUPABASE_ACCESS_TOKEN, SUPABASE_DB_URL, NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, SUPABASE_SECRET_KEY
git diff --check
```

결과:

| 항목 | 결과 | 근거 |
|---|---|---|
| Issue 상태 | OK | `gh issue view 153` 결과 `OPEN`, 제목 `Task: 운영 Realtime smoke MISS 재현 및 설정 정합화` 확인 |
| 이전 MISS 기준 | OK | `task_140_report.md`는 상세 점수와 `세트 점수만` 모두 `save succeeded but realtime failed`로 기록했다. `task_140_stage2.md`는 두 scenario 모두 저장 후 새로고침 영속 상태는 바뀌고 열린 조회 화면이 10초 내 갱신되지 않았다고 기록했다. |
| 후속 근거 | OK | `task_148_report.md`는 Task #140 운영 Realtime smoke를 실제 오류 #4로 분류하고 Issue #153을 후속 범위로 등록했다. |
| 저장소 Auth 설정 계약 | OK | `supabase/config.toml`의 `[auth] enable_anonymous_sign_ins = true` 확인. |
| 저장소 Realtime receive-only 정책 계약 | OK | 최신 canonical migration `20260720090000_add_event_competition_storage.sql`이 `authenticated`에 `room:%`, `event:%`, `competition:%` Broadcast `select` policy를 두고 `extension = 'broadcast'`를 요구한다. 해당 Stage에서는 client insert 허용 변경을 발견하지 않았다. |
| 공개 env 이름 기준 | OK | `.env.example`에 `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SECRET_KEY`가 존재한다. |
| production migration secret | OK | GitHub `production` environment secret 목록에 `SUPABASE_DB_URL` 이름이 존재한다. 값은 조회하지 않았다. |
| production migration gate | OK | repository variable `SUPABASE_MIGRATIONS_ENABLED=true` 확인. `.github/workflows/deploy-supabase.yml`은 production environment에서 `SUPABASE_DB_URL` presence와 PostgreSQL URL 형식을 검증한다. |
| 최근 GitHub production deployment | OK | deployment `5574277698`은 production, SHA `b6ac1f545f27380f36fd159b3baeb4bd613de8fb`, status `success`로 확인했다. |
| 운영 앱 공개 접근 | OK | `https://ttscore.kro.kr` HTML reader 결과가 TTScore 첫 화면 문구를 반환했다. |
| Supabase Dashboard Auth 실제 상태 | BLOCKED | 이 세션에는 Supabase Dashboard 또는 Management API 인증이 없다. `SUPABASE_ACCESS_TOKEN` 환경변수도 없다. 실제 운영 Anonymous Sign-ins 활성 여부는 직접 확인하지 못했다. |
| Supabase Dashboard Realtime 실제 상태 | BLOCKED | Dashboard 접근 또는 원격 설정 조회 권한이 없어 private channel/public channel 실제 상태를 직접 확인하지 못했다. |
| 운영 `room:%` policy 실제 적용 상태 | BLOCKED | 운영 DB 연결 secret 원문을 사용하지 않고 실제 `realtime.messages` policy를 조회할 수 있는 권한/도구가 없다. |
| Vercel production env/secret 실제 상태 | BLOCKED | `vercel` CLI가 설치되어 있지 않고 `VERCEL_TOKEN`도 없다. `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SECRET_KEY`의 Vercel production 대상 환경과 최근 재배포 반영 여부는 직접 확인하지 못했다. |
| 비밀값 비노출 | OK | Stage 1 산출물에는 secret 값, JWT, access code, room UUID, project ref, 전체 URL query, response body 원문을 기록하지 않았다. |
| whitespace 검증 | OK | `git diff --check` 통과. |

## 잔여 위험

- Supabase Dashboard 실제 설정과 Vercel production env/secret 실제 적용 상태는 이 세션에서 직접 확인하지 못했다.
- Stage 1에서 확인한 저장소 계약은 운영에 적용되어야 할 기준이다. 운영 실제 상태와의 일치 여부는 Stage 2 smoke와 Stage 3 경계 분리에서 계속 확인해야 한다.
- GitHub `SUPABASE_DB_URL` secret 존재는 migration workflow용 DB 연결 secret 존재만 뜻한다. 앱 runtime의 `SUPABASE_SECRET_KEY` 적용 여부를 증명하지 않는다.

## 다음 단계 영향

- Stage 2는 Task #140과 같은 운영 두 브라우저 smoke를 재실행해 현재 사용자 경로 결과를 OK/MISS로 확정한다.
- Stage 2에서 MISS가 재현되면 Stage 3에서 Supabase Dashboard/Vercel 접근 불가 경계를 별도로 남기고, 브라우저/앱 표면에서 확인 가능한 client subscription 또는 server broadcast 경계를 우선 분리한다.
- 운영 설정 실제값은 추정하지 않는다. 확인 불가 항목은 최종 보고서에도 BLOCKED 또는 INCONCLUSIVE로 남긴다.

## 승인 요청

- 작업지시자가 이미 `최종보고서 작성까지 승인`했으므로 Stage 1 산출물과 검증 결과를 기준으로 Stage 2 운영 두 브라우저 Realtime smoke 재실행으로 진행한다.
