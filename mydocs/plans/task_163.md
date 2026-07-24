# 수행계획서 — Event·Competition client Realtime subscription과 snapshot refresh 구현

GitHub Issue: [#163](https://github.com/kdm1jkm/ttscore/issues/163)

## 목적

Event/Competition 화면이 다른 브라우저에서 발생한 저장·실행·결과 반영을 수동 새로고침 없이 감지하도록 client Realtime subscription 경계를 추가한다. 수신 이벤트는 Event/Competition 전용 경계에서 최신 server snapshot을 다시 읽는 refresh trigger로만 사용해, Room의 증분 Realtime 적용 경계와 섞이지 않게 한다.

완료 기준은 두 브라우저 Event/Competition 화면에서 remote mutation 뒤 화면이 최신 revision 또는 최신 snapshot으로 갱신되는 것이다. 실패 시 subscribe, publish, auth/policy, snapshot refresh 중 어느 구간이 막혔는지 분리 가능한 진단도 남긴다.

## 배경

Task #155 계열 검증에서 Event/Competition client Realtime delivery가 MISS로 분리됐다. 현재 `src/app/r/[roomCode]/_live/supabase-room-realtime.ts`는 Room private topic을 구독하지만, `src/app/event-console.tsx`와 `src/app/competition-console.tsx`에는 Event/Competition 전용 subscription 경계가 없다.

현재 Event/Competition 화면은 Server Action 응답의 `revalidatePath`와 일부 local state에 의존한다. `CompetitionConsole`은 `startCompetitionAction` 성공 후 `window.location.reload()`만 수행하므로 같은 브라우저의 action 결과에는 반응하지만, 다른 브라우저의 Event/Competition mutation을 독립적으로 감지하지 못한다. `tests/event-competition-realtime.test.ts`도 현재는 서버 snapshot 전달과 Room client 경계 분리만 확인한다.

참고 이슈는 #155이며, 이슈 본문이 가리킨 `mydocs/report/task_155_report.md`는 현재 작업 트리에 존재하지 않았다. 이번 계획은 Issue #163 본문, Issue #155 본문, 기존 Room Realtime 기술 문서 `mydocs/tech/task_42_realtime.md`, 현재 Event/Competition source boundary를 기준으로 작성한다.

## 범위

### 포함

- Event/Competition 전용 Realtime event envelope, topic, event name, 진단 코드 설계
- Event/Competition mutation 성공 후 server-side Realtime publish 경계 구현
- `EventConsole`/`CompetitionConsole` 또는 별도 client provider에서 private topic subscription 구현
- 수신 이벤트가 현재 화면의 대상 code와 revision을 확인한 뒤 `router.refresh()`로 최신 server snapshot을 다시 읽는 경계 구현
- Event/Competition Realtime과 Room Realtime이 서로 독립 topic·client module·test boundary를 갖는지 검증
- subscribe, publish, auth/policy, snapshot refresh 실패를 분리할 수 있는 targeted tests와 browser smoke 보강

### 제외

- Room Realtime 재설계 또는 Room delta envelope 변경
- Event/Competition snapshot의 클라이언트-side 증분 적용 구현
- production secret 원문 기록 또는 운영 Supabase destructive operation
- Competition DSL schema 변경
- unrelated tournament UI 개편

## 설계 방향

- Room Realtime은 기존 `room:{realtimeKey}` private topic과 delta 적용을 유지한다. Event/Competition은 별도 topic(`event:{...}`, `competition:{...}` 형태)과 별도 client module/provider를 사용해 Room module을 import하거나 확장하지 않는다.
- Event/Competition 이벤트 payload는 전체 snapshot을 싣지 않는다. 최소 payload는 resource kind, resource code 또는 stable realtime key, revision, mutation kind이며, 클라이언트는 수신 후 `router.refresh()`로 서버 snapshot을 다시 읽는다. 이는 Issue #163의 “snapshot refresh trigger 경계”를 우선 구현하는 선택이다.
- private topic은 Room과 동일하게 Supabase browser client의 anonymous session 확보, `realtime.setAuth`, `config.private: true`, subscribe 상태 진단을 사용한다. 단, 진단 타입과 이벤트 스키마는 Event/Competition 전용으로 둔다.
- server publish는 Event/Competition 저장이 성공한 뒤 수행한다. 저장 실패, CAS revision conflict, validation 실패는 event를 발행하지 않는다. publish 실패는 저장 성공을 되돌리지 않고, action 반환값 또는 진단 경계에서 “publish failed”로 분리한다.
- Event 화면은 event mutation뿐 아니라 소속 competition summary에 영향을 주는 competition mutation도 refresh trigger 대상이다. 단, event-owned competition linkage와 revision 처리 방식은 기존 EventSnapshotProjector 계약을 먼저 확인한 뒤 구현 단계에서 구체화한다.
- Competition 화면은 competition mutation과 competition room result advancement가 최신 `CompetitionPageModel`로 갱신되도록 한다. Room 결과가 Competition advancement를 유발하는 서버 경계는 Room Realtime client와 분리해 검증한다.
- local browser smoke는 Issue 번호 기준 포트 `10163`을 사용한다. `pnpm dev -p 10163` 또는 `pnpm start -p 10163`만 사용하고, 포트 점유 시 임의 포트로 전환하지 않는다.

## 문서 위치 판단

이번 task는 제품/사용자/기여자/외부 통합/API/아키텍처/로드맵 문서를 새로 생성하거나 수정하지 않는다. 변경 문서는 Hyper-Waterfall 작업 산출물(`mydocs/plans`, `mydocs/working`, `mydocs/report`)만 사용한다.

| 파일 | 분류 | 대상 독자 | 선택 위치 | 대안 위치 | 선택 이유 |
|---|---|---|---|---|---|
| `해당 없음` | 공식 문서 | 사용자·기여자 | 변경 없음 | `README.md` 또는 공식 문서 루트 | 사용자 노출 기능 설명보다 client/server Realtime 구현과 검증 경계가 목적이다. |
| `mydocs/plans/task_163.md` | 작업 산출물 | 내부 작업자 | `mydocs/plans/` | `mydocs/manual/` | 수행 전 승인용 계획서이며 운영 매뉴얼 본문이 아니다. |
| `mydocs/plans/task_163_impl.md` | 작업 산출물 | 내부 작업자 | `mydocs/plans/` | `mydocs/manual/` | 승인 후 단계별 구현 계획을 고정하는 산출물이다. |
| `mydocs/working/task_163_stage{N}.md` | 작업 산출물 | 내부 작업자 | `mydocs/working/` | `mydocs/manual/` | 단계 종료 보고용 산출물이다. |
| `mydocs/report/task_163_report.md` | 작업 산출물 | 내부 작업자 | `mydocs/report/` | `mydocs/manual/` | 최종 결과 보고용 산출물이다. |

## 예상 변경 파일

신규:

- `src/domain/event-competition-realtime.ts` 또는 Event/Competition 전용 Realtime envelope 파일
- `src/server/data/event-competition-realtime-publisher.ts` 또는 기존 `src/server/data/realtime.ts`의 Event/Competition publisher export
- `src/app/_live/event-competition-realtime.tsx` 또는 Event/Competition client subscription provider
- `tests/event-competition-realtime-publisher.test.ts` 또는 기존 `tests/event-competition-realtime.test.ts` 보강

수정:

- `src/app/event-console.tsx`
- `src/app/competition-console.tsx`
- `src/app/actions/events.ts`
- `src/app/actions/competitions.ts`
- `src/server/events.ts`
- `src/server/competitions.ts`
- `src/server/event-application-service.ts`
- `src/server/competition-application-service.ts`
- `src/server/data/realtime.ts`
- `tests/event-competition-realtime.test.ts`
- 필요 시 Event/Competition 관련 integration smoke fixture 또는 script

이번 task 산출물:

- `mydocs/plans/task_163.md`
- `mydocs/plans/task_163_impl.md`
- `mydocs/working/task_163_stage{N}.md`
- `mydocs/report/task_163_report.md`

## 잠정 단계

- **Stage 1 — Realtime 계약과 기존 경계 고정**
  - Event/Competition mutation 경로, snapshot loader, Room Realtime과의 분리 경계를 소스·테스트로 고정한다.
  - Event/Competition envelope, topic, diagnostic code, publish/subscribe failure 분류를 확정한다.
  - targeted source boundary tests로 Room client가 Event/Competition 구독을 가져가지 않고 Event/Competition client가 Room delta module에 의존하지 않음을 확인한다.
- **Stage 2 — 서버 publish와 클라이언트 subscription 구현**
  - Event/Competition 저장 성공 후 private Broadcast를 발행하고, Event/Competition 화면에 anonymous auth 기반 subscription과 `router.refresh()` trigger를 연결한다.
  - publish 실패와 subscribe 실패가 저장 성공/화면 refresh와 분리되어 관측되도록 action 반환 또는 diagnostic surface를 정리한다.
  - targeted unit tests로 payload schema, topic routing, 실패 분류, refresh trigger 조건을 검증한다.
- **Stage 3 — Event/Competition two-browser smoke와 회귀 검증**
  - 포트 `10163`에서 두 브라우저 Event/Competition 화면을 열고 remote mutation 후 no-refresh 갱신 또는 명시적 snapshot refresh trigger를 확인한다.
  - Room Realtime 화면 smoke 또는 targeted boundary test로 Room Realtime이 Event/Competition 변경과 독립임을 확인한다.
  - 최종 lint/test/build/diff/status 검증과 단계·최종 보고서를 정리한다.

## 검증 계획

### 단계별 검증

- Stage 1
  - `node --test tests/event-competition-realtime.test.ts`
  - Event/Competition topic/envelope boundary와 Room Realtime 독립성 source boundary 확인
- Stage 2
  - `node --test tests/event-competition-realtime.test.ts tests/realtime-publish.test.ts`
  - 필요 시 `node --test tests/event-competition-realtime-publisher.test.ts`
  - `pnpm lint`
- Stage 3
  - `pnpm dev -p 10163` 또는 production 확인 시 `pnpm start -p 10163` 실행·종료 기록
  - Event two-browser smoke: 한 브라우저에서 event name 또는 competition 생성, 다른 브라우저에서 refresh 없이 revision/name/competition rail 갱신 확인
  - Competition two-browser smoke: 한 브라우저에서 DSL 저장·적용·참가자 저장·시작 중 대표 mutation 수행, 다른 브라우저에서 refresh 없이 revision/status/nodes 갱신 확인
  - Room 독립성 smoke 또는 targeted test: Room mutation은 기존 Room Realtime boundary에서 처리되고 Event/Competition 구독 module과 섞이지 않음 확인
  - `pnpm test`
  - `pnpm build`
  - `git diff --check`
  - `git status --short`

### 통합 검증

- 두 브라우저 Event/Competition 화면에서 remote mutation 후 수동 새로고침 없이 최신 server snapshot이 반영된다.
- Event/Competition 수신 이벤트는 target kind/code/revision을 확인하고 stale 또는 unrelated event를 무시한다.
- Room Realtime과 Event/Competition Realtime은 topic, envelope, client module, tests가 독립이다.
- 실패 시 subscribe, publish, auth/policy, snapshot refresh 중 원인이 분리된다.
- PR 준비 전 `git status --short`가 비어 있고 `git diff --check`가 통과한다.

## 리스크

- **Event snapshot 간접 변경 누락**: Competition mutation이 parent event summary를 바꿔야 하는데 Event topic 발행이 빠지면 Event 화면만 stale이 된다. Event-owned competition 경로를 별도 테스트하고, parentEvent 또는 owner event access code를 publish 대상에 포함한다.
- **refresh storm**: 여러 mutation event가 짧게 몰리면 `router.refresh()`가 반복될 수 있다. revision gate와 in-flight/coalescing을 두어 stale event는 무시하고 필요한 refresh만 수행한다.
- **권한·policy 불일치**: private channel은 anonymous JWT와 Realtime policy에 의존한다. subscribe status, auth-session, auth-anonymous, realtime-auth, policy-like channel error를 진단 코드로 분리한다.
- **저장 성공·publish 실패 분리**: publish 실패를 저장 실패로 오해하면 사용자 데이터 보존 판단이 흔들린다. action 반환과 server log/test에서 저장 성공 후 publish 실패를 별도 상태로 검증한다.
- **Room 회귀**: Room Realtime provider를 재사용하면 delta 적용 경계가 흐려질 수 있다. Event/Competition 전용 module을 만들고 Room tests를 유지해 import·topic 결합을 방지한다.
- **브라우저 smoke 데이터 정리**: local Supabase 데이터가 남거나 port가 점유될 수 있다. Issue port `10163`을 고정하고 서버 종료 결과를 stage report에 기록한다.

## 승인 요청 사항

- Event/Competition은 전체 snapshot을 Realtime payload에 싣지 않고, private Broadcast 수신 후 `router.refresh()`로 최신 server snapshot을 읽는 refresh trigger 방식으로 구현한다.
- Room Realtime module은 확장하지 않고 Event/Competition 전용 envelope, publisher, client subscription 경계를 새로 둔다.
- Event 화면은 event 자체 변경과 parent event summary에 영향을 주는 event-owned competition 변경을 refresh 대상에 포함한다.
- 브라우저 smoke는 Issue #163 계산 포트 `10163`을 사용하고 포트 점유 시 임의 포트로 바꾸지 않는다.
- 공식 제품 문서는 이번 task에서 변경하지 않고 Hyper-Waterfall 산출물만 작성한다.

승인되면 `task_163_impl.md`에서 단계별 파일, 검증 명령, 커밋 메시지를 구체화한다.
