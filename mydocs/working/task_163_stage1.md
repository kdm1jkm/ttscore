# 단계 보고서 — Event·Competition Realtime 계약과 경계 고정

GitHub Issue: [#163](https://github.com/kdm1jkm/ttscore/issues/163)
구현계획서: [`task_163_impl.md`](../plans/task_163_impl.md)
Stage: 1

## 단계 목적

Stage 1은 Event/Competition Realtime 구현 전에 payload, topic, diagnostic, snapshot refresh gate를 domain 계약으로 고정하고 Room Realtime 경계와 섞이지 않도록 source boundary test를 세우는 단계다.

## 산출물

| 파일 | 변경 요약 |
|---|---|
| `src/domain/event-competition-realtime.ts` | Event/Competition Realtime resource/event/mutation schema, Broadcast event name, topic helper, refresh gate, subscribe failure classifier, diagnostic 타입 추가 |
| `tests/event-competition-realtime.test.ts` | 기존 snapshot flow test에 envelope parse, invalid payload rejection, stale/unrelated refresh gate, subscribe failure classification, Room/Event-Competition boundary assertions 추가 |

## 본문 변경 정도 / 본문 무손실 여부

코드 작업이므로 문서 본문 무손실 여부는 해당 없다. 기존 Event/Competition snapshot flow와 Room client boundary test는 유지했고, Event/Competition Realtime 계약 검증만 추가했다. Room Realtime source와 client behavior는 변경하지 않았다.

## 검증 결과

실행 명령:

```bash
node --test tests/event-competition-realtime.test.ts
git diff --check
```

결과:

- OK — `event and competition snapshot flow` suite 6개 test 통과
- OK — `tests 6`, `pass 6`, `fail 0`
- OK — `git diff --check` 경고 없음

## 잔여 위험

- Stage 1은 계약과 경계만 고정했다. 실제 server publish, Supabase private subscribe, browser refresh trigger는 Stage 2에서 구현해야 한다.
- Event-owned competition mutation이 parent Event snapshot에 주는 영향은 Stage 2 server 연결 시 실제 return shape 기준으로 확정해야 한다.

## 다음 단계 영향

- Stage 2는 `src/domain/event-competition-realtime.ts`의 schema와 helper를 server publisher와 client subscription 양쪽에서 동일하게 사용한다.
- Stage 2에서 새 client 파일 `src/app/_live/event-competition-realtime.tsx`를 추가하면 Stage 1 boundary test가 Room module 의존 여부를 계속 확인한다.

## 승인 요청

- 작업지시자가 `최종보고서까지 승인`을 명시했으므로 Stage 1 산출물과 검증 결과를 기록하고 Stage 2로 계속 진행한다.
