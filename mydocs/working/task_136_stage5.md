# Task #136 Stage 5 단계 보고서 — 운영 Anonymous Sign-ins 정합화와 재검증

GitHub Issue: [#136](https://github.com/kdm1jkm/ttscore/issues/136)
구현계획서: [`task_136_impl.md`](../plans/task_136_impl.md)
Stage: 5

## 단계 목적

Stage 4 최종 보고서의 미확인 항목을 PATH `supabase` CLI 기준으로 재검증하고, 운영 Anonymous Sign-ins 비활성 상태를 정합화한 뒤 운영 두 브라우저 Realtime smoke를 다시 수행한다. 설정 변경은 private channel 유지, public channel 미사용, secret 비노출 경계를 지킨다.

## 산출물

| 파일 | 변경 요약 |
|---|---|
| `supabase/config.toml` | hosted project config push용 Anonymous Sign-ins 활성 설정과 기존 remote Auth 값 보존 설정 추가 |
| `docs/deployment.md` | Anonymous Sign-ins 운영 적용 시 `supabase/config.toml` diff 확인과 `supabase config push` 절차 명시 |
| `mydocs/plans/task_136_impl.md` | Stage 5 추가와 Stage 4/최종 보고 경계 보정 |
| `mydocs/working/task_136_stage5.md` | 운영 설정 정합화와 smoke 재검증 결과 기록 |
| `mydocs/report/task_136_report.md` | Stage 5 결과 기준 최종 보고서 갱신 예정 |

## 본문 변경 정도 / 본문 무손실 여부

`supabase/config.toml`은 기존 migration metadata 설정을 유지하고 hosted project config push에 필요한 최소 Auth·Storage 항목만 추가했다. `docs/deployment.md`는 신규 Supabase 프로젝트 절차의 Anonymous Sign-ins 항목 한 문장만 확장했다. 구현계획서는 Stage 5 추가와 Stage 4 역할 보정만 수행했다.

## 검증 결과

실행 명령:

```powershell
where.exe supabase
supabase --version
supabase projects list --output json
supabase link --project-ref <운영 project ref>
supabase db query --linked --output json "select policyname, roles, cmd, qual, with_check from pg_policies where schemaname = 'realtime' and tablename = 'messages' order by policyname;"
supabase db query --linked --output json "select count(*) filter (where is_anonymous) as anonymous_users, max(created_at) filter (where is_anonymous) as latest_anonymous_user_at from auth.users;"
PATH supabase CLI로 API key를 조회한 뒤 Auth anonymous signup HTTP 호출
supabase config push --project-ref <운영 project ref>
Browser 기반 운영 두 세션 smoke
corepack pnpm lint
corepack pnpm test
corepack pnpm build
git diff --check
git status --short
```

결과:

- OK: PATH `supabase`는 `C:/Users/kdm1j/scoop/shims/supabase.exe`, version `2.109.1`이었다. 오타 명령 `supaabase`는 존재하지 않았다.
- OK: 운영 프로젝트 조회와 link가 성공했고, 검증 종료 후 link metadata는 `supabase unlink --yes`로 제거한다.
- OK: 운영 migration 5개가 local/remote 모두 일치했다.
- OK: 운영 `realtime.messages` policy는 `authenticated` 대상 `SELECT` 1개이며 `realtime.topic() like 'room:%'`와 `extension = 'broadcast'` 조건을 확인했다. insert/update/delete policy는 확인되지 않았다.
- OK: 정합화 전 anonymous signup은 `422 anonymous_provider_disabled`였고, `auth.users`의 anonymous user 집계는 0건이었다.
- OK: `supabase/config.toml`에 `auth.enable_anonymous_sign_ins = true`를 추가한 뒤 `supabase config push`로 운영 Anonymous Sign-ins를 활성화했다.
- 주의: 첫 `config push`는 CLI 기본 local config가 remote Auth 일부 값과 Storage vector 설정까지 diff로 잡아 Storage update `402`에서 실패했다. 이후 기존 remote Auth 값과 `storage.vector.enabled = false`를 명시해 재실행했고 Auth drift를 원복하면서 Anonymous Sign-ins만 활성 상태로 유지했다. 최종 push 결과는 API/DB/Storage up-to-date, Auth updated였다.
- OK: 정합화 후 anonymous signup HTTP 호출은 `200 OK`였고 session과 `user.is_anonymous = true`를 확인했다.
- OK: 운영 상세 점수 smoke는 이미 열린 읽기 전용 match 화면에서 새로고침 없이 `1세트 현재 2:0`에서 `3:0`으로 갱신됐다.
- OK: 운영 `세트 점수만` smoke는 이미 열린 읽기 전용 match 화면에서 새로고침 없이 `Sigma 0세트 : Tau 0세트`에서 `Sigma 1세트 : Tau 0세트`로 갱신됐다.
- OK: 읽기 전용 링크에서는 변경 UI 대신 결과 보기/읽기 전용 상태만 표시됐다.
- OK: 최종 자동 검증은 `corepack pnpm lint` 230 files OK, `corepack pnpm test` 343 pass / 0 fail, `corepack pnpm build` 성공, `git diff --check` 통과를 확인했다.
- 제한: 배포 플랫폼의 `SUPABASE_SECRET_KEY` 적용 여부는 Supabase CLI 범위 밖이다. 다만 운영 smoke에서 server Broadcast가 수신 화면까지 도달했으므로 현재 운영 런타임의 발행 경로는 사용자 흐름 기준으로 동작한다.
- 제한: 검증 중 `supabase projects api-keys --output json`가 legacy API key를 원문 출력했다. 보고서에는 값을 남기지 않는다. 이 세션 로그가 신뢰 경계 밖으로 공유되면 Supabase API key rotation이 필요하다.

## 잔여 위험

- 상세 점수 읽기 전용 match 화면의 큰 점수 본문은 Stage 5 smoke 중 `0:0`처럼 보였고, 상단 세트 strip은 Realtime으로 `3:0`까지 갱신됐다. 이는 Issue #136의 Realtime 수신 여부와 분리되는 표시 결함이며 #137 범위로 유지한다.
- 배포 플랫폼 secret 목록 자체는 Supabase CLI로 확인할 수 없다.
- Stage 5 검증용 합성 방은 앱에 운영 데이터 삭제 UI가 없어 운영 DB에 남는다.

## 다음 단계 영향

- 최종 보고서를 Stage 5 기준으로 갱신했고, PR 게시 전 승인 요청 단계로 이동한다.
- PR 게시 전에는 Supabase API key 노출 위험을 작업지시자에게 다시 알리고, 필요 시 rotation을 별도 운영 조치로 처리한다.

## 승인 기록

- 작업지시자의 `stage 진행` 지시에 따라 Stage 5를 추가 수행했다.
