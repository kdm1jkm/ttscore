# 단계 보고서 — Task #155 Stage 3

GitHub Issue: [#155](https://github.com/kdm1jkm/ttscore/issues/155)
구현계획서: [`task_155_impl.md`](../plans/task_155_impl.md)
Stage: 3

## 단계 목적

Stage 3은 Event/Competition Realtime delivery와 revision recovery를 OK/MISS로 분리하는 단계다. 제품 코드를 새로 구현하지 않고 현재 경계를 테스트로 명시했다. Room은 client realtime subscription을 가진 반면 Event/Competition 화면은 server snapshot과 Server Action revalidation 중심이다. Competition은 own mutation 성공 후 일부 revision state를 갱신하지만, Event/Competition 전용 remote no-refresh subscription과 stale revision recovery UI는 없다.

## 산출물

| 파일 | 변경 요약 |
|---|---|
| `tests/event-competition-realtime.test.ts` | Room Realtime 대비 Event/Competition client subscription 부재를 별도 MISS 경계로 고정하고, mutation revision recovery path와 realtime delivery MISS를 분리하는 테스트를 추가했다. |
| `tests/event-competition-form.test.ts` | Competition mutation form의 `expectedRevision` hidden input과 action revision 반환 기반 local recovery 경계를 검증하는 테스트를 추가했다. |

## 본문 변경 정도 / 본문 무손실 여부

제품 코드는 변경하지 않았다. Stage 3은 Realtime 기능 구현이 아니라 승인된 수행계획의 OK/MISS 분리 작업이다. 기존 form boundary 테스트는 유지하고, revision recovery 관찰 지점만 추가했다.

## 검증 결과

실행 명령:

```bash
node --env-file-if-exists=.env --test tests/event-competition-realtime.test.ts tests/event-competition-form.test.ts
git diff --check
```

결과:

- OK — targeted `node --test` 통과.
  - 테스트 7개 통과, 실패 0개.
  - `event and competition form boundaries`: 3개 통과.
  - `event and competition snapshot flow`: 4개 통과.
- OK — `git diff --check` 출력 없음.

### OK/MISS 분리

| 경계 | 판정 | 근거 |
|---|---|---|
| Event/Competition server snapshot | OK | `/e/[eventCode]`, `/c/[competitionCode]` page가 `dynamic = "force-dynamic"`이고 server page model이 snapshot/revision을 전달한다. |
| Room client realtime subscription | OK | `RoomRealtimeProvider`가 `realtime.subscribe(initialSnapshot.room.realtimeKey, ...)`를 가진다. |
| Event client realtime delivery | MISS | `EventConsole`에 `realtime.subscribe`, `supabaseRoomRealtime`, `BroadcastChannel`, `EventSource` 경계가 없다. |
| Competition client realtime delivery | MISS | `CompetitionConsole`에 Event/Competition 전용 realtime subscription이 없다. |
| Competition own mutation revision recovery | 부분 OK | `save/apply/entries/start` actions가 성공 시 `revision: record.revision`을 반환하고, console이 draft/apply/entry state revision으로 hidden `expectedRevision`을 갱신한다. start 성공은 `window.location.reload()`로 server snapshot을 다시 읽는다. |
| Event own mutation revision recovery | MISS | Event action은 `expectedRevision`을 읽고 `revalidatePath`는 호출하지만 새 revision을 action state로 반환하지 않는다. stale conflict도 generic failure로 합쳐진다. |
| stale revision recovery UI | MISS | Event/Competition action catch가 conflict를 별도 복구 상태로 분리하지 않고, remote stale page를 no-refresh로 갱신하는 client recovery가 없다. |

## 잔여 위험

- Event/Competition 전용 no-refresh Realtime은 현재 MISS다. 이번 task는 검증 보강/경계 분리 범위이므로 통과로 가장하지 않았다.
- stale revision conflict 전용 메시지와 refresh/retry UI는 별도 설계가 필요하다.
- Browser 두 세션 smoke는 client subscription이 없는 현재 상태에서 OK를 기대할 수 없어 실행하지 않았다. Stage 4와 최종보고서에는 이 항목을 MISS로 남긴다.

## 다음 단계 영향

- Stage 4는 Stage 1~3 targeted tests를 통합 재실행하고, LLM paste 경로 OK와 Event/Competition Realtime/revision recovery MISS/부분 OK 판정을 최종 수용 기준 표로 정리한다.
- 후속 수정 후보는 Event/Competition client subscription, stale revision conflict 분리, Event action revision 반환 또는 refresh recovery다.

## 승인 요청

- 작업지시자가 “최종보고서 작성까지 승인”했으므로 별도 승인 대기 없이 Stage 4로 진행한다.
