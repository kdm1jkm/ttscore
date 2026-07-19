# Task #128 Stage 1 단계 보고서

GitHub Issue: [#128](https://github.com/kdm1jkm/ttscore/issues/128)
구현계획서: [`task_128_impl.md`](../plans/task_128_impl.md)
Stage: 1

## 단계 목적

DB commit 이후에만 전달되던 기존 Realtime 이벤트와 분리할 저지연 전송 계약을 확정한다. provisional delta, 저장 성공 후 authoritative snapshot, 실패 시 rejected envelope을 엄격한 schema로 정의하고, `SUPABASE_SECRET_KEY`를 브라우저에 노출하지 않는 서버 전용 direct Broadcast publisher 경계를 마련한다.

## 산출물

| 파일 | 변경 요약 |
|---|---|
| `src/domain/room-events.ts` | provisional·authoritative·rejected live event envelope, canonical mutable snapshot schema, Broadcast event 이름과 parser 추가 |
| `src/server/data/realtime.ts` | 서버 전용 publisher facade와 기본 publisher 인스턴스 추가 |
| `src/server/data/realtime-publisher.ts` | Supabase Realtime REST Broadcast direct publisher 추가; private topic, secret key, 입력 검증, 일반화된 전송 오류 적용 |
| `tests/domain/room/room-events.test.ts` | 세 가지 live event 계약과 access·URL·secret 필드 차단 검증 추가 |
| `tests/integration/supabase/realtime-publish.test.ts` | 서버 전용 direct publisher 경계 정적 계약 검증 추가 |
| `package.json` | `server-only` 의존성 추가 |
| `pnpm-lock.yaml` | `server-only` 잠금 정보 반영 |

## 본문 변경 정도 / 본문 무손실 여부

코드 작업으로 기존 `RoomRealtimeEvent`와 DB Broadcast 계약은 보존했다. 새 authoritative snapshot은 접속자별 `access`, `shareUrl`, `shareUrls`를 제외한 공통 mutable room 상태만 허용하므로, 기존 `RoomSnapshot`의 사용자별 정보가 전체 채널에 전파되지 않는다. 기존 mutation 연결과 DB 저장 경로는 Stage 2 범위로 남겨 두었다.

## 검증 결과

실행 명령:

```powershell
rg -n -S "RoomRealtimeEvent|roomRealtimeEventSchema|realtime\.messages|broadcast\.replay|private" src supabase tests docs/architecture.md
corepack pnpm test -- room-realtime-lifecycle room-realtime-mutations room-events
& 'node_modules/.bin/biome.CMD' check src/domain/room-events.ts src/server/data/realtime.ts src/server/data/realtime-publisher.ts tests/domain/room/room-events.test.ts tests/integration/supabase/realtime-publish.test.ts package.json
& 'node_modules/.bin/tsc.CMD' --noEmit
git diff --check
```

결과:

- OK: 정적 점검에서 private 채널, 기존 DB Broadcast 경로, 새 direct REST publisher 경계를 확인했다.
- OK: 전체 테스트 325개가 통과했다. `pnpm` shim 자체는 SQLite 오류로 실행되지 않아 package manager에 고정된 `corepack pnpm`으로 동일 테스트를 실행했다.
- OK: Biome이 변경 대상 6개 파일을 오류 없이 확인했다.
- OK: TypeScript `--noEmit` 검증이 통과했다.
- OK: `git diff --check`가 통과했다.

## 잔여 위험

- Stage 1에서는 publisher를 실제 room mutation에 연결하지 않았다. DB 저장 전 delta 선행 전파와 저장 후 snapshot 전파의 실행 순서는 Stage 2에서 검증해야 한다.
- authoritative snapshot은 mutation마다 전체 mutable room 상태를 전송하므로 큰 경기방에서 payload 비용이 증가할 수 있다. 실제 payload 크기와 지연 측정은 통합 검증에서 확인한다.
- direct REST Broadcast는 Replay 저장 경로가 아니므로 연결 복구 시 누락 이벤트를 자동 복구하지 않는 정책을 Stage 3에서 클라이언트에 반영해야 한다.

## 다음 단계 영향

- Stage 2는 `supabaseRoomRealtimePublisher`와 `RoomRealtimeLiveEvent` 계약을 사용해 Server Action·application service·Supabase RPC의 저장/전파 순서를 분리한다.
- authoritative snapshot은 별도 DB 재조회가 아니라 `replace_room_document` RPC가 반환한 저장 결과 row에서 투영해야 한다.
- client insert 권한은 추가하지 않고, 기존 authenticated private channel receive-only 정책과 direct Broadcast 전송 경계를 유지한다.

## 승인 요청

- Stage 1 산출물과 검증 결과를 승인하면 Stage 2로 진행한다.
