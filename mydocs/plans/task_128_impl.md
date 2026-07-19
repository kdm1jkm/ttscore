# 구현계획서

수행계획서: [`task_128.md`](task_128.md)
GitHub Issue: [#128](https://github.com/kdm1jkm/ttscore/issues/128)

## 단계 개요

| Stage | 제목 | 주요 산출 | 검증 |
|---|---|---|---|
| 1 | 저지연 delta·snapshot 이벤트 계약 확정 | 이벤트 schema, direct Broadcast publisher, 관련 단위 테스트 | provisional delta/authoritative snapshot/rejected 계약, private 권한, DB 비의존 전송 경로 |
| 2 | DB 저장과 Realtime 전파 분리 | 서버 mutation·Supabase RPC·migration·publisher 연결, Stage 2 보고서 | delta 선행 전파, 저장 후 authoritative snapshot, 저장 실패·CAS 충돌 |
| 3 | 클라이언트 delta·snapshot 상태 적용 | 브라우저 adapter/model, Stage 3 보고서 | delta 즉시 적용, 전체 snapshot 확정, 중복·순서 역전, 재연결 시 DB 자동 조회 부재 |
| 4 | 통합 검증·문서 인계 | 아키텍처 문서, Stage 4 보고서 | 두 세션, 지연·실패·새로고침 시나리오, 전체 검증 |
| 5 | `/r/[roomCode]` 공통 live 경계 통합 | 동적 layout provider, Zustand room snapshot, route·경기 화면 통합, Stage 5 보고서 | setup·탭·경기 route의 단일 구독, room 이탈 cleanup, 내부 route의 DB 재조회 제거 |
| 6 | aggregate snapshot 범위 확장 | `archived` domain·storage·snapshot·Realtime 계약, Stage 6 보고서 | 기존 문서의 기본값 보존, authoritative snapshot의 archived 동기화 |

## 문서 위치 확인

수행계획서의 판단과 동일하게 제품 아키텍처 변경은 `docs/architecture.md`에 반영하고, 내부 작업 산출물은 `mydocs/`에 둔다. 제품 사용자 문서나 별도 공개 API 문서는 추가하지 않는다.

| 파일 | 수행계획서상 선택 위치 | Stage 산출물 경로 | 일치 여부 | 비고 |
|---|---|---|---|---|
| `docs/architecture.md` | `docs/` | `docs/architecture.md` | OK | SOT·Realtime 전송·새로고침 복구 정책 |
| 작업 계획·보고서 | `mydocs/` | `mydocs/plans/`, `mydocs/working/`, `mydocs/report/` | OK | Hyper-Waterfall 내부 산출물 |

## Stage 1 — 저지연 delta·snapshot 이벤트 계약 확정

### 산출물

신규 또는 수정:

- `src/domain/room-events.ts`
- `src/server/data/realtime.ts` 또는 동일 책임의 서버 전용 publisher 모듈
- 관련 `tests/domain/room/` 및 `tests/integration/supabase/` 테스트

보고:

- `mydocs/working/task_128_stage1.md`

### 변경 내용

- 현재 `RoomRealtimeEvent`가 DB commit 이후의 revision delta만 표현하는 구조를 확인하고, provisional delta·authoritative snapshot·rejected 상태를 표현하는 명시적 envelope을 추가한다.
- 모든 이벤트에 mutation 식별자를 두고, provisional에는 `baseRevision`과 typed change를, authoritative snapshot에는 DB가 반환한 실제 `revision`과 전체 mutable room snapshot을, rejected에는 실패 사유와 원래 mutation 식별자를 전달한다.
- 현재 `RoomSnapshot`의 `access`, `shareUrl`, `shareUrls`는 접속자별 값이므로 전체 Broadcast payload에 넣지 않는다. Broadcast snapshot은 모든 접속자에게 공통인 room metadata·members·matches·standings만 담는 canonical mutable snapshot으로 정의하고, 클라이언트는 자신의 access·URL 정보를 보존한 채 mutable 부분만 교체한다.
- 기존 change kind와 strict Zod validation을 유지한다. 전체 room document나 범용 JSON Patch를 새 delta payload로 도입하지 않는다.
- 서버 전용 direct Broadcast publisher를 정의한다. `@supabase/supabase-js`의 HTTP Broadcast 또는 동일한 Realtime REST 계약을 사용하되, `SUPABASE_SECRET_KEY`가 브라우저 bundle로 유출되지 않도록 `server-only` 경계를 둔다.
- private channel의 topic·event·payload와 client subscribe 계약을 대조한다. client insert 권한을 자동으로 열지 않고, 필요한 경우 RLS와 channel authorization을 먼저 검증한다.
- Broadcast Replay가 DB-originated message만 대상으로 한다는 제약을 기록하고, direct event에는 Replay를 복구 수단으로 사용하지 않는다.

### 검증

```powershell
rg -n -S "RoomRealtimeEvent|roomRealtimeEventSchema|realtime\.messages|broadcast\.replay|private" src supabase tests docs/architecture.md
pnpm test -- room-realtime-lifecycle room-realtime-mutations room-events
git diff --check
```

필요한 테스트 이름이 현재 runner와 다르면 먼저 실제 테스트 파일을 확인하고, 실행한 명령과 결과를 Stage 1 보고서에 기록한다.

### 커밋

```text
Task #128 Stage 1: 저지연 delta·snapshot 이벤트 계약 확정
```

소스 변경과 `mydocs/working/task_128_stage1.md`를 같은 커밋에 포함한다.

## Stage 2 — DB 저장과 Realtime 전파 분리

### 산출물

수정:

- `src/server/room-application-service.ts`
- `src/server/room-document-store.ts`
- `src/server/data/supabase.ts`
- `src/app/actions/rooms.ts` 또는 mutation 조합 지점
- `supabase/migrations/{timestamp}_separate_room_realtime_event.sql`
- `supabase/schema.sql` 및 관련 Supabase 계약 테스트
- `src/server/data/realtime.ts`

보고:

- `mydocs/working/task_128_stage2.md`

### 변경 내용

- DB 저장 완료가 최초 direct Broadcast의 선행 조건이 되지 않도록 mutation 요청에서 provisional delta 전송과 DB persistence를 분리한다. DB 저장 성공 후에는 `replace_room_document`가 반환한 저장 결과로 authoritative full snapshot을 만들어 다시 Broadcast한다. 두 작업은 명시적인 결과 관찰 경계를 가지며, 무제어 background fire-and-forget으로 남기지 않는다.
- DB RPC는 `public.rooms` CAS update와 revision 갱신만 책임지도록 정리하고, 경기방 변경을 `realtime.messages`에 insert하는 책임을 제거한다. 기존 migration을 수정하지 않고 새 migration으로 적용한다.
- `RoomDocumentStore.replace`의 transport payload 의존성을 제거하고, server application service가 typed change와 mutation 결과를 publisher에 전달하도록 책임을 분리한다. 저장 결과 row에서 canonical mutable room snapshot을 투영하며, 성공 후 별도 DB 재조회는 하지 않는다.
- CAS 실패 시 해당 provisional mutation을 rejected로 종료하고, 재시도하는 경우 새 mutation 식별자를 사용한다. 저장 성공 시 DB가 반환한 실제 revision과 snapshot을 authoritative event에 넣는다.
- Broadcast 전송 실패와 DB 저장 실패를 서로 다른 오류로 관찰한다. DB SOT 저장을 임의로 rollback하거나 `realtime.messages` 의존성을 다시 추가하지 않는다.
- 기존 `realtime.messages` RLS는 private channel authorization에 필요한 범위를 확인한 뒤 최소 변경만 한다. client가 권위 있는 room change를 직접 insert하는 정책은 만들지 않는다.

### 검증

```powershell
pnpm test -- supabase-schema supabase-migrations realtime-publish room-application-service
pnpm test -- room-realtime-mutations room-live-model
git diff --check
```

지연 주입 테스트를 통해 direct Broadcast가 DB persistence 완료 전에 관찰되는지 확인한다. DB 저장 실패·CAS 충돌·Broadcast 실패를 각각 분리해 검증하고, `realtime.messages` insert가 저장 RPC에 남아 있지 않은지 정적 계약으로 확인한다.

### 커밋

```text
Task #128 Stage 2: DB 저장과 delta·snapshot 전파 경로 분리
```

소스·migration·schema snapshot과 `mydocs/working/task_128_stage2.md`를 같은 커밋에 포함한다.

## Stage 3 — 클라이언트 live 상태·재연결 정책 변경

### 산출물

수정:

- `src/app/r/[roomCode]/_live/supabase-room-realtime.ts`
- `src/app/r/[roomCode]/_live/room-live-model.ts`
- `src/app/r/[roomCode]/_live/room-live-state.ts`
- `src/app/r/[roomCode]/_live/room-live-store.ts`
- `src/app/r/[roomCode]/_live/room-realtime-port.ts`
- 관련 match live adapter와 테스트

보고:

- `mydocs/working/task_128_stage3.md`

### 변경 내용

- direct Broadcast의 provisional delta·authoritative snapshot·rejected 이벤트를 구독하고 mutation 식별자로 origin의 중복 수신을 제거한다.
- provisional delta는 즉시 임시 화면 상태로 적용하고 authoritative full snapshot에서 실제 revision과 전체 mutable 상태를 확정한다. rejected 이벤트는 임시 변경을 제거하거나 이전 상태로 되돌린다.
- authoritative snapshot을 적용할 때 접속자별 `access`, `shareUrl`, `shareUrls`는 현재 클라이언트 값을 보존하고, Broadcast로 받은 공통 mutable room 상태만 교체한다.
- 기존 revision model의 중복·과거 event 무시 규칙은 유지하되, 최종 revision이 없는 provisional event를 별도 pending map으로 관리한다.
- `broadcast.replay` 설정과 Replay 전용 recovery 경로를 제거한다. 채널 재연결 후 DB snapshot을 자동으로 읽지 않는다.
- 초기 Server Component snapshot과 전체 새로고침은 여전히 DB를 읽는 경계로 유지한다. 서버 mutation을 위한 CAS current row 조회는 클라이언트 live recovery 조회와 혼동하지 않는다.
- 연결 종료·재연결에서는 구독 상태만 갱신하고, 누락된 live event의 자동 DB 보정을 수행하지 않는다.

### 검증

```powershell
pnpm test -- room-realtime-lifecycle room-live-model room-realtime-mutations
pnpm test -- room-access-ui room-realtime-lifecycle
git diff --check
```

정적 검증으로 재연결 callback 내부의 room snapshot fetch, `router.refresh`, recovery query가 제거됐는지 확인하고, mock channel에서 중복·순서 역전·rejected rollback을 검증한다.

### 커밋

```text
Task #128 Stage 3: 클라이언트 delta·snapshot 상태와 새로고침 복구 적용
```

소스 변경과 `mydocs/working/task_128_stage3.md`를 같은 커밋에 포함한다.

## Stage 4 — 통합 검증·문서 인계

### 산출물

수정:

- `docs/architecture.md`

보고:

- `mydocs/working/task_128_stage4.md`
- 통합 검증 결과

### 변경 내용

- 현재 문서의 `Server Action -> replace_room_document -> realtime.messages -> client` 흐름을 direct Broadcast와 DB SOT가 분리된 흐름으로 갱신한다.
- 새로고침만 DB snapshot 복구 경계이며, Realtime 재연결에는 자동 DB recovery가 없다는 정책을 문서화한다.
- 두 브라우저 세션에서 입력 즉시 provisional delta 반영, DB 저장 후 authoritative full snapshot 확정, 저장 실패 rejected, 새로고침 snapshot 수렴을 검증한다.
- Task #128의 Next.js 서버 검증은 포트 `10128`만 사용한다. 개발 서버 또는 production 서버를 실행한 경우 HTTP 응답과 종료 결과를 기록한다.

### 검증

```powershell
pnpm test
pnpm lint
pnpm build
pnpm dev -p 10128
pnpm start -p 10128
git diff --check
git status --short
```

`pnpm dev -p 10128`과 `pnpm start -p 10128`은 필요한 경로만 실행하며, 동일 포트가 점유 중이면 다른 포트로 바꾸지 않고 원인을 보고한다. 실제 검증에서는 실행한 서버 종류만 보고서에 기록하고 모든 잔여 프로세스를 종료한다.

### 커밋

```text
Task #128 Stage 4: delta·snapshot Realtime 통합 검증과 아키텍처 문서 정리
```

아키텍처 문서와 `mydocs/working/task_128_stage4.md`를 같은 커밋에 포함한다.

## Stage 5 — `/r/[roomCode]` 공통 live 경계 통합

### 산출물

수정:

- `src/app/r/[roomCode]/layout.tsx`
- `src/app/r/[roomCode]/_live/room-live-provider.tsx`
- `src/app/r/[roomCode]/_live/room-live-state.ts`
- `src/app/r/[roomCode]/_room/*`
- `src/app/r/[roomCode]/m/[matchIndex]/*`
- `src/app/r/[roomCode]/[tab]/page.tsx`
- `src/app/r/[roomCode]/[...roomRest]/page.tsx`
- `docs/architecture.md`
- 관련 client boundary·room access 회귀 테스트

보고:

- `mydocs/working/task_128_stage5.md`

### 변경 내용

- `/r/[roomCode]/layout.tsx`가 방의 초기 DB snapshot을 읽고 모든 하위 route를 `RoomRealtimeProvider`로 감싼다. setup phase를 포함해 `/r/[roomCode]` 내부에서는 항상 Realtime이 활성화된다.
- provider가 roomCode별 Zustand store와 단일 Realtime 구독을 소유하며, 다른 roomCode 또는 `/r` 바깥으로 이동할 때 provider unmount·cleanup으로 구독을 취소한다.
- 현황·탭·경기 입력 route는 layout의 provider snapshot을 사용하고 내부 route 진입마다 `loadRoomSnapshot`을 호출하지 않는다. 경기 입력 화면의 별도 Realtime 구독과 match-local live state를 제거한다.
- 공식 아키텍처 문서에 공통 layout/provider 경계와 전체 snapshot의 Zustand 보관 정책을 기록한다.

### 검증

```powershell
corepack pnpm lint
node_modules/.bin/tsc.CMD --noEmit
corepack pnpm test
corepack pnpm build
git diff --check
```

정적 client boundary·room access 테스트로 하나의 provider 구독과 경기 route의 DB/구독 제거를 검증한다. Next.js production build로 layout/provider의 server/client module 경계를 확인한다.

### 커밋

```text
Task #128 Stage 5: /r room 공통 Realtime 경계와 Zustand snapshot 통합
```

소스·아키텍처 문서와 `mydocs/working/task_128_stage5.md`를 같은 커밋에 포함한다.

## Stage 6 — aggregate snapshot 범위 확장

### 산출물

수정:

- `src/domain/room-types.ts`
- `src/domain/room-document.ts`
- `src/domain/room-document-codec.ts`
- `src/domain/room-events.ts`
- `src/server/room-snapshot-projector.ts`
- `src/server/room-application-service.ts`
- `src/app/r/[roomCode]/_live/room-live-model.ts`
- `tests/domain/room/room-document.test.ts`
- `tests/domain/room/room-events.test.ts`
- `tests/domain/room/room-live-model.test.ts`
- `tests/domain/match/match-score-sync-model.test.ts`
- `docs/architecture.md`

보고:

- `mydocs/working/task_128_stage6.md`

### 변경 내용

- `RoomSnapshot.room`과 canonical `RoomDocument.room`에 전역 방 상태인 `archived`를 포함한다.
- 기존 v1/v2/v3 저장 문서가 `archived` 없이도 읽히도록 `false`를 기본값으로 보정하고, 최신 저장 시 JSONB settings에 canonical 값을 기록한다.
- authoritative Realtime snapshot schema와 client merge model에 `archived`를 포함해 DB SOT의 archive 상태를 모든 연결 client의 Zustand snapshot으로 전파한다.
- 현재 archive mutation/API/UI는 추가하지 않는다. 이 Stage는 이후 archive 동작이 사용할 aggregate 상태·전송 범위를 먼저 확정한다.

### 검증

```powershell
corepack pnpm lint
node_modules/.bin/tsc.CMD --noEmit
corepack pnpm test
corepack pnpm build
git diff --check
```

저장 codec의 구버전 기본값 보정, Realtime strict schema의 `archived` 전달, authoritative merge의 상태 반영을 단위 테스트로 확인한다.

### 커밋

```text
Task #128 Stage 6: aggregate snapshot에 archived 상태 포함
```

소스·아키텍처 문서와 `mydocs/working/task_128_stage6.md`를 같은 커밋에 포함한다.

## 공통 검증·커밋 규칙

- 각 Stage 검증이 실패하면 단계 보고서와 커밋을 만들지 않고 실패 원인과 회복 방향을 확인한다.
- 각 Stage의 소스 변경과 해당 단계 보고서는 하나의 커밋으로 묶는다.
- 각 Stage 시작 전 이전 단계 커밋·작업 트리·승인 상태를 확인한다.
- Issue #128의 Next.js 검증 포트는 항상 `10128`이며, Supabase API·DB 포트는 별도 로컬 Supabase 규칙을 따른다.
- 기존 다른 task worktree, 브랜치, stash와 무관한 변경은 되돌리거나 이동하지 않는다.
- 최종 Stage 후 `git status --short`가 clean인지 확인하고, 실제 실행하지 않은 검증은 성공으로 보고하지 않는다.

## 위험과 대응

- **authoritative snapshot payload 크기**: 매 mutation마다 전체 mutable room snapshot을 보내므로 대형 대진·점수판에서 Broadcast 비용이 증가할 수 있다. 이번 task에서는 정합성과 구현 단순성을 우선하고 payload 크기·전송 지연을 측정해 후속 최적화 대상으로 기록한다.
- **접속자별 정보 노출**: `RoomSnapshot` 전체를 그대로 Broadcast하면 access mode와 share URL이 다른 사용자에게 전달될 수 있다. canonical mutable snapshot을 별도 schema로 두고 클라이언트별 access·URL 필드는 전송·교체 대상에서 제외한다.

## 커밋 순서

- 구현계획서: `Task #128: 구현 계획서 작성`
- Stage 1: `Task #128 Stage 1: 저지연 delta·snapshot 이벤트 계약 확정`
- Stage 2: `Task #128 Stage 2: DB 저장과 delta·snapshot 전파 경로 분리`
- Stage 3: `Task #128 Stage 3: 클라이언트 delta·snapshot 상태와 새로고침 복구 적용`
- Stage 4: `Task #128 Stage 4: delta·snapshot Realtime 통합 검증과 아키텍처 문서 정리`
- Stage 5: `Task #128 Stage 5: /r room 공통 Realtime 경계와 Zustand snapshot 통합`
- Stage 6: `Task #128 Stage 6: aggregate snapshot에 archived 상태 포함`

## 단계 의존성

- Stage 1은 구현계획서 승인 후에만 이벤트 schema와 publisher 경계에 들어간다.
- Stage 2는 Stage 1의 계약·publisher 커밋과 보고서 승인 후에만 DB RPC·migration을 변경한다.
- Stage 3은 Stage 2의 저장·전송 경계가 확정되고 승인된 후에만 브라우저 상태 모델과 재연결 정책을 변경한다.
- Stage 4는 Stage 3의 클라이언트 처리와 회귀 테스트가 승인된 후에만 공식 아키텍처 문서와 통합 검증을 수행한다.
- Stage 5는 Stage 4의 최종 보고 이후 추가 승인된 `/r` 공통 경계 변경을 구현한다.
- Stage 6은 Stage 5의 공통 store 경계가 확정된 후 aggregate snapshot 계약을 확장한다.
- Stage 6 보고서 승인 후 `task-final-report` 절차로 최종 보고·PR을 갱신한다.

## 승인 요청 사항

- 6개 Stage를 위 순서로 진행하고, 각 Stage의 소스 변경과 완료보고서를 하나의 커밋으로 묶는 절차를 승인해 주십시오.
- provisional delta·authoritative full snapshot·rejected 이벤트 envelope과 mutation 식별자·base revision을 도입하는 구체화 방향을 승인해 주십시오.
- DB RPC에서 `realtime.messages` insert를 제거하고 direct Broadcast publisher를 서버 전용 경계로 두는 범위를 승인해 주십시오.
- Realtime Replay와 재연결 자동 DB recovery를 제거하고 전체 새로고침만 DB snapshot 복구 경계로 두는 클라이언트 변경을 승인해 주십시오.
- Stage 4·5·6의 통합 검증에서 Issue #128의 계산 포트 `10128`을 사용하고, 실행한 서버를 종료하는 검증 절차를 승인해 주십시오.

승인되면 Stage 1 구현과 검증부터 시작한다.
