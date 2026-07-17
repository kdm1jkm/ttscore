# Task #42 DB SOT 기반 전체 증분 Realtime 조사

## 조사 목적

TTScore의 모든 경기방 공유 mutation을 변경분만으로 Realtime 배포하면서 DB를 유일한 SOT로 유지할 계약을 확정한다. 세부점수는 정상 연결 상태에서 전체 snapshot 재조회나 RSC refresh 없이 다음 클라이언트 렌더에 반영하고, 일반 변경도 같은 증분 스트림을 사용한다.

이 문서는 Task #42 Stage 1의 기술 근거다. Stage 2의 서버·DB 발행 계약과 Stage 3의 클라이언트 적용·복구 계약은 이 문서에 고정한 event matrix와 파일 목록을 입력으로 사용한다.

## 확인 환경

| 항목 | 값 |
|---|---|
| 조사일 | 2026-07-16 |
| Next.js | 16.2.10 |
| React | 19.2.4 |
| `@supabase/supabase-js` | 2.110.2 |
| Node.js | 24.18.0 |
| 로컬 Supabase DB | `supabase/postgres:17.6.1.136` |
| 로컬 Realtime | `supabase/realtime:v2.102.3` |
| 브라우저 측정 | 동일 PC의 인앱 브라우저 2개 탭, 로컬 Next.js dev + 격리 Compose |

Windows 예약 포트 범위에 기본 DB 포트 `54322`가 포함되어 측정용 `.env.local`에서만 `55432`로 바꿨다. 이 파일은 gitignore 대상이며 저장소 파일은 변경하지 않았다. 기존 `ttscore-supabase` DB 볼륨은 비밀번호 불일치가 확인돼 삭제하지 않고 보존했으며, 측정은 별도 Compose 프로젝트 `ttscore-task42`와 전용 볼륨에서 수행한 뒤 전부 제거했다.

## 근거 문서

### Next.js 16.2.10 로컬 문서

- `node_modules/next/dist/docs/01-app/02-guides/server-actions.md`
  - 클라이언트의 Server Action은 순차 dispatch된다.
  - Server Action에서 `revalidatePath` 또는 `refresh`를 호출하면 같은 HTTP 응답에 새 RSC payload가 포함된다.
  - action 반환값은 클라이언트에 직렬화되므로 필요한 최소 데이터만 반환해야 한다.
- `node_modules/next/dist/docs/01-app/03-api-reference/04-functions/revalidatePath.md`
  - Server Function의 `revalidatePath`는 보고 있는 경로의 UI를 즉시 갱신한다.
  - 이는 캐시 무효화·RSC 갱신 수단이며 Realtime 증분 상태 적용 수단이 아니다.
- `node_modules/next/dist/docs/01-app/01-getting-started/05-server-and-client-components.md`
  - 브라우저 상태와 lifecycle은 Client Component 책임이다.
  - 서버 비밀값과 관리자 클라이언트는 `server-only` 경계에 유지해야 한다.

판단: 정상 Realtime event 처리에서 `revalidatePath`와 `router.refresh()`를 사용하면 Server Action 순차 dispatch와 RSC 재렌더 비용이 점수 입력 경로에 합쳐진다. 이 API는 초기 진입이 아니라면 revision 누락·재연결·저장 실패 recovery에만 사용한다.

### Supabase 공식 문서

- [Broadcast](https://supabase.com/docs/guides/realtime/broadcast)
  - Broadcast는 client library, REST 또는 Database에서 저지연 메시지를 보낼 수 있다.
  - Database의 `realtime.send()`는 `realtime.messages`에 기록하고 WAL을 통해 연결된 클라이언트로 전달한다.
  - DB Broadcast는 기본 private이며 client channel의 private 설정과 일치해야 한다.
  - DB Broadcast 메시지는 약 3일 보관되므로 payload에 비밀값·인증 정보·불필요한 개인정보를 넣지 않아야 한다.
  - JavaScript 2.107.0 이상은 별도 channel join 없이 REST로 보내는 `httpSend()`도 제공한다.
- [Subscribing to Database Changes](https://supabase.com/docs/guides/realtime/subscribing-to-database-changes)
  - Supabase는 확장성과 보안 측면에서 Postgres Changes보다 Broadcast를 권장한다.
  - `realtime.broadcast_changes()` trigger는 NEW·OLD record를 포함하는 DB 변경 형식에 적합하다.
- [Realtime Authorization](https://supabase.com/docs/guides/realtime/authorization)
  - `realtime.messages`의 `select` policy는 Broadcast 수신, `insert` policy는 client 발행 권한을 제어한다.
  - private channel은 `config.private: true`와 인증 JWT가 필요하다.
  - 정책은 channel join 시 평가·캐시되며 복잡한 RLS는 연결 지연을 늘릴 수 있다.
  - private channel 강제에는 운영 프로젝트의 `Allow public access` 비활성화가 필요하다.
- 설치된 `@supabase/realtime-js` 2.110.2 소스
  - subscribe 상태는 `SUBSCRIBED`, `TIMED_OUT`, `CLOSED`, `CHANNEL_ERROR`다.
  - `removeChannel()`은 unsubscribe 성공 뒤 channel을 teardown하며 결과는 `ok`, `timed out`, `error` 계열이다.

## Stage 1 이전 구조와 문제

현재 서버 흐름은 다음과 같다.

```text
Server Action
  -> RoomApplicationService CAS 저장
  -> room-mutation-publisher
  -> 새 server Realtime channel 생성
  -> channel subscribe 대기
  -> room:score-changed 또는 room:document-changed send
  -> revalidatePath(/r/{roomCode})
  -> channel remove
```

현재 클라이언트는 세부점수 event만 draft에 직접 적용한다. 일반 변경은 `room:document-changed`를 받으면 `router.refresh()`로 전체 snapshot을 다시 읽는다. 점수도 `draft`와 `clear` 또는 `final` 사이 상태가 바뀌면 `refreshRoom`을 통해 RSC refresh를 수행한다.

문제는 다음과 같다.

- DB commit과 application Broadcast 사이에 process 종료·네트워크 실패 창이 있어 저장은 성공했지만 event가 없을 수 있다.
- 일반 변경 payload에 authoritative delta가 없어 정상 경로도 전체 DB·RSC 재조회에 의존한다.
- 점수 입력마다 Server Action, 별도 rate-limit RPC, CAS RPC, Broadcast channel join과 조건부 RSC refresh가 직렬 경로에 놓인다.
- 점수 event가 부분 상태만 바꾸면서 전역 revision을 올리므로 일반 event와 순서가 바뀌면 누락을 판정하기 어렵다.
- `supabase-room-realtime.ts`는 첫 `SUBSCRIBED`도 reconnect로 취급해 처음부터 refresh한다.
- 비동기 anonymous sign-in 중 unmount와 channel 생성이 경쟁할 수 있으며 cleanup 완료 결과를 확인하지 않는다.

## 기준 측정

### 측정 방법

세 가지 구간을 분리했다.

1. 현재 UI end-to-end 상한
   - 한 탭의 경기 입력 화면에서 테스트A 점수를 `0 ↔ 1`로 50회 전환했다.
   - 다른 탭 현황표의 해당 경기 DOM이 `- ↔ 1-0`으로 바뀔 때까지 측정했다.
   - `0 ↔ 1`은 현재 코드의 `clear ↔ draft` 상태 전환과 조건부 RSC refresh까지 포함하므로 전체 증분화가 필요한 최악 경로를 드러낸다.
2. 현재 application publisher의 commit 이후 구간
   - `replace_room_document`가 반환한 `updated_at`부터 private subscriber callback까지 50회 측정했다.
   - 현재 코드와 같이 매 회 server channel 생성·subscribe·send·remove를 수행했다.
3. 원자적 DB-origin 후보
   - 격리 DB의 임시 RPC 안에서 CAS update와 `realtime.send()`를 같은 transaction으로 실행했다.
   - DB `updated_at`부터 private subscriber callback까지 50회 측정했다.

브라우저 수치는 사용자 입력 dispatch와 테스트 제어 overhead를 포함한 end-to-end 상한이며 production SLA 측정값은 아니다. DB 기준 두 수치는 동일 PC·동일 격리 Compose에서 발행 방식 비교를 위한 상대값이다.

### 결과

| 경로 | 표본 | 최소 | p50 | p95 | 최대 | 평균 | 500ms 초과 |
|---|---:|---:|---:|---:|---:|---:|---:|
| 현재 UI 클릭 → 다른 탭 DOM | 50 | 285ms | 448ms | 3,291ms | 8,630ms | 1,729ms | 25 |
| 현재 CAS commit → application Broadcast 수신 | 50 | 8ms | 10ms | 12ms | 15ms | 10ms | 0 |
| CAS + `realtime.send()` transaction → 수신 | 50 | 2ms | 2ms | 3ms | 4ms | 2ms | 0 |

현재 UI 경로에서는 1초 초과 23건, 3초 초과 21건이 나왔다. 개발 서버 로그도 반복 점수 변경 중 대부분의 RSC GET은 30~80ms였지만 264ms, 644ms, 2.2초 outlier를 보였다. Realtime 전송 자체는 p95 12ms이므로 장꼬리의 주원인은 Realtime 망이 아니라 Server Action 순차 처리와 `revalidatePath`/`router.refresh()`가 만드는 RSC 경로 및 입력 actionability 대기다.

원자적 DB-origin 후보는 전송 지연도 더 작았지만 핵심 장점은 7~9ms 차이가 아니라 CAS update와 event insert가 같은 transaction에 묶여 post-commit 발행 실패 창을 없애는 것이다.

## 발행 방식 비교와 결정

| 후보 | commit 원자성 | 정상 발행 지연 | payload | serverless 적합성 | 결정 |
|---|---|---|---|---|---|
| 현재 application WebSocket publisher | DB commit 뒤 별도 send라 실패 창 존재 | 전송 자체는 빠르나 channel join·수명주기 필요 | typed delta 가능 | request마다 channel 관리 필요 | 제외 |
| application `channel.httpSend()` | DB commit 뒤 별도 HTTP라 실패 창 존재 | join 제거 가능 | typed delta 가능 | 단순하지만 원자성 해결 못함 | 제외 |
| table trigger + `realtime.broadcast_changes()` | DB transaction과 결합 | 낮음 | 전체 rooms NEW·OLD JSONB 포함 | 좋음 | 전체 문서 전송이라 제외 |
| CAS RPC 내부 strict `realtime.messages` insert | update와 message insert가 한 transaction | DB-origin 후보 p95 3ms 기준 | 최소 typed delta | 별도 server socket 없음 | 선택 |

Stage 2는 기존 `replace_room_document` RPC를 PL/pgSQL commit 함수로 확장한다.

```text
validated RoomDocument + typed change
  -> replace_room_document(room id, room code, expected revision, data, change)
  -> CAS update 성공
  -> DB가 새 revision 확정
  -> realtime.messages에 private Broadcast row strict insert
  -> transaction commit
  -> private subscribers receive
```

CAS update가 0행이면 message를 insert하지 않는다. `changed: false`, 입력 검증 실패와 CAS 최종 실패도 event를 만들지 않는다. DB message는 전달·짧은 replay용이며 room 상태 SOT는 계속 `public.rooms.data`와 `revision`이다.

Stage 2 구현 중 설치된 Realtime 버전의 `realtime.send()`가 내부 insert 예외를 호출자에게 다시 던지지 않는 동작을 확인했다. 이 함수로는 message 저장 실패 시 rooms update까지 확실히 rollback한다는 계약을 증명할 수 없으므로, 최종 RPC는 `security definer`, `search_path = pg_catalog, pg_temp` 경계에서 `realtime.messages`에 직접 strict insert한다. 함수 execute 권한은 `service_role`만 가지며 topic 불일치와 message insert 실패는 transaction 전체를 실패시킨다.

## Event envelope

채널 topic과 event 이름을 각각 `room:{realtimeKey}`, `room:changed` 하나로 통일한다. Task #36의 편집·읽기 전용 access code가 합쳐진 뒤에는 두 URL이 공통 DB room UUID를 `realtimeKey`로 사용한다. 하위 호환을 위해 envelope 필드명은 `roomCode`를 유지하지만 값은 공개 access code가 아니라 이 공통 key다.

```ts
type RoomRealtimeEvent = {
  roomCode: string;
  revision: number;
  change: RoomRealtimeChange;
};
```

`RoomRealtimeChange`는 Zod discriminated union으로 정의하고 송신 전에 내부 값, 수신 뒤 외부 payload를 모두 검증한다. 범용 JSON Patch와 전체 room document는 허용하지 않는다.

### Change kind

| kind | 최소 payload | 적용 대상 |
|---|---|---|
| `member.added` | 저장 후 `member` | `snapshot.members` 끝에 추가 |
| `member.removed` | `memberId` | 해당 member 제거 |
| `members.reordered` | 저장 후 `memberIds` 순서 | 기존 member 객체 재정렬 |
| `member.skill-updated` | `memberId`, 저장 후 `skillLevel` | 해당 member 교체 |
| `room.match-format-updated` | `matchFormat`, `scoringRule` | room 설정 patch |
| `room.handicap-updated` | `enabled`, `formula`, `maxHandicap` | room 설정 patch |
| `room.detailed-score-updated` | `detailedScoreEnabled` | room 설정 patch |
| `schedule.generated` | 저장 후 `matches`, `phase: league` | matches 생성, room phase/status 갱신, standings 초기화 |
| `match.updated` | 저장 후 변경된 단일 `match` | match 교체, draft map·standings 재계산 |
| `room.completed` | `phase: completed` | room phase/status/isCompleted 갱신 |

event의 member와 match는 `RoomDocument`의 camelCase 저장 shape를 사용한다. `schedule.generated`는 새로 생긴 matches 전체가 변경분이므로 배열을 허용하지만 기존 room 전체는 포함하지 않는다. `match.updated`는 한 match aggregate만 완전히 교체해 draft·final·clear를 하나의 authoritative 계약으로 처리한다.

## Mutation-event 매트릭스

| No | mutation | DB 변경 | change kind | authoritative delta | 클라이언트·파생 상태 | 핵심 검증 |
|---:|---|---|---|---|---|---|
| 1 | `addMember` | `members` append | `member.added` | clamp된 skill과 생성 UUID를 포함한 저장 member | member append | 요청값이 아닌 저장 member, 1 event |
| 2 | `deleteMember` | `members` remove | `member.removed` | 삭제된 `memberId` | member remove | 없는 member 실패 시 미발행 |
| 3 | `moveMember` | `members` order | `members.reordered` | 저장 후 member id 순서 | 기존 객체 reorder | 경계 이동 `changed:false` 미발행 |
| 4 | `shuffleMembers` | `members` order | `members.reordered` | 저장 후 member id 순서 | 기존 객체 reorder | CAS retry에도 최종 순서 1 event |
| 5 | `updateMemberSkillLevel` | member `skillLevel` | `member.skill-updated` | clamp된 저장 skill | member patch | clamp 결과와 payload 일치 |
| 6 | `updateRoomMatchFormat` | `matchFormat`, `scoringRule` | `room.match-format-updated` | 저장 format·rule | room patch | schedule 존재 시 미발행 |
| 7 | `updateRoomHandicapSettings` | `handicap` | `room.handicap-updated` | normalize된 저장 settings | flattened room patch | normalize 결과 일치 |
| 8 | `updateRoomDetailedScoreSetting` | `detailedScoreEnabled` | `room.detailed-score-updated` | 저장 boolean | room patch | schedule 존재 시 미발행 |
| 9 | `generateSchedule` | `matches`, `phase` | `schedule.generated` | 생성된 저장 match 배열, `league` | match snapshot 변환, status·standings 초기화 | 모든 ID·순서·phase 일치 |
| 10 | `saveMatchDraft` | 한 match의 draft/status/sets | `match.updated` | 저장 후 단일 match | match·draft map 교체, standings 재계산 | draft/final/clear 모두 저장 state 사용 |
| 11 | `changeMatchDraftScore` | 한 match의 draft/status/sets | `match.updated` | 저장 후 단일 match | 즉시 점수·상태·standings 반영 | 점수 clamp·handicap·final 일치 |
| 12 | `selectMatchSetWinner` | 한 match의 draft/status/sets | `match.updated` | 저장 후 단일 match | 즉시 세트·상태·standings 반영 | winner-only final/clear 일치 |
| 13 | `completeRoom` | `room.phase` | `room.completed` | `completed` | status·isCompleted 갱신 | 이미 완료된 방 실패 시 미발행 |

`createRoom`은 생성 전에 구독할 room topic이 없고 redirect로 새 snapshot을 읽으므로 증분 event 대상에서 제외한다.

## Revision·순서·복구 계약

- DB가 room별 revision을 commit마다 정확히 1 증가시키고 같은 transaction의 event에 새 revision을 넣는다.
- `event.revision <= appliedRevision`은 중복·과거 event로 무시한다.
- `event.revision === appliedRevision + 1`만 즉시 적용한다.
- 미래 revision이 먼저 오면 pending map에 보관하고 recovery를 즉시 시작한다. 인위적인 순서 대기 timer는 두지 않는다.
- recovery snapshot revision 이하 pending event는 버리고, 그보다 큰 연속 event를 이어 적용한다.
- snapshot 이후에도 revision 공백이 남으면 한 번만 coalesce된 recovery를 다시 요청한다.
- 초기 channel `SUBSCRIBED`는 recovery 사유가 아니다. `CHANNEL_ERROR` 또는 연결 상실 뒤 재구독한 `SUBSCRIBED`만 DB recovery를 시작한다.
- 정상 연결의 일반 event와 점수 event는 `router.refresh()`를 호출하지 않는다.
- DB recovery는 초기 Server Component load, revision 공백, 재연결과 저장 실패에만 사용한다.

## 보안 계약

- 원자적 `replace_room_document` RPC execute 권한은 `service_role`만 가진다.
- browser는 publishable key와 anonymous authenticated JWT만 사용한다.
- `realtime.messages`에는 authenticated role의 `select` policy만 두고 `insert` policy는 만들지 않는다.
- policy는 `realtime.topic() like 'room:%'`와 `realtime.messages.extension = 'broadcast'`를 모두 확인한다.
- 운영 Supabase Realtime 설정에서 public channel 허용을 비활성화했는지 Stage 4 수동 검증에 포함한다.
- DB Broadcast 보관 기간을 고려해 payload에서 room 비밀번호, 세션, JWT, secret key, IP, 요청 header와 전체 JSONB를 금지한다.
- browser 수신 payload는 `roomRealtimeEventSchema.safeParse` 성공 시에만 reducer로 전달한다.
- 서버 오류 로그는 roomCode, revision, change kind와 상태만 기록하고 payload·token·secret은 기록하지 않는다.

## Stage 2 정확한 변경 목록

신규:

- `tests/room-events.test.ts`
- `tests/room-realtime-mutations.test.ts`

수정:

- `src/domain/room-document.ts` — event가 재사용할 member·match·settings schema export
- `src/domain/room-events.ts` — envelope·10개 change kind Zod schema와 타입
- `src/server/room-document-store.ts` — CAS data와 typed change를 한 commit으로 전달하는 port
- `src/server/room-application-service.ts` — 13개 mutation의 저장 후 authoritative change 생성
- `src/server/rooms.ts` — 변경된 application result·event 타입 export 정리
- `src/server/data/supabase.ts` — roomCode·change를 확장 RPC에 전달
- `src/app/actions/room-action-mutators.ts` — application post-commit publisher와 `revalidatePath` 제거, 오류·rate-limit wrapper 유지
- `src/app/actions/rooms.ts` — 변경된 mutation 반환 계약 연결
- `supabase/schema.sql` — `replace_room_document` CAS update + private `realtime.messages` strict insert 원자화, broadcast select-only RLS 강화
- `scripts/verify-local-supabase.mjs` — DB-origin private 수신, client 발행 거부, revision·payload 검증
- `tests/room-application-service.test.ts` — commit change와 CAS retry 검증
- `tests/realtime-publish.test.ts` — DB RPC의 update 후 send·미변경 미발행 계약으로 교체
- `tests/supabase-schema.test.ts` — RPC 권한과 select-only broadcast policy 검증
- `tests/architecture-boundaries.test.ts` — 삭제·신규 서버 경계 반영이 필요한 경우 최소 보정

삭제:

- `src/server/room-mutation-publisher.ts`
- `src/server/data/realtime.ts`
- `tests/room-mutation-publisher.test.ts`

Stage 2에서는 클라이언트 reducer와 구독 UI를 바꾸지 않는다. 서버가 새 `room:changed`를 발행하더라도 기존 client가 소비하지 못하는 기간은 같은 branch의 단계 경계이며 배포하지 않는다.

## Stage 3 정확한 변경 목록

신규:

- `tests/room-realtime-lifecycle.test.ts`

수정:

- `src/app/r/[roomCode]/room-realtime-port.ts` — 단일 `onEvent`, recovery lifecycle 계약
- `src/app/r/[roomCode]/supabase-room-realtime.ts` — runtime parse, 첫 구독·재연결 구분, auth/unmount cleanup
- `src/app/r/[roomCode]/room-live-model.ts` — 10개 change kind의 immutable 적용과 revision/pending/recovery 결정
- `src/app/r/[roomCode]/room-live-store.ts` — event queue, snapshot 교체와 recovery 상태 연결
- `src/app/r/[roomCode]/room-live-state.ts` — 정상 event 즉시 적용, gap·reconnect recovery coalescing
- `src/app/r/[roomCode]/room-client.tsx` — recovery 함수 명명과 정상 refresh 제거
- `src/app/r/[roomCode]/room-match-utils.ts` — document match delta를 view snapshot으로 바꾸는 순수 helper가 필요한 경우 추가
- `src/app/r/[roomCode]/m/[matchIndex]/match-score-port.ts`
- `src/app/r/[roomCode]/m/[matchIndex]/match-score-adapter.ts`
- `src/app/r/[roomCode]/m/[matchIndex]/use-match-score-sync.ts`
- `src/app/r/[roomCode]/m/[matchIndex]/winner-only-match-input.tsx`
- `src/app/r/[roomCode]/m/[matchIndex]/match-input-client.tsx`
- `tests/room-live-model.test.ts`
- `tests/match-score-sync-model.test.ts`
- `tests/architecture-boundaries.test.ts` — 신규 client graph 경계가 필요한 경우 최소 보정

새 `room-live-reducer.ts`는 만들지 않고 기존 순수 `room-live-model.ts`를 event reducer 진실 원천으로 확장한다. standings는 기존 `room-standings`·`tournament` 순수 계산을 재사용한다.

## Stage 2·3 검증 초점

- 13개 mutation의 `changed:true` commit이 정확히 한 event를 만들고 실패·무변경은 만들지 않는다.
- CAS retry가 발생해도 event는 성공한 최종 document와 revision만 반영한다.
- DB update와 strict Broadcast insert가 같은 RPC transaction에 있고 rollback·CAS miss에서 message가 없다.
- private subscriber는 받고 anonymous client publisher는 보내지 못한다.
- 모든 change kind가 정상 경로에서 추가 fetch 없이 snapshot에 적용된다.
- 점수 `match.updated`는 draft·clear·final 상태를 별도 RSC refresh 없이 반영한다.
- 중복·과거 event는 무시하고 gap·reconnect만 DB recovery를 일으킨다.
- 첫 subscribe, auth 중 unmount, 반복 subscribe/unsubscribe에서 channel leak이 없다.
- Stage 4에서 동일 50회 UI 측정을 반복하고 p95 250ms·최대 500ms 기준과 비교한다.

## 최종 구현과 Stage 4 수용 검증

### 구현된 정상·복구 경계

- 13개 mutation은 저장된 값으로 10개 typed change를 만들고, 성공한 CAS revision과 함께 한 transaction에서 Broadcast row를 기록한다.
- 서버 request마다 Realtime WebSocket을 생성하던 publisher와 정상 mutation의 `revalidatePath`를 제거했다.
- 방 화면, 세부점수 화면, 승자 전용 화면은 같은 revision sequencer를 사용한다. 정상 event는 immutable delta로 즉시 반영하고 standings를 다시 계산한다.
- 첫 구독은 recovery 사유로 보지 않는다. 실제 channel 오류 뒤 재구독, revision gap, 저장 실패만 coalesce된 `router.refresh()`를 호출한다.
- Server snapshot과 hydration·구독 사이의 짧은 공백은 최근 5분·최대 25개 private replay로 보완한다. replay 중복은 revision으로 제거한다.

### 두 세션 수용 결과

2026-07-17에 동일 PC의 인앱 브라우저 두 탭, 로컬 Next.js dev, 별도 Compose 프로젝트 `ttscore-task42-stage4`로 검증했다. 기존 로컬 Supabase 볼륨은 건드리지 않았고 검증 후 전용 컨테이너·네트워크·볼륨과 개발 서버를 모두 종료했다.

| 범주 | 결과 |
|---|---|
| 설정 mutation | 참가자 추가·삭제·이동·섞기·실력 변경, 경기 방식·핸디캡·세부점수 설정이 다른 탭에 delta로 반영됨 |
| 진행 mutation | 대진 생성, 세부점수 draft·clear·final, 승자 전용 결과 선택·교체, 경기방 완료가 다른 탭에 반영됨 |
| DB SOT 대조 | 브라우저 결과와 `public.rooms`의 설정·member 순서·match draft/final·phase·revision이 일치함 |
| 원자 발행 | 생성 직후 revision을 제외하면 두 검증 방 모두 room revision 증가 수와 Broadcast message 수가 1:1이었음 |
| 정상 경로 | 세부점수 50회 동안 최초 화면 진입 외 RSC GET이 없고 mutation POST와 delta 적용만 발생함 |
| 동시 입력 | 같은 match에 두 탭이 동시에 +1을 보내도 CAS retry 뒤 두 화면과 DB가 4:0으로 수렴함 |
| 단절·복구 | Realtime 컨테이너 중단 중 DB에 저장한 5:0이 재시작 후 두 화면에 복구됨 |
| replay·이동 | 새로고침 때 최근 replay가 중복 적용되지 않았고 상태·경기 화면 이동 뒤 DB snapshot과 일치함 |
| 순서 방어 | 자동 테스트에서 미래 revision 선도착, 뒤늦은 연속 revision, 중복·과거 event, snapshot recovery를 검증함 |

### 세부점수 50회 지연

Stage 1과 같은 M1 점수 `0 ↔ 1` 전환을 50회 반복했다. 각 표본은 같은 transaction의 `realtime.messages.inserted_at`을 DB 기준 시각으로 삼고 다른 탭 현황표 M1 DOM의 `1-0 ↔ -` 전환을 직접 관찰했다. `inserted_at`은 transaction 안에서 commit보다 먼저 정해지므로 아래 수치는 실제 commit 완료→DOM보다 보수적인 상한이다. nearest-rank 방식으로 percentile을 계산했다.

| 경로 | 표본 | 최소 | p50 | p95 | 최대 | 평균 | 250ms 초과 | 500ms 초과 |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| Stage 1 이전 UI 클릭 → 다른 탭 DOM | 50 | 285ms | 448ms | 3,291ms | 8,630ms | 1,729ms | 50 | 25 |
| Stage 4 DB 기준 시각 → 다른 탭 DOM | 50 | 13ms | 200ms | 227ms | 230ms | 194ms | 0 | 0 |

Stage 4 결과는 잠정 목표 p95 250ms 이하·최대 500ms 이하를 모두 만족했다. 사용자 입력 클릭부터 다른 탭 DOM까지의 같은 표본도 275~297ms였으며, 이전 1초 이상 장꼬리와 달리 모든 변경이 다음 수백 ms 이내에 안정적으로 보였다.

## 결론

Stage 2 발행 방식은 기존 application publisher가 아니라 `replace_room_document` RPC 내부의 private `realtime.messages` strict insert로 확정했다. DB commit과 event insert를 원자화하고 전체 JSONB 대신 10개 typed delta change kind만 보낸다.

Stage 3은 하나의 room revision stream을 모든 화면이 소비하게 하고 정상 경로의 `revalidatePath`·`router.refresh()`를 제거했다. DB는 초기 load와 gap·reconnect·실패 recovery에서만 읽는다. Stage 4의 두 세션·장애·50회 성능 검증까지 통과해 사용자가 승인한 “세부점수는 진짜 실시간, 나머지도 변경 사항만 모두 Realtime, SOT는 DB”를 만족한다.
