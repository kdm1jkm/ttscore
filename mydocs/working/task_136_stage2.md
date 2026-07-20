# Task #136 Stage 2 단계 보고서 — Realtime 실패 진단 보완

GitHub Issue: [#136](https://github.com/kdm1jkm/ttscore/issues/136)
구현계획서: [`task_136_impl.md`](../plans/task_136_impl.md)
Stage: 2

## 단계 목적

Stage 1에서 확인한 침묵 실패 지점에 대해 클라이언트 private Realtime 구독과 서버 direct Broadcast publisher가 비밀값 없이 실패 단계를 구분하도록 최소 진단 경계를 추가한다. DB 저장과 Realtime delivery 분리 정책은 유지한다.

## 산출물

| 파일 | 변경 요약 |
|---|---|
| `src/app/r/[roomCode]/_live/room-realtime-port.ts` | 선택적 `onDiagnostic` callback과 비민감 diagnostic code 타입 추가 |
| `src/app/r/[roomCode]/_live/supabase-room-realtime.ts` | anonymous auth, session auth, `setAuth`, subscribe 실패를 구분해 보고 |
| `src/server/data/realtime-publisher.ts` | direct Broadcast HTTP 실패를 status만 포함한 `SupabaseRealtimeBroadcastError`로 분류 |
| `tests/domain/room/room-realtime-lifecycle.test.ts` | auth·setAuth·subscribe 실패 diagnostic RED→GREEN 테스트 추가 |
| `tests/integration/supabase/realtime-publish.test.ts` | publisher 실패 진단이 URL·body 원문을 노출하지 않는 정적 계약 추가 |
| `mydocs/working/task_136_stage2.md` | Stage 2 구현·검증 결과 기록 |

## 본문 변경 정도 / 본문 무손실 여부

기존 Realtime 구독 topic, event name, private channel, anonymous session 생성, provider 구독 경계는 유지했다. `RoomRealtimeHandlers.onDiagnostic`은 선택 항목이므로 기존 provider와 테스트의 `onEvent` 호출 계약을 깨지 않는다. 서버 publisher는 기존 endpoint와 secret header를 유지하고 실패 시 response body, URL, key, token, room UUID를 오류에 포함하지 않는다.

## TDD 결과

### RED

실행 명령:

```powershell
node --env-file-if-exists=.env --test tests/domain/room/room-realtime-lifecycle.test.ts tests/integration/supabase/realtime-publish.test.ts
```

실패 근거:

- `subscription failures report non-sensitive diagnostic codes`: 실제 diagnostic이 `[]`라서 기대값 `[{ code: "auth-anonymous" }]`와 불일치했다.
- `direct Broadcast failures expose only non-sensitive diagnostics`: `src/server/data/realtime-publisher.ts`에 `SupabaseRealtimeBroadcastError`가 없어 정적 계약이 실패했다.

### GREEN

실행 명령:

```powershell
node --env-file-if-exists=.env --test tests/domain/room/room-realtime-lifecycle.test.ts tests/integration/supabase/realtime-publish.test.ts
```

결과:

- OK: 11 pass / 0 fail.
- OK: anonymous sign-in 실패는 `{ code: "auth-anonymous" }`, `setAuth` 실패는 `{ code: "realtime-auth" }`, subscribe `CHANNEL_ERROR`는 `{ code: "subscribe", status: "CHANNEL_ERROR" }`로 구분된다.
- OK: direct Broadcast 실패는 `SupabaseRealtimeBroadcastError`와 HTTP status만 관측하며 `response.text()`, `response.json()`, `endpoint.toString()`을 사용하지 않는다.

## 검증 결과

실행 명령:

```powershell
node --env-file-if-exists=.env --test tests/domain/room/room-realtime-lifecycle.test.ts tests/domain/room/room-application-service.test.ts tests/domain/room/room-realtime-mutations.test.ts tests/integration/supabase/realtime-publish.test.ts tests/ui/room-access-ui.test.ts
node_modules/.bin/biome.CMD check src/app/r/[roomCode]/_live/room-realtime-port.ts src/app/r/[roomCode]/_live/supabase-room-realtime.ts src/server/data/realtime-publisher.ts tests/domain/room/room-realtime-lifecycle.test.ts tests/integration/supabase/realtime-publish.test.ts
node_modules/.bin/tsc.CMD --noEmit
git diff --check
```

결과:

- OK: Stage 2 관련 테스트 46개가 통과했다.
- OK: Biome이 변경 대상 5개 파일을 오류 없이 확인했다.
- OK: TypeScript `--noEmit` 검증이 통과했다.
- OK: `git diff --check`가 통과했다.
- OK: LSP 진단은 변경한 TS·테스트 파일에서 오류 없음이었다. Markdown은 LSP 서버가 없어 단계 보고서 진단을 수행할 수 없었다.

## 잔여 위험

- 클라이언트 diagnostic callback은 현재 provider에서 사용자-facing 표시로 연결하지 않는다. 이번 범위는 운영자가 실패 단계를 식별할 수 있는 코드 경계 보완이며 UI 경고는 별도 결정이 필요하다.
- 서버 publisher는 HTTP status만 보존한다. hosted Supabase가 더 자세한 원인을 response body에만 제공하더라도 비밀값 노출 방지를 위해 원문 body를 기록하지 않는다.
- 실제 운영 Anonymous Sign-ins와 private policy 상태는 Stage 4에서 비밀값 없이 확인해야 한다.

## 다음 단계 영향

- Stage 3은 로컬 Supabase에서 anonymous Auth, private channel, direct Broadcast route를 실제로 검증해 Stage 2의 diagnostic 경계가 정상 흐름을 깨지 않는지 확인한다.
- Stage 4는 운영에서 설정 변경 전후 상태와 두 브라우저 smoke를 기록하되, 이번 Stage에서 추가한 비민감 code만 근거로 사용한다.

## 승인 기록

- 작업지시자의 현재 지시 `ulw pr 직전까지`에 따라 Stage 2 종료 뒤 Stage 3으로 연속 진행한다.
