# Task #196 Stage 3 완료보고서

GitHub Issue: [#196](https://github.com/kdm1jkm/ttscore/issues/196)
구현계획서: [`task_196_impl.md`](../plans/task_196_impl.md)
Stage: 3

## 단계 목적

서버 application service, port, projector, composition과 Server Action을 제품 리소스별로 모으고, Supabase·Realtime·rate-limit 구현을 기술 경계 아래에서 사람이 찾기 쉬운 파일로 분리한다. 공개 action signature, 저장 transaction, Realtime publish 순서와 서버 전용 경계는 유지한다.

## 산출물

| 파일/디렉터리 | 변경 요약 |
|---|---|
| `src/server/room/**` | Room application service, document store port, snapshot projector와 composition을 모았다. |
| `src/server/competition/**` | Competition application service, document store, DSL hash와 composition을 모았다. |
| `src/server/event/**` | Event application service, document store, snapshot projector와 composition을 모았다. |
| `src/server/data/supabase/client.ts` | admin client, 환경 변수 확인과 공통 DB 오류 변환을 소유한다. |
| `src/server/data/supabase/{room,event,competition}-store.ts` | 기존 단일 `supabase.ts`의 aggregate store 구현을 리소스별 파일로 분리했다. |
| `src/server/data/supabase/records.ts` | DB row type과 순수 record mapper를 공유한다. |
| `src/server/data/realtime/**` | Room/Event-Competition publisher, Broadcast client와 조합을 모았다. |
| `src/server/data/rate-limit/**` | 순수 key 계산과 서버 limiter를 구분했다. |
| `src/app/_actions/{room,competition,event,shared}/**` | 기존 평면 Server Action을 private resource 디렉터리로 이동했다. |
| `tests/architecture/architecture-boundaries.test.ts` | 순수 data helper인 rate-limit key와 Supabase record mapper만 `server-only` 예외로 명시했다. |
| `package.json`, `docs/testing.md` | 핵심 coverage 대상의 Room application service 경로를 실제 경로로 갱신했다. |
| 관련 source/test | 이동한 composition, action, data 파일의 import와 source-path 검사를 갱신했다. |
| `mydocs/working/task_196_stage3.md` | 이동·분리 판단과 검증 결과를 기록했다. |

### 최종 서버 탐색 경계

```text
src/server/
├─ room/
├─ competition/
├─ event/
├─ data/
│  ├─ supabase/
│  ├─ realtime/
│  └─ rate-limit/
├─ csp.ts
├─ ids.ts
├─ origin.ts
└─ request-origin.ts
```

- 각 resource의 `composition.ts`가 application service와 실제 store/publisher를 연결한다.
- store 구현은 `server/data/supabase` 아래에 있고 application service는 기존 document store port에만 의존한다.
- `src/server/data` 런타임 모듈은 `server-only`를 유지한다. `records.ts`와 `rate-limit/key.ts`만 서버 API를 사용하지 않는 순수 helper다.
- `src/app/_actions`는 underscore private folder로 routing 대상에서 명시적으로 제외된다.

## 본문 변경 정도 / 본문 무손실 여부

Server Action의 export 이름·입력·반환 shape, application service 공개 API, Supabase RPC 이름·parameter, CAS 처리와 Realtime publish 동작은 변경하지 않았다. `supabase.ts`는 기존 class 본문을 리소스별 파일로 기계적으로 추출했고 공통 row mapper와 admin client만 별도 파일로 옮겼다.

## 검증 결과

실행 명령:

```powershell
pnpm exec tsc --noEmit
node --env-file-if-exists=.env --test tests/room-application-service.test.ts tests/event-application-service.test.ts tests/competition-application-service.test.ts
node --env-file-if-exists=.env --test "tests/integration/supabase/*.test.ts" "tests/http/*.test.ts"
node --env-file-if-exists=.env --test tests/architecture/architecture-boundaries.test.ts tests/architecture/client-component-boundaries.test.ts
pnpm lint
pnpm test
git diff --check
```

결과:

- OK — TypeScript `--noEmit` 검사가 통과했다.
- OK — Room/Event/Competition application service 26개 테스트가 모두 통과했다.
- OK — Supabase integration과 HTTP targeted 56개 테스트가 모두 통과했다.
- OK — architecture/client boundary 8개 테스트가 모두 통과했다.
- OK — 전체 543개 테스트가 모두 통과했다.
- OK — Biome lint와 `git diff --check`가 통과했다.
- 중간 복구 — 첫 전체 실행에서 `tests/create-room-flow.test.ts`가 문자열로 조합한 이전 Action 경로와 Supabase 테스트의 포맷 차이를 검출했다. 실제 `_actions/room/actions.ts` 경로로 수정하고 Biome 적용 뒤 동일 검증 전체를 재실행해 통과했다.

## 잔여 위험

- application service 내부 책임은 아직 큰 단일 파일에 남아 있다. Stage 3은 이동과 외부 data 분리만 수행했으며 Stage 4에서 transaction 경계를 보존하면서 순수 책임을 분해한다.
- `records.ts`는 세 aggregate store가 함께 쓰는 DB row mapper다. 향후 한 store만 사용하는 mapper가 생기면 해당 store로 내리되 현재는 중복 없이 세 구현을 지원한다.
- Docker 기반 실제 Supabase 검증은 schema·RPC를 변경하지 않았고 source/integration 테스트가 통과해 이 Stage에서는 실행하지 않았다. 최종 통합 검증 한계에 기록한다.

## 다음 단계 영향

- Stage 4는 새 `server/{room,competition,event}`와 `domain/{room,competition}` 경로 안에서 대형 비-UI 모듈만 분해한다.
- composition과 data store 경계는 확정됐으므로 Stage 4에서 새 factory/interface를 추가하지 않는다.
- 핵심 coverage path는 `src/server/room/application-service.ts`로 갱신됐으며 Stage 4 분해 후 coverage include 범위를 다시 확인해야 한다.

## 승인 요청

- 작업지시자가 최종 결과보고서까지 연속 승인했으므로, Stage 3 커밋 후 구현계획서에 따라 Stage 4로 진행한다.
