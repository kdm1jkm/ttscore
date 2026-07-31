# Task #198 Stage 5 완료보고서

GitHub Issue: [#198](https://github.com/kdm1jkm/ttscore/issues/198)
구현계획서: [`task_198_impl.md`](../plans/task_198_impl.md)
Stage: 5

## 단계 목적

Task #198의 Realtime lifecycle, publication migration, 조건부 보강 결정을 전체 회귀와 실제 production 표면에서 검증하고 공식 아키텍처 문서와 일치시킨다.

## 산출물

| 파일 | 변경 요약 |
|---|---|
| `docs/architecture.md` | Event·Competition invalidation, post-commit direct Broadcast owner, bounded retry, `SUBSCRIBED` refresh, polling fallback, bearer-topic 권한과 무상태 Load Balancer 확장 원칙을 기록했다. |
| `tests/integration/supabase/supabase-migrations.test.ts` | 새 forward migration inventory와 최신 persistence-only RPC 정의가 schema snapshot과 일치하는지 검증한다. |
| `mydocs/working/task_198_stage5.md` | 전체 자동 검증, local Supabase, production HTTP QA와 종료 결과를 기록했다. |

## 본문 변경 정도 / 본문 무손실 여부

제품 기능 계약을 설명하는 공식 아키텍처 문서의 Realtime 부분만 수정했다. 기존 Room 설명과 다른 데이터/화면 구조는 유지했다. migration history는 forward-only로 보존하고 최신 migration을 마지막 contract로 선택하도록 테스트를 갱신했다.

## 검증 결과

### 전체 자동 검증

```bash
pnpm verify
```

결과:

- OK — `pnpm lint`
- OK — 전체 test coverage suite
- OK — core coverage suite
- OK — Next.js 16.2.10 production build와 TypeScript
- 첫 실행에서 migration inventory와 과거 동일 함수 정의 선택이 새 migration을 반영하지 않아 실패했다. 테스트를 최신 forward migration 기준으로 수정한 뒤 전체 `pnpm verify`가 통과했다.

### Local Supabase

```bash
pnpm supabase:up -- -p ttscore-supabase-198
pnpm supabase:verify -- -p ttscore-supabase-198
pnpm supabase:down -- -p ttscore-supabase-198
```

결과:

- OK — 새 migration 적용
- OK — JSONB v1→v4, stable UUID, CAS retry
- OK — Event·Competition atomic creation, ownership, membership, IDOR, runtime Room atomicity, rollback
- OK — direct private Broadcast와 receive-only policy
- OBSERVED — distinct anonymous session의 known foreign-topic 수신
- OK — Realtime partition 제거 뒤 DB 저장 성공
- OK — stack 종료

### Production 수동 QA

```bash
pnpm start -p 10198
curl http://127.0.0.1:10198/health
curl http://127.0.0.1:10198/
curl http://127.0.0.1:10198/e/invalid
curl http://127.0.0.1:10198/c/invalid
```

결과:

- production server Ready: 115ms
- `/health`: HTTP 200, 0.038s
- `/`: HTTP 200, 0.125s
- `/e/invalid`: HTTP 200, 0.152s
- `/c/invalid`: HTTP 200, 0.123s
- QA 후 production server 종료

### Realtime 시나리오

- deterministic lifecycle test로 초기 `SUBSCRIBED`, 실패→재구독, stale payload, pending auth dispose를 직접 실행했다.
- 실제 local Supabase에서 두 탭에 해당하는 두 distinct anonymous Realtime client가 같은 known topic을 구독하고 Broadcast를 수신하는 현재 계약을 확인했다.
- Broadcast partition 장애 후 DB 저장과 fallback 진단을 확인했다.

## 잔여 위험

- 브라우저 개발자 도구에서 실제 네트워크를 끊고 복구하는 자동화는 별도 browser driver가 없어 deterministic adapter test와 local Supabase client test로 대체했다.
- known UUID topic은 bearer capability다. entitlement 기반 격리는 후속 security task가 필요하다.
- long-lived anonymous JWT와 대규모 Event query fanout은 운영 계측이 없다.

## 다음 단계 영향

- 최종 보고서는 A-F 형식으로 현재 구조, 문제, 결정, 변경, 검증, Load Balancer 작업을 정리한다.
- PR에는 새 migration과 적용 순서를 포함하고 Issue #198을 closing keyword로 연결한다.
- merge는 이번 요청 범위가 아니므로 Open PR 생성에서 멈춘다.

## 승인 요청

- 작업지시자가 “PR까지 수행”을 승인했으므로 최종 보고서와 PR 게시 절차로 계속 진행한다.
