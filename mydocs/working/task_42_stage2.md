# Task #42 Stage 2 완료 보고서 — 커밋 후 전체 증분 Realtime 발행 구현

GitHub Issue: [#42](https://github.com/kdm1jkm/ttscore/issues/42)
구현계획서: [`task_42_impl.md`](../plans/task_42_impl.md)
Stage: 2

## 단계 목적

Stage 1에서 확정한 10개 typed change와 13개 mutation 매트릭스를 서버·DB 경계에 구현한다. 저장된 authoritative delta와 새 revision만 private Realtime로 발행하고, DB room update와 Broadcast message insert를 한 트랜잭션에 묶으며, 실패·무변경·CAS miss는 발행하지 않는다.

## 산출물

| 파일 | 변경 요약 |
|---|---|
| `src/domain/room-document.ts` | member·match·draft·scoring·handicap의 기존 Zod schema를 Realtime change에서 재사용할 수 있게 export했다. |
| `src/domain/room-events.ts` | 10개 change kind, 공통 envelope, strict runtime parser를 추가하고 Supabase가 붙이는 UUID `id` transport metadata만 제거한다. |
| `src/server/room-document-store.ts` | CAS replace가 room code와 typed change를 document와 함께 받도록 확장했다. |
| `src/server/room-application-service.ts` | 13개 mutation이 저장된 최종 member·설정·match를 authoritative change로 만들도록 구현했다. |
| `src/server/data/supabase.ts` | typed change를 runtime 검증한 뒤 확장 RPC에 room code·document와 함께 전달한다. |
| `src/server/rooms.ts` | 새 Realtime event 타입을 서버 공개 경계에서 export한다. |
| `src/app/actions/room-action-mutators.ts` | application post-commit publisher와 `revalidatePath`를 제거하고 rate limit·오류 변환만 유지한다. |
| `src/app/actions/rooms.ts` | 단순화한 action mutation wrapper 계약에 연결했다. |
| `supabase/schema.sql` | room code 대조, CAS update, strict private Broadcast insert를 한 RPC transaction으로 구현하고 실행 권한·search path·수신 RLS를 강화했다. |
| `scripts/verify-local-supabase.mjs` | DB-origin event·revision 수신, CAS miss 미발행, topic 불일치 rollback, 익명 client 발행 거부를 실제 Compose에서 검증한다. |
| `tests/room-events.test.ts` | 10개 change kind와 envelope, transport metadata 제거, 전체 문서·secret·잘못된 revision 거부를 검증한다. |
| `tests/room-realtime-mutations.test.ts` | 13개 mutation의 authoritative delta, 연속 revision, 실패·무변경·CAS conflict 미발행을 검증한다. |
| `tests/room-application-service.test.ts` | mock store를 새 commit 계약으로 바꾸고 CAS retry 뒤 최종 match change 일치를 검증한다. |
| `tests/realtime-publish.test.ts` | DB update와 strict Broadcast insert의 순서·원자 경계, topic 대조, action publisher 제거를 검증한다. |
| `tests/supabase-schema.test.ts` | 확장 RPC signature와 Broadcast 전용 select-only RLS를 검증한다. |
| `src/server/data/realtime.ts` | 요청별 server WebSocket channel publisher를 삭제했다. |
| `src/server/room-mutation-publisher.ts` | DB commit 뒤 별도 publish·revalidate 계층을 삭제했다. |
| `tests/room-mutation-publisher.test.ts` | 제거된 application publisher 테스트를 DB-origin 계약 테스트로 대체했다. |
| `mydocs/orders/20260717.md` | 오늘 작업과 Stage 2 승인 대기 상태를 기록했다. |
| `mydocs/working/task_42_stage2.md` | Stage 2 변경·검증·잔여 위험과 Stage 3 입력을 기록했다. |

## 본문 변경 정도 / 본문 무손실 여부

room document의 JSONB 구조와 기존 mutation 입력·사용자 오류·rate limit·CAS 최대 8회 규칙은 유지했다. match action 반환의 기존 draft/final/clear shape도 Stage 3 클라이언트 전환 전까지 유지한다.

서버 발행 경로는 의도적으로 교체했다.

- 모든 성공 mutation은 `RoomRealtimeChange` 하나를 CAS document와 함께 저장 포트로 넘긴다.
- DB가 room revision을 증가시키고 `{ id, roomCode, revision, change }` Broadcast payload를 같은 transaction에 insert한다.
- `id`는 Supabase transport metadata이며 client runtime parser가 명시적으로 검증한 뒤 제거하므로 제품 envelope는 `{ roomCode, revision, change }`를 유지한다.
- `realtime.send()`의 설치된 구현은 내부 insert 오류를 경고로 삼키므로 엄격한 rollback을 보장하지 못했다. 이에 같은 DB-origin Broadcast 형식을 `realtime.messages`에 직접 insert하고 예외를 삼키지 않도록 구현했다.
- RPC는 `security definer`와 `search_path = pg_catalog, pg_temp`를 사용하고 `service_role`에만 execute를 허용한다. authenticated role은 `extension = 'broadcast'`인 private message의 select만 가능하며 insert policy는 없다.
- 기존 client는 Stage 3 전환 전까지 레거시 수신 타입만 컴파일 호환용으로 유지한다. 서버는 더 이상 레거시 event를 발행하지 않으므로 Stage 2 단독 상태는 배포하지 않는다.

## 검증 결과

실행 명령:

```powershell
node --env-file-if-exists=.env --test tests/room-events.test.ts tests/room-realtime-mutations.test.ts tests/room-application-service.test.ts tests/realtime-publish.test.ts tests/supabase-schema.test.ts
pnpm lint
pnpm test
pnpm exec tsc --noEmit
docker compose -p ttscore-task42-stage2 --env-file .env.local up -d --wait
pnpm supabase:verify
docker compose -p ttscore-task42-stage2 --env-file .env.local down --volumes
git diff --check
```

결과:

- OK — Stage 2 지정 계약 테스트 18개가 통과했다.
- OK — 전체 테스트 165개가 통과했다.
- OK — Biome이 192개 파일을 검사했고 오류가 없었다.
- OK — TypeScript `--noEmit` 검사가 통과했다.
- OK — 실제 격리 Supabase에서 DB-origin private event와 revision 수신, CAS miss 미발행, room ID와 다른 topic 거부·rollback, anonymous authenticated client 발행 거부가 확인됐다.
- OK — Broadcast policy는 authenticated select와 `extension = 'broadcast'` 조건만 가지며 authenticated insert policy가 없다.
- OK — `git diff --check`가 경고 없이 통과했다.
- OK — 검증용 `ttscore-task42-stage2` 컨테이너·network·전용 volume을 제거했고 기존 로컬 volume은 건드리지 않았다.

첫 번째 완전 신규 Realtime tenant 검증에서는 subscriber join 직후 replication slot 생성 전에 최초 DB message가 들어가 수신 timeout이 발생했다. DB message 자체는 정상 적재됐고 로그에서 slot이 약 30ms 뒤 생성된 것을 확인했다. 검증 스크립트에만 fresh tenant 초기화 대기 500ms를 추가했으며 제품 발행·수신 경로에는 debounce나 timer를 추가하지 않았다.

## 잔여 위험

- Stage 3 전까지 client가 새 `room:changed` event를 소비하지 않으므로 이 단계 커밋을 독립 배포하면 다른 화면의 자동 동기화가 중단된다. 같은 branch에서 Stage 3까지 완료한 뒤만 배포해야 한다.
- strict 원자성을 위해 pinned Supabase Realtime의 `realtime.messages` column 계약을 사용한다. schema 정적 테스트와 로컬 통합 테스트로 현재 버전을 고정했으며, Supabase 이미지 업그레이드 시 이 경계를 재검증해야 한다.
- 운영 Supabase의 public channel 허용 비활성화와 hosted project에서의 RLS 동작은 Stage 4 수동 검증이 남아 있다.
- server mutation action은 여전히 Next.js의 client-side 순차 dispatch를 사용한다. Stage 3에서 정상 수신을 전체 refresh 없이 즉시 적용하고 Stage 4에서 50회 지연 기준을 검증해야 한다.

## 다음 단계 영향

- Stage 3은 `roomRealtimeEventSchema`를 browser 수신 경계에서 사용하고 `room:changed` 하나만 구독한다.
- 연속 revision만 즉시 적용하고 중복·과거 event는 무시하며, 공백·실제 재연결·저장 실패에서만 DB snapshot recovery를 실행한다.
- 10개 change kind를 기존 `room-live-model.ts`의 순수 상태 전이에 연결하고 match delta 적용 뒤 standings를 기존 순수 계산으로 다시 만든다.
- 정상 일반 변경과 세부점수에는 `router.refresh()`·추가 fetch·debounce·timer를 사용하지 않는다.
- 인증 Promise 중 unmount, 첫 subscribe와 재연결 구분, channel cleanup을 `tests/room-realtime-lifecycle.test.ts`로 고정한다.

## 승인 요청

- Stage 2 산출물과 검증 결과를 승인하면 Stage 3의 클라이언트 전체 증분 적용과 DB 복구 구현을 진행한다.
