# 단계 보고서

GitHub Issue: [#128](https://github.com/kdm1jkm/ttscore/issues/128)
구현계획서: [`task_128_impl.md`](../plans/task_128_impl.md)
Stage: 2

## 단계 목적

DB를 경기방 상태의 SOT로 유지하면서도 최초 delta 전파가 DB 저장 완료를 기다리지 않도록 저장 경로와 Realtime 전파 경로를 분리한다. mutation에서는 provisional delta를 direct private Broadcast로 먼저 전송하고, DB 저장 성공 후 RPC 반환 row에서 authoritative 전체 mutable snapshot을 만들어 다시 전송한다. DB RPC는 CAS 저장만 담당하며 `realtime.messages` 삽입에 의존하지 않도록 한다.

## 산출물

| 파일 | 변경 요약 |
|---|---|
| `src/server/room-application-service.ts` | provisional → DB CAS → authoritative 순서를 구현하고, 저장 실패·CAS 충돌·Broadcast 실패를 구분해 반환한다. 재시도 mutation에는 새 UUIDv7 식별자를 사용한다. |
| `src/server/room-document-store.ts` | `replace` 계약에서 Realtime change transport payload를 제거해 저장소와 전파 책임을 분리한다. |
| `src/server/data/supabase.ts` | `replace_room_document` 호출에서 `p_change`를 제거하고 저장 결과 row만 반환하도록 정리했다. |
| `src/server/data/realtime.ts` | Stage 1의 서버 전용 direct private Broadcast publisher를 애플리케이션 서비스에 연결할 수 있는 계약을 제공한다. |
| `src/server/rooms.ts` | 기본 room application service가 Supabase direct Broadcast publisher를 주입받도록 연결했다. |
| `src/server/room-snapshot-projector.ts` | 저장 결과 row를 접속자별 필드가 제외된 canonical authoritative snapshot으로 투영하고 검증한다. |
| `supabase/migrations/20260719120000_separate_room_realtime_event.sql` | 새 9-인자 `replace_room_document` RPC를 추가해 DB row CAS 저장만 수행하도록 한다. |
| `supabase/schema.sql` | 현재 스키마 snapshot의 RPC 계약에서 `p_change`와 DB-originated Broadcast 삽입을 제거했다. 역사적 migration 파일은 변경하지 않았다. |
| `scripts/verify-local-supabase.mjs` | DB 저장과 direct private Broadcast를 별도로 검증하도록 로컬 통합 검증 흐름을 갱신했다. |
| `tests/domain/room/room-realtime-mutations.test.ts` | delta 선행 전파, authoritative snapshot, 저장 실패, CAS 충돌, provisional·authoritative Broadcast 실패를 검증한다. |
| `tests/domain/room/room-application-service.test.ts` | 변경된 document store 계약에 맞춰 애플리케이션 서비스 테스트를 갱신했다. |
| `tests/integration/supabase/realtime-publish.test.ts` | RPC가 DB row만 저장하고 direct Broadcast가 별도 경로임을 정적 계약으로 검증한다. |
| `tests/integration/supabase/supabase-migrations.test.ts` | 신규 migration 순서, RPC 교체, DB 내 `realtime.messages` 삽입 제거를 검증한다. |
| `tests/integration/supabase/supabase-schema.test.ts` | 현재 RPC 인자 계약을 9개 인자로 갱신했다. |
| `src/domain/room-events.ts` | authoritative snapshot parser를 추가해 투영 결과를 런타임 검증한다. |

## 본문 변경 정도 / 본문 무손실 여부

코드 작업으로 기존 public room mutation 동작과 DB row SOT는 유지했다. 변경된 `RoomDocumentStore.replace`는 Realtime payload를 받지 않으며, application service가 typed change와 mutation 결과를 publisher에 전달한다. 저장 성공 후에는 별도 DB 재조회 없이 RPC가 반환한 row를 사용한다. authoritative Broadcast에는 `access`, `shareUrl`, `shareUrls`를 포함하지 않아 접속자별 정보가 노출되지 않는다. 기존 역사적 migration의 내용을 재작성하거나 삭제하지 않고, 현재 schema snapshot과 신규 migration만 갱신했다.

Broadcast 오류는 DB 저장 오류와 독립적으로 관찰한다. provisional 전송 실패 시 best-effort `broadcast-failed` rejected 이벤트를 시도한 뒤 DB 저장을 계속하고, authoritative 전송 실패 시 DB row는 SOT로 남기며 결과 상태만 `failed`로 보고한다. 모든 publisher 호출은 await되며 제어되지 않은 fire-and-forget으로 남기지 않았다.

## 검증 결과

실행 명령:

```powershell
corepack pnpm test -- supabase-schema supabase-migrations realtime-publish room-application-service
corepack pnpm test -- room-realtime-mutations room-live-model
node --env-file-if-exists=.env --test tests/domain/room/room-realtime-mutations.test.ts tests/domain/room/room-live-model.test.ts
& 'node_modules/.bin/tsc.CMD' --noEmit
& 'node_modules/.bin/biome.CMD' check src/domain/room-events.ts src/server/data/supabase.ts src/server/room-application-service.ts src/server/room-document-store.ts src/server/room-snapshot-projector.ts src/server/rooms.ts tests/domain/room/room-application-service.test.ts tests/domain/room/room-realtime-mutations.test.ts tests/integration/supabase/realtime-publish.test.ts tests/integration/supabase/supabase-migrations.test.ts tests/integration/supabase/supabase-schema.test.ts scripts/verify-local-supabase.mjs
git diff --check
```

결과:

- OK: 첫 번째 `corepack pnpm test` 실행은 runner 특성상 전체 테스트를 실행했고, 329개 테스트가 모두 통과했다(`329 pass`, `0 fail`). 대상인 schema, migration, realtime publish, application service 계약도 포함된다.
- OK: 두 번째 Stage 2 대상 테스트와 직접 실행한 live model/realtime mutation 테스트는 12개 모두 통과했다(`12 pass`, `0 fail`).
- OK: TypeScript `--noEmit` 검증이 통과했다.
- OK: 변경 파일 12개에 대한 Biome 검증이 통과했고 수정 사항은 없었다.
- OK: `git diff --check`가 통과했다.
- MISS: `.env`가 없어 `node --env-file-if-exists=.env`는 환경 파일 없이 실행되었다. 로컬 Supabase API/DB를 실제로 기동한 전체 검증 스크립트는 Stage 4 통합 검증에서 실행한다.
- 참고: 저장소의 `pnpm` shim은 SQLite 작업 디렉터리 오류로 직접 실행되지 않아 동일 검증을 `corepack pnpm`으로 실행했다.

## 잔여 위험

- 현재 클라이언트는 아직 기존 `room:changed` 및 Replay/recovery 경로를 사용한다. 새 `room:provisional`, `room:authoritative`, `room:rejected` 적용과 재연결 시 자동 DB 조회 제거는 Stage 3에서 수행한다.
- mutation마다 전체 mutable room snapshot을 authoritative Broadcast로 보내므로 큰 경기방에서는 payload 크기와 전송 지연이 증가할 수 있다.
- direct Broadcast가 실패해도 DB SOT 저장은 계속된다. 일시적인 전파 실패 동안 클라이언트가 최신 상태를 놓칠 수 있으며, 새로고침이 DB snapshot 수렴 경계가 된다.
- 로컬 Supabase 실환경에서 private channel authorization과 direct Broadcast 응답을 아직 확인하지 않았다.

## 다음 단계 영향

- Stage 3은 Stage 1의 이벤트 schema와 Stage 2의 publisher 결과를 기준으로 브라우저 adapter/model/store를 전환해야 한다.
- provisional delta는 즉시 적용하고 authoritative snapshot으로 revision과 mutable 상태를 확정하며, rejected는 pending mutation을 정리하거나 되돌려야 한다.
- authoritative snapshot 적용 시 클라이언트가 이미 가진 `access`, `shareUrl`, `shareUrls`를 보존해야 한다.
- Realtime 재연결에서는 DB 자동 recovery/replay를 사용하지 않고, 초기 로드와 전체 새로고침만 DB snapshot 경계로 유지한다.

## 승인 요청

- Stage 2 산출물과 검증 결과를 승인해 주십시오. 승인 후 Stage 3 클라이언트 delta·snapshot 상태 적용과 재연결 정책 변경으로 진행합니다.
