# 수행계획서

GitHub Issue: [#128](https://github.com/kdm1jkm/ttscore/issues/128)

## 목적

경기방의 최종 상태 SOT는 `public.rooms`에 유지하면서, 다른 클라이언트에 전달하는 저지연 Realtime 이벤트를 DB 저장·`realtime.messages` 경로와 분리한다. DB 저장 완료를 실시간 화면 반영의 선행 조건으로 두지 않고, 변경 입력은 즉시 provisional 이벤트로 전달한 뒤 저장 결과에 따라 확정 또는 거부 상태를 전달한다.

클라이언트는 정상적인 Realtime 구독·재연결 과정에서 DB snapshot을 다시 조회하지 않는다. 연결 중 발생한 누락이나 임시 상태의 최종 보정은 전체 새로고침에서만 DB snapshot을 읽어 수행한다. 여기서 제거하는 것은 클라이언트의 자동 recovery 조회이며, 서버가 CAS 기반 mutation을 수행하기 위해 현재 row를 읽는 기존 저장 절차는 유지한다.

## 배경

현재 `RoomApplicationService`가 현재 경기방을 읽고 `RoomDocumentStore.replace`를 호출하면, Supabase RPC가 `public.rooms` CAS update와 `realtime.messages` Broadcast insert를 하나의 트랜잭션으로 처리한다. 따라서 DB 저장 완료와 Broadcast 기록이 모두 끝나야 다른 클라이언트가 변경을 받을 수 있고, `realtime.messages` 파티션 문제가 경기방 저장 자체를 실패시키는 결합도 존재한다.

브라우저 어댑터는 private `room:{realtimeKey}` 채널에서 `room:changed` Broadcast를 구독하고 최근 메시지 Replay와 revision 공백 recovery를 사용한다. 이번 task에서는 이 DB Broadcast 의존성을 저지연 이벤트 전송으로 대체하고, 이벤트 계약에 provisional·확정·거부 상태와 mutation 식별자를 추가해 DB 저장 실패·동시 변경을 명시적으로 처리한다.

관련 기존 작업으로 Supabase Realtime 도입 [#42](https://github.com/kdm1jkm/ttscore/issues/42), 동기화 지연·연결 안정성 진단 [#65](https://github.com/kdm1jkm/ttscore/issues/65), 운영 `realtime.messages` 파티션 장애 [#118](https://github.com/kdm1jkm/ttscore/issues/118)을 참고한다. 제품 아키텍처의 현재 일관성 설명은 `docs/architecture.md`의 경기방 Realtime 절에 있다.

## 범위

### 포함

- Next.js Server Action의 DB mutation과 Supabase Realtime 직접 Broadcast 전송 경로 분리
- 서버 전용 인증을 사용하는 direct Broadcast transport 검토·구현
- `realtime.messages` insert에 의존하지 않는 경기방 live event 계약 정의
- provisional·committed·rejected 이벤트 상태와 `eventId`, `baseRevision`, `revision` 또는 동등한 순서 정보를 정의
- 서버 CAS 실패·저장 실패 시 거부 또는 롤백 이벤트 처리
- 클라이언트의 이벤트 적용, 중복·순서 역전 처리와 private channel 수명주기 변경
- Realtime 재연결 시 자동 DB recovery 조회 제거
- 전체 새로고침 시 DB snapshot을 통한 최종 상태 재구성 유지
- 관련 migration, 테스트, `docs/architecture.md` 갱신

### 제외

- Supabase Realtime을 다른 실시간 서비스로 교체
- Presence, 채팅, 알림 기능 추가
- `public.rooms`를 대체하는 별도 SOT 도입
- 연결 복구마다 수행하는 자동 DB 재조회
- 전체 새로고침 외의 별도 snapshot recovery 기능
- [#118](https://github.com/kdm1jkm/ttscore/issues/118)의 운영 파티션 장애 자체를 별도 작업으로 해결하는 것
- 제품 사용자 문서 또는 공개 API 문서의 신규 체계 도입

## 설계 방향

- `public.rooms`의 metadata, document data, `revision`을 최종 상태의 유일한 SOT로 유지한다. Realtime 이벤트는 화면 반응을 위한 전송 수단이며 저장소로 취급하지 않는다.
- 브라우저가 권위 있는 DB 변경을 직접 발행하지 않도록 현재 private channel과 익명 인증 경계를 유지한다. 저지연 Broadcast는 Next.js 서버 측 transport가 서버 전용 Supabase Secret Key 또는 동등한 서버 인증으로 보낸다.
- DB 저장 완료를 기다리지 않는 provisional 이벤트와 저장 결과를 나타내는 committed·rejected 이벤트를 분리한다. provisional 이벤트에는 최종 DB revision을 거짓으로 확정하지 않고 mutation 식별자와 기준 revision을 포함한다.
- 클라이언트는 provisional 이벤트를 임시 화면 상태로 적용하고 committed 이벤트에서 확정한다. CAS 충돌·저장 실패는 rejected 이벤트로 명시하며, 이벤트를 받지 못한 상태의 최종 복구는 사용자가 새로고침할 때 DB snapshot으로 수행한다.
- 직접 Broadcast는 기존 DB Broadcast Replay를 제공하지 않는 전송 방식이므로 Replay 기반 recovery를 정상 경로에서 제거한다. 이벤트 누락을 자동 DB 조회로 보정하지 않는 대신 새로고침을 최종 수렴 경계로 삼는다.
- 서버 mutation의 현재 row 조회와 CAS 저장은 유지한다. 이는 클라이언트 재연결 recovery 조회와 다른 저장 절차이며, 동시 변경 충돌을 감지하는 데 필요하다.
- 서버 요청 안에서 Broadcast와 DB 저장을 무제어 fire-and-forget으로 실행하지 않는다. 전송 성공·저장 결과·실패 응답을 관찰할 수 있는 명시적 publisher 경계를 두고, 한쪽 실패 시 클라이언트가 처리할 이벤트 계약을 테스트한다.

## 문서 위치 판단

제품 아키텍처의 Realtime 일관성 및 복구 정책을 변경하므로 공식 문서 루트인 `docs/architecture.md`를 갱신한다. 작업 절차와 단계별 보고서는 기존 Hyper-Waterfall 산출물 위치인 `mydocs/plans/`, `mydocs/working/`, `mydocs/report/`에 둔다. 공개 사용자 문서나 별도 API 문서는 이번 task의 범위에 포함하지 않는다.

| 파일 | 분류 | 대상 독자 | 선택 위치 | 대안 위치 | 선택 이유 |
|---|---|---|---|---|---|
| `docs/architecture.md` | 공식 아키텍처 문서 | 개발자·기여자·운영자 | `docs/` | `mydocs/manual/` | 제품의 SOT, Realtime 전송 경로와 복구 정책을 설명하는 공식 문서이므로 제품 문서 루트에 둔다. |
| `mydocs/plans/task_128.md` 및 단계 보고서 | 작업 산출물 | 작업자·에이전트 | `mydocs/` | `docs/` | 승인·구현·검증 과정의 내부 기록이며 제품 사용자가 읽는 문서가 아니다. |

## 예상 변경 파일

신규:

- `mydocs/plans/task_128.md`
- `mydocs/plans/task_128_impl.md`
- `src/server/data/realtime.ts` 또는 기존 서버 데이터 경계에 둔 direct Broadcast publisher
- `supabase/migrations/{timestamp}_separate_room_realtime_event.sql`
- `mydocs/working/task_128_stage{N}.md`
- `mydocs/report/task_128_report.md`

수정:

- `src/domain/room-events.ts`
- `src/server/room-application-service.ts`
- `src/server/room-document-store.ts`
- `src/server/data/supabase.ts`
- `src/app/actions/rooms.ts`
- `src/app/r/[roomCode]/_live/supabase-room-realtime.ts`
- `src/app/r/[roomCode]/_live/room-live-model.ts` 및 관련 live port·store
- 관련 경기방·Realtime 테스트
- `docs/architecture.md`

이번 task 산출물:

- 수행계획서와 구현계획서
- 단계별 완료보고서
- 최종 결과보고서
- 승인된 이벤트 분리 구현, migration, 아키텍처 문서 변경과 검증 결과

## 잠정 단계

- **Stage 1 — 저지연 이벤트 계약과 전송 경계 확정**
  - 현재 DB Broadcast·Replay·revision recovery의 의존 지점을 고정하고 direct Broadcast transport, private 권한, provisional·committed·rejected envelope을 설계한다.
  - `room-events` 계약과 서버 publisher 경계를 구현·검증하며, 서버 CAS 읽기와 클라이언트 recovery 읽기의 구분을 테스트 기준에 반영한다.
- **Stage 2 — DB 저장과 Realtime 전파 경로 분리**
  - `realtime.messages` insert에 의존하지 않고 DB 저장과 direct Broadcast를 처리하도록 서버 mutation·RPC·migration 경계를 변경한다.
  - 저장 성공·실패·CAS 충돌과 Broadcast 전송 실패를 각각 관찰하고, origin·target 클라이언트에 committed 또는 rejected 결과가 전달되는지 검증한다.
- **Stage 3 — 클라이언트 live 상태와 재연결 정책 변경**
  - 브라우저가 provisional 이벤트를 적용하고 확정·거부 이벤트에 수렴하도록 live model과 adapter를 변경한다.
  - Replay 및 재연결 자동 DB recovery를 제거하고, 전체 새로고침에서만 DB snapshot을 읽는 동작을 검증한다.
- **Stage 4 — 통합 검증과 아키텍처 문서 인계**
  - 지연된 DB·Realtime, 두 브라우저 세션, 연결 해제·재연결·새로고침 시나리오를 검증한다.
  - `docs/architecture.md`를 새 흐름에 맞게 갱신하고 전체 테스트·lint·build와 Task #128 수용 기준을 대조한다.

## 검증 계획

### 단계별 검증

- Stage 1
  - `rg -n -S "realtime\.messages|broadcast\.replay|rejected|provisional|committed|revision" src supabase tests docs/architecture.md`
  - 이벤트 schema와 direct publisher의 권한·payload 계약 단위 테스트
  - `git diff --check`
- Stage 2
  - DB 저장 지연 중 direct Broadcast가 먼저 전송되는 서버 테스트
  - DB 저장 성공·실패·CAS 충돌·Broadcast 전송 실패 테스트
  - 관련 Supabase schema·migration 계약 테스트
- Stage 3
  - 두 구독자 mock session에서 provisional·committed·rejected 이벤트 적용 및 중복·순서 역전 테스트
  - 연결 해제·재연결 시 자동 DB snapshot 조회가 발생하지 않는지 정적·단위 검증
  - 새로고침 초기 진입에서만 DB snapshot이 사용되는지 검증
- Stage 4
  - Issue #128의 Next.js 검증 포트 `10128`을 사용해 `pnpm dev -p 10128` 또는 `pnpm start -p 10128`을 실행하고 검증 후 종료한다.
  - 로컬 Supabase와 두 브라우저 세션에서 경기방 변경의 즉시 전파, 저장 실패 처리, 새로고침 수렴을 수동 확인한다.
  - `pnpm test`, `pnpm lint`, `pnpm build`, `git diff --check`

### 통합 검증

- DB 저장 완료 전에도 다른 클라이언트가 provisional 이벤트를 수신하고 화면에 반영한다.
- DB 저장 성공 시 committed 이벤트로 수렴하고, 실패·충돌 시 rejected 또는 롤백 이벤트로 수렴한다.
- `public.rooms`가 최종 상태 SOT로 유지된다.
- 정상 구독·재연결에서는 DB recovery 조회가 발생하지 않고, 전체 새로고침에서 DB snapshot이 최신 상태를 제공한다.
- private channel 권한과 서버 전용 비밀값 경계가 유지된다.
- `git status --short`가 PR 준비 전 의도한 산출물만 남기고, `git diff --check`가 경고 없이 통과한다.
- 검증 중 사용한 Next.js 서버와 잔여 프로세스가 종료된다. 포트 `10128`을 작업 완료 후 남겨 두지 않는다.

## 리스크

- **DB 저장 실패 후 provisional 이벤트 노출**: 다른 클라이언트가 잠시 반영한 변경이 저장되지 않을 수 있다. mutation 식별자와 rejected 이벤트를 도입하고, 실패 시 임시 상태를 제거한다.
- **동시 변경과 순서 역전**: DB revision을 direct event 시점에 확정할 수 없다. `baseRevision`, mutation id, 서버 결과를 사용해 임시 이벤트와 확정 이벤트를 분리하고 CAS 충돌을 거부한다.
- **직접 Broadcast의 Replay 부재**: 재연결 중 이벤트 누락을 자동 조회로 보정하지 않으므로 새로고침 전까지 화면이 과거 상태일 수 있다. 이를 명시된 정책으로 문서화하고 새로고침 시 SOT를 재구성한다.
- **Next.js 서버 실행 수명**: 전송과 저장을 무제어 백그라운드 작업으로 분리하면 서버리스 실행 종료로 결과를 잃을 수 있다. 명시적 publisher와 관찰 가능한 성공·실패 경로를 사용한다.
- **private channel 권한 변경**: direct Broadcast 방식이 기존 `realtime.messages` RLS 전제와 다를 수 있다. 로컬 Supabase에서 인증·권한·구독을 함께 검증하고, client insert 권한을 불필요하게 열지 않는다.

## 승인 요청 사항

- DB 저장 완료를 기다리지 않는 direct Broadcast와 `public.rooms` SOT의 분리 설계를 승인해 주십시오.
- provisional·committed·rejected 이벤트 상태와 mutation 식별자를 사용해 저장 실패·CAS 충돌을 처리하는 방향을 승인해 주십시오.
- 클라이언트의 자동 recovery DB 조회와 Realtime Replay를 제거하고, 전체 새로고침만 DB snapshot 복구 경계로 두는 정책을 승인해 주십시오.
- 서버 mutation을 위한 현재 row 조회와 CAS 저장은 유지하며, 이를 클라이언트 재연결 조회와 구분하는 범위를 승인해 주십시오.
- `src/`, `supabase/migrations/`, `docs/architecture.md`와 관련 테스트를 수정하는 범위를 승인해 주십시오.

승인되면 `task_128_impl.md`에서 단계별 산출물, 검증 명령, 커밋 메시지를 구체화한다.
