# 수행계획서 — 실시간 경기방 동시 수정과 Realtime 장애 복구 결함 수정

GitHub Issue: [#200](https://github.com/kdm1jkm/ttscore/issues/200)

## 목적

경기방의 동시 점수 입력, optimistic 화면, Supabase private Broadcast와 DB snapshot 복구가 하나의 revision 계약으로 일관되게 동작하도록 확인된 결함을 수정한다.

Postgres room row와 revision을 최종 진실 원천으로 유지하고 Realtime은 bounded 저지연 전송 경로로 한정한다. 전송·인증·구독이 실패하거나 응답하지 않아도 DB 저장과 화면 복구가 무기한 멈추지 않으며, 모든 경기 입력 화면은 저장된 canonical 결과를 즉시 보여 주도록 한다.

## 배경

Task #128은 Room mutation을 `provisional`·`authoritative`·`rejected` event와 CAS 저장으로 분리했고, Task #136은 anonymous Auth와 private channel 운영 경계를 복구했다. Task #179는 foreground polling과 bounded 재구독을 추가했다. Task #198은 Event·Competition의 모든 `SUBSCRIBED`에서 DB-backed refresh를 실행해 초기 조회·구독 및 disconnect 공백을 닫았다.

Issue #200 조사에서는 현재 Room 경로에 다음 실제 결함이 확인됐다.

- 상세 점수의 client mutation ID가 CAS retry 전체에서 재사용되지만 첫 conflict rejection이 그 ID를 terminal로 처리해, 뒤이어 저장에 성공한 authoritative snapshot이 클라이언트에서 폐기된다.
- optimistic pending이 연산 의도가 아니라 전체 `match.updated` projection을 보관하므로, 다른 mutation의 최신 authoritative snapshot 위에 오래된 match를 다시 적용할 수 있다.
- active HTTP Broadcast publisher와 browser auth/channel attempt에 deadline이 없어 persistence 전후 또는 연결 중 무기한 대기할 수 있다.
- Room은 `SUBSCRIBED`에서 DB refresh를 요청하지 않아 초기 조회·구독과 reconnect 공백을 다음 polling까지 남긴다.
- malformed payload가 diagnostic 없이 폐기된다.
- 상세 점수, 승자 전용과 세트 편집 caller가 returned canonical result와 delivery warning을 일관되게 소비하지 않는다.
- `docs/architecture.md`의 Room recovery 설명이 현재 foreground polling 구현과 다르다.

## 범위

### 포함

- RoomApplicationService의 CAS attempt와 logical client mutation correlation 계약
- Room live reducer의 conflict retry, pending supersession과 authoritative revision 수렴
- Supabase Room HTTP Broadcast의 bounded request deadline
- anonymous session, Realtime auth와 private channel subscribe attempt의 bounded deadline
- 최초 구독과 재연결의 `SUBSCRIBED` DB-backed refresh
- malformed Room Realtime payload의 비민감 diagnostic
- 상세 점수·승자 전용·세트 편집 화면의 returned canonical result·delivery warning 반영
- Realtime snapshot의 공통 mutable room field 보존·교체 계약
- focused domain/server/UI/integration 테스트와 실제 두 브라우저 검증
- `docs/architecture.md` Room Realtime recovery 계약 정합화
- 단계 보고서와 최종 보고서

### 제외

- DB schema와 migration 변경
- public Realtime channel 활성화
- browser Broadcast INSERT 권한 추가
- service-role key 또는 사용자 JWT의 client 노출
- Event·Competition Realtime 재설계
- Realtime Replay, durable outbox 또는 범용 event bus 도입
- 새로운 repository/factory/framework 추상화
- 관련 없는 경기 규칙·UI 스타일·대회 기능 변경
- 운영 DB·Auth·Realtime 설정의 승인 없는 변경

## 설계 방향

- Postgres room row와 revision을 최종 데이터 기준으로 유지한다. Realtime은 실패·무응답이 bounded되고 polling/refresh로 복구 가능한 전송 경로다.
- CAS retry의 각 attempt는 client correlation과 별개의 server attempt identity를 가져야 한다. client optimistic mutation은 성공한 최종 authoritative snapshot을 받을 수 있어야 하며 conflict rejection이 논리 mutation 전체를 terminal 처리하지 않게 한다.
- pending optimistic 상태는 최신 authoritative revision보다 오래된 전체 match projection을 다시 덮지 않는다. 상세 점수 operation intent를 보존해 새 baseline에 재적용하거나, authoritative snapshot이 이미 포함한 pending을 revision/target 기준으로 안전하게 supersede하는 최소 방식을 RED 테스트 후 선택한다.
- provisional·authoritative Broadcast 모두 명시적 request deadline을 가진다. provisional delivery 무응답은 DB CAS를 무기한 막지 않고 failed delivery로 격리하며, post-commit authoritative 무응답은 저장 성공과 `broadcast-delayed` 결과로 반환한다.
- browser connect attempt는 `getSession`, anonymous sign-in, `setAuth`, subscribe status 각각이 완료되지 않아도 attempt deadline 뒤 기존 retry lifecycle로 진입한다. generation guard와 cleanup은 유지한다.
- 첫 연결과 재연결의 모든 `SUBSCRIBED`에서 provider가 coalesced `router.refresh()`를 요청한다. 기존 10초 ±20% foreground polling과 visibility refresh는 silent loss·retry exhaustion fallback으로 유지한다.
- malformed payload diagnostic은 event body, room UUID, JWT 또는 secret을 포함하지 않고 고정 code만 전달한다.
- Server Action이 반환한 `MatchDraftSaveResult`를 기존 route-local match sync model로 적용한다. 상세 점수·winner-only·set editor가 별도 상태 모델을 새로 만들지 않고 기존 store와 helper를 재사용한다.
- private receive-only channel, anonymous authenticated JWT, Zod ingress parsing, server-only secret 경계를 유지한다.
- 구현 전에 현재 설치된 Next.js 16 문서의 `router.refresh()` 계약을 다시 확인한다.
- 수동 서버 검증은 Issue 번호 `200`에서 계산한 포트 `10200`을 사용한다. `pnpm dev -p 10200`과 `pnpm start -p 10200` 모두 같은 포트를 사용하고 검증 후 서버와 Supabase 자원을 종료한다.

## 문서 위치 판단

| 파일 | 분류 | 대상 독자 | 선택 위치 | 대안 위치 | 선택 이유 |
|---|---|---|---|---|---|
| `docs/architecture.md` | 공식 아키텍처 문서 | 사용자·기여자·에이전트 | `docs/architecture.md` | `mydocs/tech/task_200_realtime.md` | 현재 Room Realtime SOT·recovery 계약의 공식 기준이며 foreground polling과 `SUBSCRIBED` refresh를 실제 구현과 일치시켜야 한다. |
| `mydocs/plans/task_200.md` | 작업 산출물 | 내부 작업자·에이전트 | `mydocs/plans/` | `docs/` | 수행 범위와 승인 근거를 Issue 단위로 보존한다. |
| `mydocs/plans/task_200_impl.md` | 작업 산출물 | 내부 작업자·에이전트 | `mydocs/plans/` | `docs/` | 승인된 수행계획의 RED→GREEN 순서와 단계 산출물을 구체화한다. |
| `mydocs/working/task_200_stage{N}.md` | 단계 보고서 | 내부 작업자·에이전트 | `mydocs/working/` | `docs/` | 각 단계의 실패 우선 증거, 구현, 검증과 승인 경계를 보존한다. |
| `mydocs/report/task_200_report.md` | 최종 보고서 | 내부 작업자·에이전트 | `mydocs/report/` | `docs/` | Issue 전체 결과, 실제 화면 증거와 잔여 위험을 장기 보관한다. |

## 예상 변경 파일

신규:

- `mydocs/plans/task_200.md`
- `mydocs/plans/task_200_impl.md`
- `mydocs/working/task_200_stage{N}.md`
- `mydocs/report/task_200_report.md`
- `tests/server/data/realtime/room-publisher.test.ts` — active HTTP publisher deadline 행동 테스트가 기존 파일에 없을 때
- route-local UI 결과 반영 테스트 파일 — 기존 순수 seam에 넣을 수 없을 때만

수정:

- `src/server/room/application-service.ts`
- `src/server/data/realtime/room-publisher.ts`
- `src/app/r/[roomCode]/_live/room-live-model.ts`
- `src/app/r/[roomCode]/_live/room-realtime-port.ts`
- `src/app/r/[roomCode]/_live/supabase-room-realtime.ts`
- `src/app/r/[roomCode]/_live/room-live-provider.tsx`
- `src/app/r/[roomCode]/m/[matchIndex]/use-match-score-sync.ts`
- `src/app/r/[roomCode]/m/[matchIndex]/winner-only-match-input.tsx`
- `src/app/r/[roomCode]/_matches/use-match-set-editor.ts`
- 기존 match sync model과 관련 domain/server/UI/integration 테스트
- `docs/architecture.md`

이번 task 산출물:

- `mydocs/plans/task_200.md`
- `mydocs/plans/task_200_impl.md`
- `mydocs/working/task_200_stage{N}.md`
- `mydocs/report/task_200_report.md`

## 잠정 단계

- **Stage 1 — CAS mutation lifecycle과 optimistic 수렴**
  - client mutation ID를 가진 CAS conflict→retry success를 server event stream과 client reducer 통합 행동으로 RED 고정한다.
  - same-match pending과 다른 authoritative revision의 경합을 RED 고정하고 revision과 표시 데이터가 함께 전진하도록 최소 수정한다.
  - focused mutation/live model 테스트와 LSP diagnostics를 통과한다.
- **Stage 2 — bounded Broadcast와 구독 attempt**
  - never-settling HTTP publisher와 auth/setAuth/subscribe를 deterministic injected timer 테스트로 RED 고정한다.
  - DB persistence·saved response 독립성, retry transition, generation cleanup을 최소 수정한다.
  - publisher/lifecycle/security 경계를 focused 테스트와 LSP로 검증한다.
- **Stage 3 — 구독 복구와 payload 관측**
  - 첫 연결·재연결 `SUBSCRIBED` refresh와 malformed payload diagnostic을 RED 고정한다.
  - provider의 polling controller를 재사용해 refresh를 coalesce하고 secret 없는 diagnostic을 연결한다.
  - 정상 event 즉시 적용과 polling fallback 회귀를 검증한다.
- **Stage 4 — 경기 입력 read-your-own-write**
  - 상세 점수·winner-only·set editor가 returned canonical result와 warning을 무시하는 행동을 순수 model/component seam에서 RED 고정한다.
  - 기존 match sync helper와 room store를 이용해 저장 직후 화면과 canonical revision을 반영한다.
  - 관련 UI/domain 테스트와 실제 편집 화면을 검증한다.
- **Stage 5 — 통합 검증과 문서 정합성**
  - `docs/architecture.md`를 foreground polling·`SUBSCRIBED` refresh·bounded failure 계약과 일치시킨다.
  - 전체 lint·coverage·build, local Supabase, 포트 `10200` production start와 편집/조회 두 browser context 시나리오를 검증한다.
  - 모든 server, browser, Docker와 임시 artifact를 정리하고 최종 보고서를 작성한다.

## 검증 계획

### 단계별 검증

- Stage 1
  - `node --env-file-if-exists=.env --test tests/domain/room/room-realtime-mutations.test.ts tests/domain/room/room-live-model.test.ts`
  - client mutation ID conflict retry success와 same-match pending supersession의 RED→GREEN 원문 기록
  - 변경 파일 LSP diagnostics
- Stage 2
  - `node --env-file-if-exists=.env --test tests/server/data/realtime/room-publisher.test.ts tests/domain/room/room-realtime-lifecycle.test.ts`
  - never-settling publisher/auth/setAuth/subscribe의 injected timer RED→GREEN
  - provisional timeout 뒤 DB commit과 authoritative timeout 뒤 saved warning 확인
  - 변경 파일 LSP diagnostics와 secret boundary review
- Stage 3
  - Room lifecycle/provider/polling focused tests
  - 첫 연결과 재연결 `SUBSCRIBED`의 coalesced refresh
  - malformed payload diagnostic과 정상 payload 적용
  - 기존 polling/retry cleanup 회귀
- Stage 4
  - match score sync, winner-only와 set editor 결과 적용 focused tests
  - Broadcast failure에서도 initiating UI canonical 저장 결과와 warning 표시
  - 상세 점수 optimistic success와 error rollback 회귀
- Stage 5
  - `pnpm verify`
  - `pnpm env:local`
  - `pnpm supabase:up -- -p ttscore-supabase-200`
  - `pnpm supabase:verify`
  - `pnpm build`
  - `pnpm start -p 10200`
  - 실제 browser 편집·조회 context에서 상세 점수, winner-only와 세트 편집 저장 직후 editor 반영 및 viewer Realtime 수렴 확인
  - WebSocket 차단·복원에서 `SUBSCRIBED` refresh와 polling fallback 확인
  - `pnpm supabase:down -- -p ttscore-supabase-200`
  - 서버·browser context·port·Docker·temp artifact cleanup 확인
  - `git diff --check`

### 통합 검증

- client-generated mutation이 한 번 이상 CAS conflict 후 성공해도 최종 authoritative revision과 canonical match가 모든 화면에 적용된다.
- authoritative revision 위에 남은 optimistic match가 표시 상태를 과거로 되돌리지 않는다.
- Broadcast와 browser connect attempt는 모두 bounded하며 DB 저장 또는 사용자 응답을 무기한 막지 않는다.
- 첫 구독과 재연결 성공은 DB snapshot refresh로 공백을 닫고 polling은 최종 fallback으로 유지된다.
- malformed payload는 비밀값 없이 관측되고 정상 payload는 손실 없이 적용된다.
- 상세 점수·승자 전용·세트 편집 화면은 저장 성공 직후 returned canonical 결과를 보여 주고 delivery 지연을 안내한다.
- private receive-only Realtime, anonymous Auth, server-only secret과 Postgres SOT 계약이 유지된다.
- 전체 verify, local Supabase와 실제 두 브라우저 검증이 통과한다.
- `git status --short`가 PR 준비 전 작업 산출물 외 불필요한 변경 없이 정리된다.
- `git diff --check`가 경고 없이 통과한다.

## 리스크

- **logical mutation과 CAS attempt identity 혼동**: event contract를 임의 확장하기 전에 server event 순서와 reducer behavior를 함께 RED로 고정한다.
- **optimistic rebase의 중복 점수 적용**: full match overwrite를 단순 delta 반복으로 바꾸면 이미 authoritative에 포함된 operation을 다시 적용할 수 있다. mutation settlement와 baseline 포함 여부를 distinct fixture로 검증한다.
- **timeout이 정상 느린 요청을 조기 실패 처리**: 고정 상수는 existing retry window보다 짧은 bounded 값으로 두되 injected clock 테스트와 local Supabase smoke로 정상 경로를 확인한다.
- **SUBSCRIBED refresh request storm**: 기존 polling controller의 pending coalescing을 재사용하고 subscription generation마다 중복 refresh를 만들지 않는 테스트를 둔다.
- **Auth cleanup race**: timeout 뒤 늦게 완료된 Promise와 unmount가 channel을 생성하지 않도록 generation guard를 유지한다.
- **저장 결과와 incoming event의 이중 적용**: returned canonical result와 same-ID authoritative echo가 idempotent하도록 store/reducer contract를 테스트한다.
- **보안 정보 노출**: diagnostic에는 code/status만 두고 JWT, key, room UUID, full payload와 response body를 기록하지 않는다.
- **범위 확대**: DB migration, Replay, outbox, 공통 framework는 추가하지 않고 확인된 Room 경로만 수정한다.

## 승인 요청 사항

- Postgres SOT, private receive-only channel, polling fallback을 유지하면서 CAS identity·optimistic 수렴을 국소 수정하는 방향
- HTTP Broadcast와 browser connect attempt에 bounded deadline을 추가하는 방향
- 모든 `SUBSCRIBED`에서 coalesced DB-backed refresh를 수행하는 방향
- returned `MatchDraftSaveResult`를 기존 route-local sync helper로 즉시 반영하는 방향
- `docs/architecture.md`를 현재 recovery 계약에 맞추는 문서 위치 판단
- DB schema/migration, Replay/outbox, Event·Competition 변경을 제외하는 범위
- 5개 잠정 단계와 각 단계 RED→GREEN·보고·승인 절차

승인되면 `task_200_impl.md`에서 단계별 정확한 테스트 ID, 변경 순서, 검증 명령과 커밋 메시지를 구체화한다.
