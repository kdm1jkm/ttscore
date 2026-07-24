# 단계 보고서 — Event·Competition Realtime delivery 구현

GitHub Issue: [#163](https://github.com/kdm1jkm/ttscore/issues/163)
구현계획서: [`task_163_impl.md`](../plans/task_163_impl.md)
Stage: 2

## 단계 목적

Stage 2는 Stage 1에서 고정한 Event/Competition Realtime 계약을 실제 server publish와 client subscription에 연결하는 단계다. 저장 성공 후 private Broadcast를 발행하고, Event/Competition 화면은 수신 이벤트의 resource/revision을 확인한 뒤 `router.refresh()`로 최신 server snapshot을 다시 읽는다.

## 산출물

| 파일 | 변경 요약 |
|---|---|
| `src/server/data/event-competition-realtime-publisher.ts` | Event/Competition 전용 server-only Supabase REST Broadcast publisher 추가 |
| `src/server/data/realtime.ts` | Event/Competition publisher factory/type/singleton export 추가 |
| `src/app/_live/event-competition-realtime.tsx` | anonymous auth, private channel subscribe, payload validation, refresh trigger, diagnostic surface 구현 |
| `src/app/actions/events.ts` | event name update, event competition create/reorder 성공 후 Event Realtime publish 연결 |
| `src/app/actions/competitions.ts` | DSL 저장·적용, 참가자 저장, 대회 시작 성공 후 Competition Realtime publish 연결, event-owned competition은 parent event topic도 publish |
| `src/server/events.ts` | Event page model에 stable `realtimeKey` 추가 |
| `src/server/competitions.ts` | Competition page model에 stable `realtimeKey` 추가 |
| `src/app/e/[eventCode]/page.tsx` | EventConsole에 `realtimeKey` 전달 |
| `src/app/event-console.tsx` | Event resource와 소속 Competition resource들을 refresh target으로 구독 |
| `src/app/competition-console.tsx` | Competition resource를 refresh target으로 구독 |
| `tests/event-competition-realtime.test.ts` | page model, provider wrapping, refresh target, boundary assertions 보강 |
| `tests/integration/supabase/realtime-publish.test.ts` | Event/Competition direct Broadcast publisher boundary와 non-sensitive diagnostics 확인 추가 |
| `mydocs/plans/task_163_impl.md` | Stage 2 검증 파일 경로를 실제 `tests/integration/supabase/realtime-publish.test.ts`로 정정 |

## 본문 변경 정도 / 본문 무손실 여부

코드 작업이므로 문서 본문 무손실 여부는 해당 없다. 구현계획서는 잘못된 테스트 경로 1곳만 실제 파일 경로로 정정했다. 기존 Room Realtime provider와 Room delta 적용 로직은 변경하지 않았고, Event/Competition 전용 module을 새로 추가했다.

## 검증 결과

실행 명령:

```bash
node --test tests/event-competition-realtime.test.ts tests/integration/supabase/realtime-publish.test.ts
pnpm lint
git diff --check
```

결과:

- OK — `event and competition snapshot flow` suite 7개 test 통과
- OK — `integration / supabase / realtime publish` suite 7개 test 통과
- OK — 전체 targeted test 결과 `tests 14`, `pass 14`, `fail 0`
- OK — `pnpm lint` 결과 `Checked 297 files`, 오류 없음
- OK — `git diff --check` 경고 없음

## 잔여 위험

- 실제 Supabase private channel subscribe/publish와 `router.refresh()` 반영은 Stage 3 browser smoke에서 확인해야 한다.
- 로컬/운영 Realtime policy가 private topic 수신을 막으면 Stage 3에서 `auth-*`, `realtime-auth`, `subscribe` 진단으로 분리해야 한다.
- Server Action 저장 성공 후 publish 실패는 rollback하지 않고 non-sensitive `console.warn`으로만 남긴다. 브라우저 no-refresh는 publish 성공에 의존하므로 publish 실패 시 수동 refresh 또는 다음 이벤트까지 stale할 수 있다.

## 다음 단계 영향

- Stage 3은 포트 `10163`에서 실제 Event/Competition 화면을 열고 두 브라우저 remote mutation 후 no-refresh snapshot refresh를 확인한다.
- Event 화면은 Event topic과 현재 snapshot의 Competition topic들을 함께 구독하므로, 새 Competition 생성은 Event topic으로, 기존 Competition 변경은 Competition topic으로 refresh된다.

## 승인 요청

- 작업지시자가 `최종보고서까지 승인`을 명시했으므로 Stage 2 산출물과 검증 결과를 기록하고 Stage 3로 계속 진행한다.
