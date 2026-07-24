# Task #171 구현계획서

수행계획서: [`task_171.md`](task_171.md)
GitHub Issue: [#171](https://github.com/kdm1jkm/ttscore/issues/171)

## 단계 개요

| Stage | 제목 | 주요 산출 | 검증 |
|---|---|---|---|
| 1 | Realtime 공통 계약 정리 | `src/domain/room-match-results.ts`, match score FE 타입 참조 정리 | architecture/client boundary 테스트 |
| 2 | FE Realtime diagnostic 연결 | `_live` store/provider/model, room UI diagnostic 표시 | realtime lifecycle 테스트, 관련 UI 경계 테스트 |
| 3 | BE delivery 정책 보강 | server action result contract와 mutation delivery 테스트 | room mutation/realtime publish 테스트 |
| 4 | 통합 검증과 최종 보고 | 최종 통합 검증, final report | 통합 테스트 명령, `git diff --check` |

## 문서 위치 확인

수행계획서의 문서 위치 판단과 일치한다. 제품/사용자/기여자/외부 통합/API/아키텍처/로드맵 공식 문서는 생성·수정하지 않는다.

| 파일 | 수행계획서상 선택 위치 | Stage 산출물 경로 | 일치 여부 | 비고 |
|---|---|---|---|---|
| `mydocs/plans/task_171_impl.md` | `mydocs/plans/` | `mydocs/plans/task_171_impl.md` | OK | 구현 계획서 |
| `mydocs/working/task_171_stage{N}.md` | `mydocs/working/` | `mydocs/working/task_171_stage{N}.md` | OK | 단계 보고서 |
| `mydocs/report/task_171_report.md` | `mydocs/report/` | `mydocs/report/task_171_report.md` | OK | 최종 보고서 |

## Stage 1 — Realtime 공통 계약 정리

### 산출물

신규:

- `src/domain/room-match-results.ts`
- `mydocs/working/task_171_stage1.md`

수정:

- `src/app/r/[roomCode]/m/[matchIndex]/match-score-port.ts`
- `src/app/r/[roomCode]/m/[matchIndex]/match-score-sync-model.ts`
- `src/server/rooms.ts`
- `src/server/room-application-service.ts`
- `tests/architecture/architecture-boundaries.test.ts`
- `tests/architecture/client-component-boundaries.test.ts`

### 변경 내용

- FE match score sync가 `@/server/rooms` type-only export를 참조하지 않도록 공통 match mutation result/input contract를 `src/domain`에 둔다.
- server wrapper는 기존 공개 API를 유지하되 새 common contract를 re-export하지 않는 방향으로 FE와 BE 경계를 낮춘다.
- local adapter는 제품 경계로 새 구현하지 않는다. 현 task의 목적은 contract 경계와 diagnostic/delivery 관찰성 개선이며, transport adapter는 기존 Supabase concrete와 테스트 mock으로 충분하다.
- architecture 테스트는 `src/app` type-only server 참조가 다시 들어오지 않도록 보강한다.

### 검증

```bash
node --env-file-if-exists=.env --test tests/architecture/architecture-boundaries.test.ts tests/architecture/client-component-boundaries.test.ts
git diff --check
```

### 커밋

```text
Task #171 Stage 1: Realtime 공통 계약 정리
```

## Stage 2 — FE Realtime diagnostic 연결

### 산출물

- `src/app/r/[roomCode]/_live/room-realtime-port.ts`
- `src/app/r/[roomCode]/_live/room-live-model.ts`
- `src/app/r/[roomCode]/_live/room-live-store.ts`
- `src/app/r/[roomCode]/_live/room-live-provider.tsx`
- `src/app/r/[roomCode]/_room/room-client.tsx`
- `tests/domain/room/room-realtime-lifecycle.test.ts`
- `mydocs/working/task_171_stage2.md`

### 변경 내용

- `RoomRealtimeDiagnostic`을 state event로 수용한다.
- Provider가 `onDiagnostic`을 store에 연결한다.
- room UI는 기존 `Notice` 패턴으로 비민감 Realtime 연결 상태 메시지를 표시한다.
- diagnostic은 auth/session/auth-realtime/subscribe 실패 코드와 subscribe status만 노출한다.

### 검증

```bash
node --env-file-if-exists=.env --test tests/domain/room/room-realtime-lifecycle.test.ts tests/architecture/client-component-boundaries.test.ts
git diff --check
```

### 커밋

```text
Task #171 Stage 2: FE Realtime diagnostic 연결
```

## Stage 3 — BE delivery 정책 보강

### 산출물

- `src/domain/room-match-results.ts`
- `src/app/actions/rooms.ts`
- `src/app/r/[roomCode]/m/[matchIndex]/match-score-adapter.ts`
- `src/app/r/[roomCode]/m/[matchIndex]/match-score-port.ts`
- `src/app/r/[roomCode]/m/[matchIndex]/use-match-score-sync.ts`
- `src/server/room-application-service.ts`
- `tests/domain/room/room-realtime-mutations.test.ts`
- `tests/integration/supabase/realtime-publish.test.ts`
- `mydocs/working/task_171_stage3.md`

### 변경 내용

- 저장 성공과 Broadcast 실패를 구분하는 delivery warning contract를 action result에 담는다.
- match score FE는 저장 성공을 유지하되 Broadcast 실패 시 “저장은 됐고 실시간 반영은 지연될 수 있음” 메시지를 표시한다.
- 기존 DB persistence와 Direct Broadcast 분리 정책은 유지한다.

### 검증

```bash
node --env-file-if-exists=.env --test tests/domain/room/room-realtime-mutations.test.ts tests/integration/supabase/realtime-publish.test.ts
git diff --check
```

### 커밋

```text
Task #171 Stage 3: Realtime delivery 경고 전달
```

## Stage 4 — 통합 검증과 최종 보고

### 산출물

- `mydocs/report/task_171_report.md`

### 변경 내용

- Stage 1~3 검증 명령을 통합 실행한다.
- Next.js 서버 smoke가 필요하면 포트 `10171`만 사용하고 종료 결과를 기록한다. 이번 task는 주요 변경이 state/action contract와 테스트 가능한 UI 메시지라 browser smoke가 필요한 경우에만 수행한다.
- 최종 보고서에 local adapter 제외 판단, diagnostic UX, delivery warning 정책, 검증 결과를 기록한다.

### 검증

```bash
node --env-file-if-exists=.env --test tests/architecture/architecture-boundaries.test.ts tests/architecture/client-component-boundaries.test.ts tests/domain/room/room-realtime-lifecycle.test.ts tests/domain/room/room-realtime-mutations.test.ts tests/integration/supabase/realtime-publish.test.ts
corepack pnpm lint
git diff --check
```

### 커밋

```text
Task #171 Stage 4 + 최종 보고서: Realtime 계층 경계와 오류 UX 보강
```

## 검증

- 각 Stage 검증 명령은 단계 보고서 작성 전에 실행한다.
- 실패한 검증은 단계 완료로 처리하지 않는다.
- 계획 변경이 필요하면 구현계획서를 먼저 갱신하고 작업지시자 승인을 받는다.
- 문서 위치가 수행계획서 판단과 달라지면 구현 전에 수행계획서 또는 구현계획서를 갱신하고 작업지시자 승인을 받는다.

## 커밋

- 단계 커밋은 단계 산출물과 `mydocs/working/task_171_stage{N}.md`를 함께 묶는다.
- 커밋 메시지는 `Task #171 Stage {N}: {핵심 내용 요약}` 형식을 따른다.
- 최종 보고서 커밋은 `Task #171 Stage 4 + 최종 보고서: Realtime 계층 경계와 오류 UX 보강` 형식을 사용한다.

## 단계 의존성

- Stage 2는 Stage 1의 common contract 정리 후 진행한다.
- Stage 3은 Stage 2의 FE diagnostic state 경계 확정 후 진행한다.
- Stage 4는 Stage 1~3 검증 통과 후 진행한다.

## 위험과 대응

- **도메인 contract 비대화**: server-only use-case 세부사항을 domain에 넣지 않고 FE/BE 공통으로 필요한 serializable result shape만 둔다.
- **오류 메시지 과잉 노출**: diagnostic은 비민감 코드 기반 한국어 메시지만 표시한다.
- **저장 실패와 Broadcast 실패 혼동**: action result warning은 저장 성공 후 실시간 반영 지연만 표현한다.
- **local adapter 범위 확장**: 제품 흐름이 확인되지 않으면 구현하지 않고 stage/final report에 판단 근거를 남긴다.

## 승인 요청 사항

작업지시자가 “최종보고서까지 실행”을 지시했으므로 이 구현계획서의 Stage 1~4를 순차 실행하고, 각 Stage 보고서와 최종 보고서를 작성한다.
