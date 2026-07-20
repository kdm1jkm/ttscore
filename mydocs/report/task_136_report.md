# Task #136 최종 보고서

GitHub Issue: [#136](https://github.com/kdm1jkm/ttscore/issues/136)

## 작업 요약

- 대상 이슈: #136
- 단계 수: 4
- 작업 목적: 운영에서 DB 저장은 성공하지만 열린 화면에 Realtime 결과가 반영되지 않는 문제를 수신 인증, private channel 구독, 서버 direct Broadcast 발행, DB 저장 보존 경계로 분리하고, 실패 지점을 비밀값 없이 식별할 수 있게 한다.

## 변경 파일 목록과 영향 범위

| 경로 | 변경 요약 | 영향 범위 |
|---|---|---|
| `src/app/r/[roomCode]/_live/room-realtime-port.ts` | 선택적 Realtime diagnostic callback과 code 타입 추가 | 클라이언트 Realtime 포트 |
| `src/app/r/[roomCode]/_live/supabase-room-realtime.ts` | anonymous auth, session auth, `setAuth`, subscribe 실패를 비민감 code로 보고 | 브라우저 private channel 구독 |
| `src/server/data/realtime-publisher.ts` | direct Broadcast HTTP 실패를 status만 포함한 전용 오류로 분류 | 서버 전용 Supabase Broadcast 발행 |
| `tests/domain/room/room-realtime-lifecycle.test.ts` | 구독 실패 diagnostic RED→GREEN 테스트 추가 | 클라이언트 Realtime lifecycle 회귀 |
| `tests/integration/supabase/realtime-publish.test.ts` | publisher 실패 진단의 비밀값 비노출 정적 계약 추가 | Supabase Broadcast 보안 경계 |
| `docs/deployment.md` | 운영 Anonymous Sign-ins, private receive-only Broadcast, server-only secret, 두 브라우저 smoke 절차 보강 | 공식 배포 문서 |
| `mydocs/plans/task_136_impl.md`, `mydocs/working/task_136_stage1.md`~`task_136_stage4.md` | 구현계획과 단계별 조사·검증 기록 | Hyper-Waterfall 산출물 |

## 문서 위치 검증

운영자가 반복 참조하는 Supabase Auth·Realtime·배포 secret·배포 후 smoke 절차는 수행계획서 판단대로 `docs/deployment.md`에 반영했다. Realtime 아키텍처 자체는 public channel, schema, recovery 정책을 바꾸지 않았으므로 `docs/architecture.md`는 수정하지 않았다. 구현계획서, 단계 보고서, 최종 보고서는 `mydocs/` 아래의 정해진 위치에 두었다.

## 변경 전·후 비교

| 항목 | 변경 전 | 변경 후 |
|---|---|---|
| 클라이언트 auth 실패 | `.catch(() => {})` 또는 null 반환으로 침묵 | `auth-session`, `auth-anonymous`, `realtime-auth` code로 선택 보고 |
| private channel subscribe 실패 | status를 무시 | `CHANNEL_ERROR`, `TIMED_OUT`, `CLOSED`를 `subscribe` code와 status로 선택 보고 |
| 서버 Broadcast HTTP 실패 | 일반 오류 메시지 | `SupabaseRealtimeBroadcastError`와 HTTP status만 노출 |
| DB 저장과 delivery 분리 | 이미 `sent`/`failed`/`skipped` 반환 | 기존 정책 유지, 회귀 테스트 통과 |
| 배포 후 Realtime 검증 문서 | 일반 private Broadcast 수신 확인 | Anonymous Sign-ins, receive-only policy, 상세 점수·세트 점수만 두 브라우저 smoke로 구체화 |

## 검증 결과

| 수용 기준 | 결과 |
|---|---|
| 별도 계정 없이 private channel을 구독할 수 있는 전제 확인 | PARTIAL — 로컬 `supabase:verify`의 anonymous auth·receive-only private Realtime은 통과. 운영 Dashboard 확인은 미수행. |
| 상세 점수와 세트 점수만 결과가 열린 화면에 새로고침 없이 반영 | PARTIAL — 로컬 브랜치 Edge smoke는 상세 점수와 `세트 점수만` 모두 통과. 현재 운영 배포본 상세 점수 smoke는 실패해 배포/운영 설정 정합화 후 재검증 필요. |
| provisional·authoritative·rejected event 발행·수신 계약 유지 | OK — Stage 2 lifecycle·mutation 테스트와 Stage 3 `supabase:verify` 통과. |
| 저장 성공과 Realtime delivery 실패 분리 | OK — `room-realtime-mutations` 회귀 테스트 통과. |
| 비밀값 비노출 진단 | OK — client diagnostic은 code/status만, server error는 HTTP status만 노출. 정적 테스트로 response body·endpoint 문자열 미사용 확인. |
| private channel 유지, public channel 미사용 | OK — 기존 private channel 계약 유지, 배포 문서에 public channel 비활성 유지 명시. |

### 단계별 검증 결과

- Stage 1: [단계 보고서](../working/task_136_stage1.md) — Issue #136과 현재 코드 기준으로 저장 성공과 Realtime 비수신 경계를 분리했다.
- Stage 2: [단계 보고서](../working/task_136_stage2.md) — RED→GREEN으로 client subscribe diagnostic과 publisher 비밀값 비노출 오류를 구현했다.
- Stage 3: [단계 보고서](../working/task_136_stage3.md) — local Supabase 계약, dev HTTP 200, production build/start `/health` 200, Edge 브라우저 두 세션 상세 점수·세트 점수만 no-refresh 수렴, cleanup을 확인했다.
- Stage 4: [단계 보고서](../working/task_136_stage4.md) — 운영 배포 문서의 Realtime 사전 조건과 smoke 절차를 정합화하고, 현재 운영 배포본 상세 점수 smoke 실패를 baseline으로 기록했다.

### 최종 자동 검증

최종 보고서 작성 뒤 PR 생성 전 검증으로 다음 명령을 실행했다.

```powershell
corepack pnpm lint
node --env-file-if-exists=.env --test tests/**/*.test.ts
corepack pnpm build
git diff --check
git status --short
```

결과:

- OK: `corepack pnpm lint` — Biome이 230개 파일을 오류 없이 확인했다.
- OK: `node --env-file-if-exists=.env --test tests/**/*.test.ts` — 343 pass / 0 fail.
- OK: `corepack pnpm build` — Next.js 16.2.10 production build 성공.
- OK: `git diff --check` — whitespace 오류 없음.
- 참고: `git status --short`는 최종 커밋 전 변경 파일과 에이전트 실행 산출물 `.omo/`만 표시한다. `.omo/`는 stage하지 않는다.

## 잔여 위험과 후속 작업

### 잔여 위험

- 운영 Supabase Anonymous Sign-ins, private Realtime policy, 배포 secret 적용 상태는 실제 운영 권한이 필요해 이 세션에서 확인하지 못했다.
- 현재 운영 배포본의 상세 점수 smoke는 실패했다. 이 브랜치가 배포된 뒤 또는 운영 Supabase/배포 설정을 정합화한 뒤 같은 절차로 재검증해야 한다.
- Playwright MCP는 로컬 Chrome 부재로 사용할 수 없었고, 로컬 브랜치 브라우저 smoke는 임시 Playwright+Edge 조합으로 수행했다.
- diagnostic callback은 현재 사용자-facing UI에 표시하지 않는다. 운영자 관측 UI가 필요하면 별도 task에서 결정한다.

### 후속 작업 후보

- 운영 권한 환경에서 `docs/deployment.md`의 Supabase Auth·Realtime 설정 확인과, 이 브랜치 배포 후 두 브라우저 smoke 절차 실행.
- CI 또는 로컬 검증 환경에 브라우저 자동화 런타임 준비.
- 필요 시 Realtime diagnostic을 운영 로그나 관리자 전용 관측 경계에 연결.

## 작업지시자 승인 요청

- 최종 보고서와 검증 결과를 승인하면 `publish/task136` 생성과 Open PR 게시 절차로 진행할 수 있다. 현재 지시 범위는 PR 생성 직전까지이므로 PR은 만들지 않는다.
