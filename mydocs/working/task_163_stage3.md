# 단계 보고서 — Event·Competition Realtime 통합 검증

GitHub Issue: [#163](https://github.com/kdm1jkm/ttscore/issues/163)
구현계획서: [`task_163_impl.md`](../plans/task_163_impl.md)
Stage: 3

## 단계 목적

Stage 3은 Stage 1·2에서 고정하고 구현한 Event/Competition Realtime subscription과 snapshot refresh가 실제 Supabase private Broadcast, anonymous auth, Next.js `router.refresh()` 경계에서 동작하는지 두 브라우저 smoke와 전체 검증 명령으로 확인하는 단계다.

## 산출물

| 파일 | 변경 요약 |
|---|---|
| `src/app/_live/event-competition-realtime.tsx` | 브라우저 Supabase client 생성 실패를 `auth-session` diagnostic으로 분리해 페이지 전체 crash를 막음 |
| `src/app/actions/events.ts` | Event에서 Competition 생성 후 `eventId` 존재 여부로 return union을 좁혀 Realtime publish payload를 안전하게 구성 |
| `src/app/competition-console.tsx` | remote `router.refresh()`로 새 `model.revision`이 내려오면 controlled DSL·entries·revision state를 server snapshot으로 동기화 |
| `supabase/migrations/20260724120000_allow_event_competition_realtime_topics.sql` | Supabase private Broadcast receive policy에 `event:%`, `competition:%` topic 허용 추가 |
| `tests/event-competition-realtime.test.ts` | Competition console refresh subscription과 snapshot state sync 경계 assertion 추가 |
| `tests/integration/supabase/supabase-migrations.test.ts` | 신규 Realtime topic policy migration을 migration history에 반영 |
| `tests/integration/supabase/supabase-schema.test.ts` | Event/Competition private topic receive policy assertion 추가 |
| `mydocs/report/task_163_report.md` | 최종 보고서 작성 |

## 본문 변경 정도 / 본문 무손실 여부

코드와 작업 산출물 변경이므로 제품 문서 본문 무손실 여부는 해당 없다. Stage 3 검증 중 발견한 실제 실패 경계는 구현에 반영했다. Room Realtime provider와 Room mutation path는 변경하지 않았고, policy도 기존 `room:%` 허용을 유지한 채 `event:%`, `competition:%`만 추가했다.

## 검증 결과

실행 명령:

```bash
pnpm test
pnpm lint
pnpm build
pnpm supabase:verify -- -p ttscore-supabase-163
git diff --check
```

결과:

- OK — `pnpm test`: `tests 468`, `pass 468`, `fail 0`
- OK — `pnpm lint`: `Checked 297 files`, 오류 없음
- OK — `pnpm build`: Next.js 16.2.10 production build 성공
- OK — `pnpm supabase:verify -- -p ttscore-supabase-163`: local Supabase JSONB, direct Broadcast, partition-independent room saves, anonymous auth, receive-only Realtime 통과
- OK — `git diff --check`: 경고 없음

수동/브라우저 smoke:

- OK — 포트 `10163`에서 `pnpm start -p 10163` 실행 후 smoke 완료, 종료함.
- OK — Event two-browser: 브라우저 A가 `/e/AZ-SLKd3ddmC1T0p76cT6g`에서 이름을 `Task 163 Event Final Updated`로 저장했고, 브라우저 B가 수동 새로고침 없이 `revision 2`와 변경된 이름을 표시했다.
- OK — Competition two-browser: 브라우저 A가 `/c/AZ-SK9YgcZ2vdz7utbvgIw`에서 참가자 `One`, `Two`를 저장했고, 브라우저 B가 수동 새로고침 없이 `revision 2 · 참가자 2명`을 표시했다.
- OK — 로컬 Supabase project `ttscore-supabase-163`은 검증 후 `pnpm supabase:down -- -p ttscore-supabase-163`으로 종료했다.

## 발견 및 보정한 경계

- Supabase private Broadcast policy가 `room:%`만 허용하면 Event/Competition subscribe가 `CHANNEL_ERROR`로 분리된다. 신규 migration으로 `event:%`, `competition:%` topic을 허용했다.
- Competition 화면은 `router.refresh()` 후 새 server props를 받아도 controlled `entries` state가 초기값에 머물 수 있었다. `model.revision` 증가 시 server snapshot으로 DSL·entries·revision state를 동기화하도록 보정했다.
- `realtime.messages.topic` 직접 참조 대신 Supabase Realtime private topic policy용 `realtime.topic()`을 사용했다.

## 잔여 위험

- Server Action 저장은 성공했지만 direct Broadcast publish만 실패하는 경우 저장은 rollback하지 않는다. 이 경우 diagnostic/log로 publish 경계가 분리되고 remote no-refresh는 다음 성공 이벤트나 수동 새로고침까지 stale할 수 있다.
- `pnpm supabase:verify`는 검증 과정에서 Realtime current-day messages partition 제거 시나리오를 수행한다. Stage 3 browser smoke는 그 전에 완료했고, 검증 후 local Supabase를 종료했다.

## 다음 단계 영향

- 모든 Stage 산출물과 수용 기준 검증을 최종 보고서에 정리했다.
- 작업지시자가 최종 보고서를 승인하면 PR 게시 절차로 진행한다.

## 승인 요청

- 작업지시자가 `최종보고서까지 승인`을 명시했으므로 Stage 3 산출물과 검증 결과를 기록하고 최종 보고서 작성까지 계속 진행한다.
