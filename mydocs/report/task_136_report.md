# Task #136 최종 보고서

GitHub Issue: [#136](https://github.com/kdm1jkm/ttscore/issues/136)

## 작업 요약

- 대상 이슈: #136
- 단계 수: 5
- 작업 목적: 운영에서 DB 저장은 성공하지만 열린 화면에 Realtime 결과가 반영되지 않는 문제를 수신 인증, private channel 구독, 서버 direct Broadcast 발행, DB 저장 보존 경계로 분리하고, 운영 Anonymous Sign-ins를 정합화해 무계정 사용자의 private Realtime 수신을 복구한다.

## 변경 파일 목록과 영향 범위

| 경로 | 변경 요약 | 영향 범위 |
|---|---|---|
| `src/app/r/[roomCode]/_live/room-realtime-port.ts` | 선택적 Realtime diagnostic callback과 code 타입 추가 | 클라이언트 Realtime 포트 |
| `src/app/r/[roomCode]/_live/supabase-room-realtime.ts` | anonymous auth, session auth, `setAuth`, subscribe 실패를 비민감 code로 보고 | 브라우저 private channel 구독 |
| `src/server/data/realtime-publisher.ts` | direct Broadcast HTTP 실패를 status만 포함한 전용 오류로 분류 | 서버 전용 Supabase Broadcast 발행 |
| `tests/domain/room/room-realtime-lifecycle.test.ts` | 구독 실패 diagnostic RED→GREEN 테스트 추가 | 클라이언트 Realtime lifecycle 회귀 |
| `tests/integration/supabase/realtime-publish.test.ts` | publisher 실패 진단의 비밀값 비노출 정적 계약 추가 | Supabase Broadcast 보안 경계 |
| `supabase/config.toml` | hosted project config push용 Anonymous Sign-ins 활성 설정과 기존 remote Auth 값 보존 설정 추가 | 운영 Supabase Auth 설정 관리 |
| `docs/deployment.md` | 운영 Anonymous Sign-ins, private receive-only Broadcast, server-only secret, 두 브라우저 smoke 절차와 config push 주의 보강 | 공식 배포 문서 |
| `mydocs/plans/task_136_impl.md`, `mydocs/working/task_136_stage1.md`~`task_136_stage5.md` | 구현계획과 단계별 조사·검증 기록 | Hyper-Waterfall 산출물 |
| `mydocs/report/task_136_report.md` | Stage 5 운영 정합화 결과 반영 | 최종 보고 산출물 |

## 문서 위치 검증

운영자가 반복 참조하는 Supabase Auth·Realtime·배포 secret·배포 후 smoke 절차는 수행계획서 판단대로 `docs/deployment.md`에 반영했다. Realtime 아키텍처 자체는 public channel, schema, recovery 정책을 바꾸지 않았으므로 `docs/architecture.md`는 수정하지 않았다. 구현계획서, 단계 보고서, 최종 보고서는 `mydocs/` 아래의 정해진 위치에 두었다.

## 변경 전·후 비교

| 항목 | 변경 전 | 변경 후 |
|---|---|---|
| 클라이언트 auth 실패 | `.catch(() => {})` 또는 null 반환으로 침묵 | `auth-session`, `auth-anonymous`, `realtime-auth` code로 선택 보고 |
| private channel subscribe 실패 | status를 무시 | `CHANNEL_ERROR`, `TIMED_OUT`, `CLOSED`를 `subscribe` code와 status로 선택 보고 |
| 서버 Broadcast HTTP 실패 | 일반 오류 메시지 | `SupabaseRealtimeBroadcastError`와 HTTP status만 노출 |
| DB 저장과 delivery 분리 | 이미 `sent`/`failed`/`skipped` 반환 | 기존 정책 유지, 회귀 테스트 통과 |
| 운영 Anonymous Sign-ins | 비활성, anonymous signup `422 anonymous_provider_disabled` | 활성, anonymous signup `200 OK`와 `user.is_anonymous = true` 확인 |
| 운영 Realtime smoke | 현재 운영 배포본 상세 점수 no-refresh 반영 실패 | 상세 점수와 `세트 점수만` 읽기 전용 열린 화면 no-refresh 반영 성공 |
| 배포 후 Realtime 검증 문서 | 일반 private Broadcast 수신 확인 | Anonymous Sign-ins, receive-only policy, 상세 점수·세트 점수만 두 브라우저 smoke로 구체화 |

## 검증 결과

| 수용 기준 | 결과 |
|---|---|
| 별도 계정 없이 private channel을 구독할 수 있는 전제 확인 | OK — PATH `supabase`로 운영 Anonymous Sign-ins 비활성을 확인한 뒤 `supabase config push`로 활성화했다. 이후 anonymous signup HTTP 호출이 `200 OK`와 `user.is_anonymous = true`를 반환했다. |
| 상세 점수와 세트 점수만 결과가 열린 화면에 새로고침 없이 반영 | OK — Stage 3 로컬 Edge smoke와 Stage 5 운영 Browser smoke에서 상세 점수, `세트 점수만` 모두 no-refresh 반영을 확인했다. |
| provisional·authoritative·rejected event 발행·수신 계약 유지 | OK — Stage 2 lifecycle·mutation 테스트와 Stage 3 `supabase:verify`가 계약을 통과했고, Stage 5 운영 smoke에서 authoritative Broadcast가 열린 읽기 전용 화면까지 도달했다. |
| 저장 성공과 Realtime delivery 실패 분리 | OK — `room-realtime-mutations` 회귀 테스트 통과. |
| 비밀값 비노출 진단 | OK — client diagnostic은 code/status만, server error는 HTTP status만 노출. 정적 테스트로 response body·endpoint 문자열 미사용 확인. Stage 5 보고서에도 secret·JWT·project ref·room UUID 원문을 남기지 않았다. |
| private channel 유지, public channel 미사용 | OK — 운영 `realtime.messages` policy는 `authenticated` 대상 `SELECT` 1개이며 `room:%` Broadcast 조건만 허용했다. client insert policy는 확인되지 않았다. |
| 새로고침 후 영속 결과와 Realtime 반영 결과 일치 | OK — Stage 5 운영 상세 점수와 `세트 점수만` smoke에서 열린 읽기 전용 화면이 저장 결과로 수렴했고, 새로 연 읽기 전용 화면도 같은 결과를 표시했다. |

### 단계별 검증 결과

- Stage 1: [단계 보고서](../working/task_136_stage1.md) — Issue #136과 현재 코드 기준으로 저장 성공과 Realtime 비수신 경계를 분리했다.
- Stage 2: [단계 보고서](../working/task_136_stage2.md) — RED→GREEN으로 client subscribe diagnostic과 publisher 비밀값 비노출 오류를 구현했다.
- Stage 3: [단계 보고서](../working/task_136_stage3.md) — local Supabase 계약, dev HTTP 200, production build/start `/health` 200, Edge 브라우저 두 세션 상세 점수·세트 점수만 no-refresh 수렴, cleanup을 확인했다.
- Stage 4: [단계 보고서](../working/task_136_stage4.md) — 운영 배포 문서의 Realtime 사전 조건과 smoke 절차를 정합화하고, 현재 운영 배포본 상세 점수 smoke 실패를 baseline으로 기록했다.
- Stage 5: [단계 보고서](../working/task_136_stage5.md) — PATH `supabase` CLI로 운영 Anonymous Sign-ins 비활성을 확인·정합화하고, 운영 상세 점수·`세트 점수만` 두 세션 no-refresh 수렴을 확인했다.

### 최종 자동 검증

Stage 5 최종 보고서 갱신 뒤 PR 생성 전 검증으로 다음 명령을 실행한다.

```powershell
pnpm lint
pnpm test
pnpm build
git diff --check
git status --short
```

결과:

- OK: `corepack pnpm lint` — Biome이 230개 파일을 오류 없이 확인했다.
- OK: `corepack pnpm test` — 343 pass / 0 fail.
- OK: `corepack pnpm build` — Next.js 16.2.10 production build 성공.
- OK: `git diff --check` — whitespace 오류 없음.
- 참고: `git status --short`는 최종 커밋 전 변경 파일 4개, 신규 Stage 5 보고서, 에이전트 실행 산출물 `.omo/`를 표시한다. `.omo/`는 stage하지 않는다.

## 잔여 위험과 후속 작업

### 잔여 위험

- 배포 플랫폼의 `SUPABASE_SECRET_KEY` 적용 여부는 Supabase CLI로 직접 조회할 수 없다. 다만 Stage 5 운영 smoke에서 서버 Broadcast가 열린 조회 화면까지 도달해 현재 사용자 흐름 기준 발행 경로는 동작한다.
- Stage 5 상세 점수 읽기 전용 match 화면의 큰 점수 본문은 `0:0`처럼 보였고, 상단 세트 strip은 Realtime으로 `3:0`까지 갱신됐다. 이는 Issue #136의 Realtime 수신 여부와 분리되는 표시 결함이며 #137 범위로 유지한다.
- Stage 5 검증 중 `supabase projects api-keys --output json`가 legacy API key를 원문 출력했다. 이 세션 로그가 신뢰 경계 밖으로 공유되면 Supabase API key rotation이 필요하다.
- Stage 5 검증용 합성 방은 앱에 운영 데이터 삭제 UI가 없어 운영 DB에 남는다.
- diagnostic callback은 현재 사용자-facing UI에 표시하지 않는다. 운영자 관측 UI가 필요하면 별도 task에서 결정한다.

### 후속 작업 후보

- CI 또는 로컬 검증 환경에 브라우저 자동화 런타임 준비.
- 필요 시 Realtime diagnostic을 운영 로그나 관리자 전용 관측 경계에 연결.
- 필요 시 Supabase API key rotation을 별도 운영 조치로 수행.

## 작업지시자 승인 요청

- 최종 보고서와 검증 결과를 승인하면 `publish/task136` 생성과 Open PR 게시 절차로 진행할 수 있다. 현재 지시 범위는 PR 생성 직전까지이므로 PR은 만들지 않는다.
