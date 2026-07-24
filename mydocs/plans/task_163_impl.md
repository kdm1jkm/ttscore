# 구현계획서 — Event·Competition client Realtime subscription과 snapshot refresh 구현

수행계획서: [`task_163.md`](task_163.md)
GitHub Issue: [#163](https://github.com/kdm1jkm/ttscore/issues/163)

## 단계 개요

| Stage | 제목 | 주요 산출 | 검증 |
|---|---|---|---|
| 1 | Realtime 계약과 경계 고정 | `src/domain/event-competition-realtime.ts`, `tests/event-competition-realtime.test.ts` | `node --test tests/event-competition-realtime.test.ts` |
| 2 | 서버 publish와 클라이언트 subscription 구현 | Event/Competition publisher, client provider, action/service 연결 | `node --test tests/event-competition-realtime.test.ts tests/realtime-publish.test.ts`, `pnpm lint` |
| 3 | 통합 검증과 최종 보고 | two-browser smoke, `mydocs/report/task_163_report.md` | `pnpm test`, `pnpm build`, `git diff --check`, `git status --short` |

## 문서 위치 확인

수행계획서의 문서 위치 판단과 동일하게 제품/사용자/기여자/외부 통합/API/아키텍처/로드맵 문서는 생성·이동·수정하지 않는다. Hyper-Waterfall 산출물만 `mydocs/` 아래에 작성한다.

| 파일 | 수행계획서상 선택 위치 | Stage 산출물 경로 | 일치 여부 | 비고 |
|---|---|---|---|---|
| `mydocs/plans/task_163_impl.md` | `mydocs/plans/` | `mydocs/plans/task_163_impl.md` | OK | 승인된 수행계획의 구현 단계 고정 문서다. |
| `mydocs/working/task_163_stage{N}.md` | `mydocs/working/` | `mydocs/working/task_163_stage{N}.md` | OK | 단계 보고서 산출물이다. |
| `mydocs/report/task_163_report.md` | `mydocs/report/` | `mydocs/report/task_163_report.md` | OK | 최종 보고서 산출물이다. |
| `해당 없음` | 공식 문서 변경 없음 | 변경 없음 | OK | 사용자 문서 변경이 아니라 Realtime 구현·검증 작업이다. |

## Stage 1 — Realtime 계약과 경계 고정

### 산출물

신규:

- `src/domain/event-competition-realtime.ts`

수정:

- `tests/event-competition-realtime.test.ts`

### 변경 내용

- Event/Competition Realtime envelope를 Zod schema로 정의한다.
  - `resource`: `event` 또는 `competition`
  - `code`: private topic 대상 code
  - `revision`: 양의 정수 revision
  - `mutation`: `event.name-updated`, `event.competition-created`, `event.competition-reordered`, `competition.dsl-saved`, `competition.dsl-applied`, `competition.entries-saved`, `competition.started`, `competition.name-updated`, `competition.room-advanced`
- topic helper와 event name helper를 정의한다.
  - event topic: `event:{code}`
  - competition topic: `competition:{code}`
  - Broadcast event name: `event-competition:changed`
- diagnostic code와 subscribe failure classifier를 정의한다.
  - `auth-session`, `auth-anonymous`, `realtime-auth`, `subscribe`, `publish`, `payload`, `snapshot-refresh`
- 기존 `tests/event-competition-realtime.test.ts`를 source boundary test에서 계약 test까지 확장한다.
  - Event/Competition schema가 unrelated/stale/invalid payload를 걸러낼 수 있는 최소 계약 확인
  - Room Realtime source가 Event/Competition topic/helper를 import하지 않음 확인
  - Event/Competition source가 Room realtime live module에 의존하지 않도록 이후 Stage 2 파일명을 예상한 boundary assertion 추가

### 검증

```bash
node --test tests/event-competition-realtime.test.ts
git diff --check
```

### 커밋

```text
Task #163 Stage 1: Event Competition Realtime 계약 고정
```

## Stage 2 — 서버 publish와 클라이언트 subscription 구현

### 산출물

신규:

- `src/server/data/event-competition-realtime-publisher.ts`
- `src/app/_live/event-competition-realtime.tsx`

수정:

- `src/server/data/realtime.ts`
- `src/server/events.ts`
- `src/server/competitions.ts`
- `src/server/event-application-service.ts`
- `src/server/competition-application-service.ts`
- `src/app/actions/events.ts`
- `src/app/actions/competitions.ts`
- `src/app/event-console.tsx`
- `src/app/competition-console.tsx`
- `tests/event-competition-realtime.test.ts`
- `tests/integration/supabase/realtime-publish.test.ts`

### 변경 내용

- server publisher는 Supabase REST Broadcast endpoint를 사용한다.
  - secret은 `SUPABASE_SECRET_KEY`, URL은 `NEXT_PUBLIC_SUPABASE_URL`만 사용한다.
  - payload는 schema parse 후 전송하고 원문 secret/log를 남기지 않는다.
  - publish 실패는 throw 가능한 low-level publisher와 저장 성공 후 실패를 흡수하는 helper로 분리한다.
- Event mutation 경로에 Event topic publish를 연결한다.
  - `updateEventNameAction`, `createEventCompetitionAction`, `reorderEventCompetitionAction` 성공 후 최신 revision 기준 event changed event 발행
- Competition mutation 경로에 Competition topic publish를 연결한다.
  - DSL save/apply, entries save, start, name update, room advancement 경로 중 현재 UI·server action이 노출하는 mutation부터 연결
  - event-owned competition은 parent event summary refresh를 위해 parent event topic publish도 함께 고려한다.
- client provider는 `useRouter().refresh()`를 사용한다.
  - anonymous session 확보와 `realtime.setAuth` 후 private channel subscribe
  - target resource/code/revision gate 적용
  - stale event와 self/current revision event는 무시
  - refresh in-flight 동안 중복 event는 coalescing
  - subscribe/auth/payload/snapshot-refresh 진단을 UI에 비밀값 없이 노출 가능한 텍스트 또는 `aria-live` 영역으로 분리
- 기존 Server Action의 `revalidatePath`는 read-your-own-write를 위해 유지한다. remote browser 갱신은 client subscription의 `router.refresh()`가 담당한다.

### 검증

```bash
node --test tests/event-competition-realtime.test.ts tests/integration/supabase/realtime-publish.test.ts
pnpm lint
git diff --check
```

### 커밋

```text
Task #163 Stage 2: Event Competition Realtime delivery 구현
```

## Stage 3 — 통합 검증과 최종 보고

### 산출물

신규:

- `mydocs/report/task_163_report.md`

수정:

- `mydocs/working/task_163_stage3.md`

### 변경 내용

- Issue 포트 `10163`에서 로컬 Next.js 서버를 실행하고 종료 결과를 기록한다.
- Event two-browser smoke를 수행한다.
  - 한 브라우저의 Event edit 화면에서 event name 변경 또는 competition 생성
  - 다른 브라우저의 Event view/edit 화면에서 수동 새로고침 없이 revision/name/competition rail 갱신 확인
- Competition two-browser smoke를 수행한다.
  - 한 브라우저에서 DSL 저장·적용·참가자 저장·시작 중 대표 mutation 수행
  - 다른 브라우저에서 수동 새로고침 없이 revision/status/nodes 갱신 확인
- Room 독립성은 targeted test 또는 Room 화면 smoke로 Event/Competition subscription과 module 경계가 섞이지 않음을 확인한다.
- 최종 보고서는 모든 Stage 산출물, 검증 결과, 잔여 위험, PR 전 승인 요청을 정리한다.

### 검증

```bash
pnpm test
pnpm build
git diff --check
git status --short
```

수동/시나리오 검증:

```bash
pnpm dev -p 10163
```

### 커밋

```text
Task #163 Stage 3 + 최종 보고서: Event Competition Realtime 검증 완료
```

## 검증

- 각 Stage 검증 명령은 단계 보고서 작성 전에 실행한다.
- 실패한 검증은 단계 완료로 처리하지 않는다.
- Next.js Server Action과 client refresh 구현 전 `node_modules/next/dist/docs/01-app/02-guides/server-actions.md`, `node_modules/next/dist/docs/01-app/03-api-reference/04-functions/use-router.md`, `node_modules/next/dist/docs/01-app/03-api-reference/04-functions/refresh.md`를 확인했다.
- Realtime auth, secret, payload validation은 `security-review` 체크리스트를 기준으로 검토한다.
- 문서 위치가 수행계획서 판단과 달라지면 구현 전에 수행계획서 또는 구현계획서를 갱신하고 작업지시자 승인을 받는다.

## 커밋

- 구현계획서는 단독 커밋한다.
- 단계 커밋은 단계 산출물과 `mydocs/working/task_163_stage{N}.md`를 함께 묶는다.
- 마지막 단계는 Stage 3 산출물과 `mydocs/report/task_163_report.md`를 함께 묶는다.

## 단계 의존성

- Stage 2는 Stage 1의 Event/Competition envelope와 topic helper 확정 후 진행한다.
- Stage 3은 Stage 2의 publish/subscribe 구현과 targeted tests 통과 후 진행한다.
- 작업지시자가 “최종보고서까지 승인”을 명시했으므로 Stage별 보고서 작성 뒤 별도 대기 없이 다음 Stage로 진행한다.

## 위험과 대응

- **lockfile 설치 불일치**: `pnpm install`은 기존 lockfile overrides mismatch로 실패했다. dependency 설치는 `pnpm install --lockfile=false`로 lockfile 변경 없이 수행했고, git status가 깨끗함을 확인했다.
- **Event parent summary 누락**: event-owned competition mutation은 Event snapshot에도 영향을 줄 수 있다. Stage 2에서 parent event publish 대상과 테스트를 함께 구현한다.
- **refresh storm**: revision gate와 in-flight coalescing으로 중복 refresh를 제한한다.
- **publish 실패 오인**: 저장 성공과 publish 실패를 분리하고 secret 없이 진단한다.
- **Realtime policy 차이**: subscribe/auth/channel failure를 진단 코드로 분리하고 smoke에서 실패 구간을 기록한다.

## 승인 요청 사항

- 작업지시자가 `최종보고서까지 승인`을 명시했으므로 본 구현계획의 Stage 1~3과 최종 보고서 작성까지 진행한다.
- PR 게시·merge는 `task-final-report`의 PR 단계가 별도 승인 절차를 요구하므로 최종 보고서 완료 후 작업지시자에게 다시 보고한다.
