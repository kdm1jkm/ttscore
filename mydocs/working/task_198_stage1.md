# Task #198 Stage 1 완료보고서

GitHub Issue: [#198](https://github.com/kdm1jkm/ttscore/issues/198)
구현계획서: [`task_198_impl.md`](../plans/task_198_impl.md)
Stage: 1

## 단계 목적

Event·Competition Realtime의 publication owner, reconnect 복구 부재, private topic 권한과 조건부 보강 후보를 실제 코드·실패 테스트·local Supabase 동작으로 고정한다. 이 단계는 구현 전 RED 상태와 결정 근거를 남기며, 추측만으로 RLS·auth·query 구조를 변경하지 않는다.

## 산출물

| 파일 | 변경 요약 |
|---|---|
| `tests/integration/supabase/realtime-publish.test.ts` | Event·Competition SQL 함수가 Realtime insert/trigger를 소유하지 않아야 한다는 단일 post-commit owner 계약을 추가했다. 현재 schema에서 의도대로 실패한다. |
| `tests/domain/event/realtime.test.ts` | bounded retry delay·jitter·exhaustion 계약을 추가했다. 현재 helper 부재로 의도대로 실패한다. |
| `tests/domain/event/realtime-lifecycle.test.ts` | import 가능한 client adapter, `SUBSCRIBED` callback, 실패 후 재구독, stale generation 차단, pending auth dispose 계약을 추가했다. 현재 client 모듈 부재로 의도대로 실패한다. |
| `scripts/verify-local-supabase.mjs` | 서로 다른 두 익명 세션이 같은 known topic을 구독해 foreign session 수신 여부를 실제로 관찰한다. |
| `mydocs/working/task_198_stage1.md` | RED 증거, local Supabase 결과와 Stage 2~4 결정 gate를 기록했다. |

## 본문 변경 정도 / 본문 무손실 여부

제품 source 동작은 변경하지 않았다. 테스트와 검증 script만 추가했으며, local Supabase probe는 기존 정상 subscriber와 receive-only 검증을 보존한 채 두 번째 익명 subscriber 관찰을 추가했다.

## 검증 결과

실행 명령:

```bash
node --env-file-if-exists=.env --test tests/integration/supabase/realtime-publish.test.ts
node --env-file-if-exists=.env --test tests/domain/event/realtime.test.ts tests/domain/event/realtime-lifecycle.test.ts
pnpm supabase:up -- -p ttscore-supabase-198
pnpm supabase:verify -- -p ttscore-supabase-198
pnpm supabase:down -- -p ttscore-supabase-198
```

결과:

- RED — publication test는 `replace_event_document` 안의 `realtime.messages` insert를 발견해 실패했다. SQL event는 `event:changed`/`competition:changed`와 code/change payload를 사용하지만 브라우저는 UUID topic의 `event-competition:changed` strict envelope만 소비한다.
- RED — lifecycle test는 아직 존재하지 않는 `event-competition-realtime-client.ts`와 retry helper를 요구해 실패했다.
- OK — local Supabase 전체 검증이 완료되었다.
- OBSERVED — 서로 다른 익명 user ID를 가진 두 session이 같은 known `room:<UUID>` topic에 SUBSCRIBED했고 모두 authoritative Broadcast를 수신했다.
- OK — 익명 client의 Broadcast publish는 계속 거부되었고 DB table/RPC 쓰기는 service-role 경계에 남았다.
- OK — 검증 후 `ttscore-supabase-198` stack을 종료했다.

### 설계 결정

- Publication owner는 post-commit direct HTTP Broadcast로 선택한다. 현재 브라우저가 실제 소비하는 유일한 계약이고 Broadcast 실패를 DB commit과 분리한다.
- SQL의 legacy Event·Competition `realtime.messages` insert와 summary trigger는 Stage 3에서 제거한다. 브라우저가 소비하지 않으며 Realtime partition 장애가 mutation transaction을 rollback할 수 있다.
- Event·Competition lifecycle은 Stage 2에서 Room과 독립된 local generation/retry 구현을 추가하고 첫 연결을 포함한 모든 `SUBSCRIBED`에서 DB refresh를 요청한다.
- 현재 private topic은 authenticated bearer capability 모델이다. authorized page가 UUID topic을 client에 전달하며, UUID를 아는 다른 익명 session도 수신한다.
- 이 task에서는 access-code 검증과 `auth.uid()`를 결합할 entitlement 발급 구조가 없으므로 불완전한 policy-only RLS 변경을 하지 않는다. bearer capability 성질을 공식 문서와 최종 위험에 명시하고 별도 security 설계 후보로 남긴다.
- auth token 만료와 Event snapshot query fanout은 아직 제품 장애나 material한 병목이 재현되지 않았다. Stage 4에서는 추가 source 변경 없이 제외 근거를 확정한다.

## 잔여 위험

- known topic UUID가 다른 사용자에게 유출되면 해당 authenticated anonymous session이 Broadcast를 받을 수 있다. DB 읽기·쓰기 권한은 얻지 못하지만 payload 기밀성은 UUID bearer capability에 의존한다.
- SQL legacy publication이 제거되기 전까지 Realtime messages partition이 Event·Competition DB mutation의 불필요한 transaction dependency다.
- 현재 Event·Competition channel은 실패 후 재구독하지 않으며 초기 query-subscribe gap은 다음 polling까지 남는다.

## 다음 단계 영향

- Stage 2는 `event-competition-realtime-client.ts`를 만들고 RED lifecycle/retry 테스트를 통과시킨다.
- subscription effect는 revision이 아니라 정렬된 resource membership으로 안정화해 첫 `SUBSCRIBED` refresh가 무한 재구독을 만들지 않게 한다.
- Stage 3은 direct HTTP publisher를 보존하고 SQL publication 함수/trigger를 제거하는 migration을 작성한다.
- Stage 4는 entitlement 없는 RLS policy-only 변경, 근거 없는 auth 설정 변경, query batching을 수행하지 않는다.

## 승인 요청

- 작업지시자가 “PR까지 수행”을 승인했으므로 Stage 1 증거와 결정에 따라 Stage 2로 계속 진행한다.
