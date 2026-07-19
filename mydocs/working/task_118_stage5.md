# Task #118 Stage 5 보고서

GitHub Issue: [#118](https://github.com/kdm1jkm/ttscore/issues/118)
구현계획서: [`task_118_impl.md`](../plans/task_118_impl.md)
Stage: 5

## 단계 목적

운영 `realtime.messages` 당일 파티션 누락이 경기방 저장 실패로 전파되지 않도록 저장과 Realtime Broadcast를 분리하고, CI가 실제 Supabase Realtime 파티션 생성 경로를 검증하도록 보완한다.

## 산출물

| 파일 | 변경 요약 |
|---|---|
| `supabase/migrations/20260719153000_decouple_room_broadcast.sql` | `replace_room_document`에서 `realtime.messages` 직접 insert를 제거하고 CAS 저장 전용 함수로 변경 |
| `supabase/schema.sql` | 최신 로컬 Supabase snapshot을 새 함수 계약과 일치시킴 |
| `src/server/data/realtime-broadcast.ts` | 서버측 Supabase private WebSocket Broadcast와 실패 격리 구현 |
| `src/server/data/supabase.ts` | 저장 성공 후 Broadcast를 시도하고 발행 실패를 저장 오류로 전파하지 않도록 연결 |
| `scripts/verify-local-supabase.mjs` | 구독 후 파티션 생성, 파티션 제거 후 저장, WebSocket Broadcast 회귀 검증 추가 |
| `.github/workflows/verify.yml` | CI에서 로컬 Supabase를 기동·검증하고 항상 정리하는 단계 추가 |
| `tests/integration/supabase/realtime-publish.test.ts` | 저장/발행 분리와 파티션 독립 계약 검증 갱신 |
| `tests/integration/supabase/supabase-migrations.test.ts` | 다섯 번째 forward-only migration 계약 검증 추가 |
| `tests/integration/supabase/supabase-schema.test.ts` | 저장 RPC의 새 인자 계약 검증 |
| `tests/integration/supabase/supabase-verify-workflow.test.ts` | CI 기동·파티션 검증·항상 정리 순서 회귀 검증 추가 |
| `mydocs/plans/task_118_impl.md` | 승인된 Stage 5 범위와 잔여 위험 기록 |

## 본문 변경 정도 / 본문 무손실 여부

애플리케이션 저장 API의 호출 진입점과 CAS 동작은 유지했다. 데이터베이스 함수에서 Realtime 내부 관리 테이블 insert만 제거하고, 서버측 Supabase WebSocket Broadcast로 발행 책임을 이동했다. 기존 private topic·payload·revision 계약은 유지했다.

## 검증 결과

실행 명령:

```bash
pnpm lint
pnpm test
pnpm build
pnpm supabase:verify -- -p ttscore-supabase-118
pnpm exec supabase db push --linked --dry-run
```

결과:

- OK — `pnpm lint`: 231개 파일 검사, 오류·수정 없음.
- OK — `pnpm test`: 326개 통과, 실패 0개.
- OK — `pnpm build`: Next.js 16.2.10 production build 성공.
- OK — `pnpm supabase:verify`: 구독 후 current-day partition 생성, 검증 중 partition 제거, partition 없는 room 저장 성공, 정상 WebSocket Broadcast, receive-only client 계약 통과.
- OK — `pnpm exec supabase db push --linked --dry-run`: 새 migration `20260719153000_decouple_room_broadcast.sql`만 운영 적용 예정으로 확인했으며 실제 적용은 하지 않음.
- OK — Supabase migration·schema·CI workflow 계약 테스트 26개 통과.

## 잔여 위험

- Broadcast는 저장과 분리된 eventual delivery다. Realtime 서비스가 일시적으로 연결되지 않으면 저장은 성공하지만 다른 구독 화면은 재연결·복구 시점까지 지연될 수 있다.
- 운영 migration은 PR merge 후 배포 workflow가 적용해야 하며, 현재 운영 DB에는 새 migration이 아직 적용되지 않았다.
- 파티션 생성 자체는 Supabase Realtime 관리 영역이며 CI는 로컬 Compose의 연결·생성 계약을 검증한다.

## 다음 단계 영향

- PR #123 head를 Stage 5 변경 커밋으로 갱신하고 Verify Check를 다시 확인한다.
- 운영 migration 적용은 main merge 후 `.github/workflows/deploy-supabase.yml`의 기존 승인 조건을 따른다.

## 승인 요청

- Stage 5 산출물과 검증 결과를 기준으로 PR #123의 갱신 head 검토 및 merge 승인을 요청한다.
