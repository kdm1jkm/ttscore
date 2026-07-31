# Task #198 Stage 4 완료보고서

GitHub Issue: [#198](https://github.com/kdm1jkm/ttscore/issues/198)
구현계획서: [`task_198_impl.md`](../plans/task_198_impl.md)
Stage: 4

## 단계 목적

Stage 1에서 관찰한 RLS, anonymous auth, refresh coalescing, Event query fanout 후보를 변경 gate와 대조하고 실제 재현된 범위만 보강한다. 불완전한 보안 정책이나 측정되지 않은 최적화를 추가하지 않는다.

## 산출물

| 파일 | 변경 요약 |
|---|---|
| `tests/integration/supabase/supabase-schema.test.ts` | 현재 private Realtime을 resource-kind prefix와 known UUID topic을 사용하는 receive-only bearer capability 모델로 명시하고, `auth.uid()` entitlement와 client INSERT 권한이 없음을 고정했다. |
| `mydocs/working/task_198_stage4.md` | 각 조건부 후보의 증거, 변경 여부와 후속 설계 조건을 기록했다. |

## 본문 변경 정도 / 본문 무손실 여부

제품 source, auth 설정, RLS policy, query path는 수정하지 않았다. Stage 1의 실제 foreign-topic 수신 결과를 현재 보안 계약으로 명확히 표현하도록 schema contract test만 보정했다.

## 검증 결과

실행 명령:

```bash
node --env-file-if-exists=.env --test tests/domain/event/realtime.test.ts tests/domain/event/realtime-lifecycle.test.ts tests/server/event/snapshot-projector.test.ts tests/integration/supabase/supabase-schema.test.ts
```

결과:

- OK — 39개 targeted test가 모두 통과했다.
- RLS — 서로 다른 익명 session의 foreign-topic 수신은 재현됐지만, 현재 JWT에는 access code 검증 결과나 resource entitlement가 없다. policy-only 변경은 정상 user까지 차단하므로 적용하지 않았다.
- Auth — `autoRefreshToken: false`, `persistSession: false` 설정만으로 실제 만료 장애를 증명하지 못했다. Stage 2 bounded retry가 auth failure를 재시도하므로 추가 설정을 변경하지 않았다.
- Coalescing — burst 또는 느린 refresh에서 최신 revision의 영구 누락을 재현하지 못했다. 기존 250ms pending release와 polling fallback을 유지했다.
- Query — Event snapshot이 competition마다 세 read를 수행하는 구조는 확인했으나 대표 데이터에서 material한 성능 기준이나 장애를 재현하지 못했다. batch Store API를 추가하지 않았다.
- Schema — migration history는 legacy create 이후 Stage 3 drop이 마지막인지 확인하고, snapshot은 legacy function/trigger가 없는지 확인한다.

## 잔여 위험

- UUID topic을 아는 다른 authenticated anonymous session은 Broadcast payload를 받을 수 있다. 완전한 격리는 access code 검증 뒤 `auth.uid()`에 resource entitlement를 발급하는 별도 설계와 migration이 필요하다.
- anonymous JWT 장기 만료 행동은 실제 장시간 browser 환경 검증이 남아 있다. 현재 실패 시 bounded re-auth/retry와 polling으로 수렴한다.
- 대규모 Event의 query fanout은 운영 계측이 없으므로 후속 성능 이슈 후보로 남는다.

## 다음 단계 영향

- Stage 5 공식 아키텍처 문서에 private topic의 bearer-capability 한계와 receive-only 방어를 기록한다.
- Load Balancer 확장에는 별도 프로세스 state 변경이 필요하지 않으며 browser가 Supabase에 직접 연결한다.
- RLS entitlement, auth longevity, Event batch query는 각각 독립 요구와 측정 근거가 생기면 후속 Issue로 분리한다.

## 승인 요청

- 작업지시자가 “PR까지 수행”을 승인했으므로 Stage 4 결과에 따라 Stage 5로 계속 진행한다.
