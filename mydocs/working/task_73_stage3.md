# Task #73 Stage 3 단계 보고서

GitHub Issue: [#73](https://github.com/kdm1jkm/ttscore/issues/73)
구현계획서: [`task_73_impl.md`](../plans/task_73_impl.md)
Stage: 3

## 단계 목적

저장소·애플리케이션 서비스·Realtime·snapshot 경계를 저장 버전과 독립적인 도메인 모델로 전환한다. 승인된 metadata 5개와 JSONB aggregate를 한 저장 호출로 처리하고, 설정과 경기 결과는 canonical union만 경계 밖으로 전달한다.

## 산출물

| 파일 | 변경 요약 |
|---|---|
| `src/server/room-document-store.ts` | 저장 레코드와 create/replace port에서 typed metadata와 JSONB를 분리했다. |
| `src/server/data/supabase.ts` | metadata 5개를 명시 조회하고 create/replace RPC에 JSONB와 함께 전달한다. |
| `src/server/room-application-service.ts` | 생성은 v3로 저장하고, 조회는 무저장 decode, 수정은 원본 source를 보존한 CAS encode로 전환했다. |
| `src/server/room-snapshot-projector.ts` | canonical `scoreMode`, handicap union, `phase`를 투영하고 파생 상태와 평탄 handicap 필드를 제거했다. |
| `src/domain/room-events.ts` | Realtime 설정 변경을 `pointRule`, `scoreMode`, handicap union 계약으로 전환했다. |
| `src/domain/room-types.ts` | snapshot room 계약을 canonical 설정 variant에 맞췄다. |
| `src/app/r/[roomCode]/room-live-model.ts` | raw 저장 형태 없이 canonical Realtime delta를 snapshot에 적용하도록 바꿨다. |
| `tests/room-application-service.test.ts` | v3 생성, legacy 무저장 조회, 최초 수정 전환, CAS 재시도를 검증한다. |
| `tests/room-realtime-mutations.test.ts` | 저장 결과와 canonical Realtime delta의 일치를 검증한다. |
| `tests/room-events.test.ts` | 10개 변경 kind의 strict payload 계약을 검증한다. |
| `tests/room-live-model.test.ts` | canonical 설정·결과 union의 연속 적용과 복구 흐름을 검증한다. |
| `tests/room-write-access.test.ts` | viewer mutation이 persistence 전에 거부되는 경계를 유지한다. |

## 본문 변경 정도 / 본문 무손실 여부

코드 작업이다. 외부 room action 이름은 유지했으며 저장·Realtime·snapshot 내부 계약만 canonical v3 모델로 교체했다. legacy v1/v2 조회는 데이터를 쓰지 않고, 최초 실제 mutation에서만 v3로 전환한다. codec source를 CAS 재시도마다 다시 읽어 알 수 없는 JSONB 확장 필드가 보존된다.

보안 검토에서는 설치된 Next.js 16.2.10의 data security 가이드를 확인했다. Supabase secret은 `server-only` adapter에만 남고, DB 오류는 저장 payload를 노출하지 않는 일반 메시지로 변환되며, viewer 권한은 저장 호출 전에 차단된다.

## 검증 결과

실행 명령:

```powershell
node --env-file-if-exists=.env --test tests/room-document.test.ts tests/room-events.test.ts
node --env-file-if-exists=.env --test tests/room-application-service.test.ts tests/room-realtime-mutations.test.ts
node --env-file-if-exists=.env --test tests/room-live-model.test.ts tests/room-write-access.test.ts
pnpm lint
git diff --check
```

결과:

- OK: 지정 테스트 36개 통과, 실패 0개.
- OK: `pnpm lint` — 203개 파일 검사, 오류 0개.
- OK: `git diff --check` — 오류 없음.
- OK: Stage 3 소유 파일을 대상으로 한 TypeScript 오류 필터 결과 0개.
- OK: create/replace 모두 metadata와 JSONB를 단일 store 호출과 RPC 인자로 전달한다.
- OK: legacy 조회는 revision/저장 호출을 변경하지 않고 최초 mutation만 schema version 3을 기록한다.
- OK: Realtime과 snapshot은 저장 row shape 대신 canonical domain union을 노출한다.

## 잔여 위험

- 전체 프로젝트 TypeScript 검사는 Stage 4 대상인 계산·화면 소비자가 제거된 snapshot 필드와 새 결과 union을 아직 사용하므로 현재 통과하지 않는다. Stage 3 소유 파일에는 해당 오류가 없다.
- 실제 로컬 Supabase transaction, backfill, Broadcast rollback 검증은 구현계획서대로 Stage 5에서 수행한다.

## 다음 단계 영향

- Stage 4에서는 `scoreMode`, handicap union, `phase`를 기준으로 UI와 계산 코드를 좁혀야 한다.
- winner-only 결과는 `{ winner }`만 사용하고 상세 점수 필드 접근과 기존 `0:0 + winner` 생성 코드를 제거해야 한다.
- `scoringRule` snapshot 값은 `matchFormat + pointRule`에서 계산된 호환 projection이며, 도메인 저장 원본으로 취급하면 안 된다.

## 승인 요청

- Stage 3 산출물과 검증 결과를 승인하면 Stage 4로 진행한다.
