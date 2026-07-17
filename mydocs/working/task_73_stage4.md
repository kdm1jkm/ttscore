# Task #73 Stage 4 단계 보고서

GitHub Issue: [#73](https://github.com/kdm1jkm/ttscore/issues/73)
구현계획서: [`task_73_impl.md`](../plans/task_73_impl.md)
Stage: 4

## 단계 목적

계산 및 화면 계층이 상세 점수와 승자 전용 결과 union을 명시적으로 좁혀 처리하도록 전환한다. snapshot에서 제거한 파생 상태와 평탄 handicap 필드의 소비자를 `phase`, `scoreMode`, handicap union으로 교체하고 winner-only 가짜 점수를 제거한다.

## 산출물

| 파일 | 변경 요약 |
|---|---|
| `src/domain/tournament-types.ts`, `src/domain/tournament.ts` | 상세 점수와 승자 전용 결과 type guard를 추가하고 공개했다. |
| `src/domain/tournament-scoring.ts` | set winner 처리를 union 분기로 좁히고 상세 점수 차 계산을 분리했다. |
| `src/domain/tournament-result-validation.ts` | 동점 검증을 상세 점수 variant에만 적용한다. |
| `src/domain/tournament-set-window.ts` | 입력을 정규화할 때 detailed 또는 winner-only 중 하나의 결과만 생성한다. |
| `src/domain/tournament-standings.ts` | winner-only 결과는 set diff에만 반영하고 point diff에서 제외한다. |
| `src/domain/room-scoring.ts` | winner draft를 `{ winner }`로 변환하고 가짜 점수를 만들지 않는다. |
| `src/domain/room-handicap.ts` | snapshot handicap union을 그대로 사용하고 winner-only 결과에 점수 의미를 적용하지 않는다. |
| `src/domain/room-model.ts` | 저장 모델의 내부 파생 상태 타입을 snapshot 계약과 분리했다. |
| `src/app/r/[roomCode]/m/[matchIndex]/*` | 상세 입력과 winner-only 입력/읽기 화면을 variant별로 분리하고 winner-only 가짜 점수 변환을 제거했다. |
| `src/app/r/[roomCode]/match-set-editing.ts`, `use-match-set-editor.ts` | 점수 편집 API를 detailed 결과 전용으로 제한했다. |
| `src/app/r/[roomCode]/room-match-*` | 세트 카드와 요약이 union narrowing 후 필드에 접근하도록 수정했다. |
| `src/app/r/[roomCode]/room-matrix-*` | matrix 집계와 표시가 winner-only point score를 생성하거나 집계하지 않도록 수정했다. |
| `src/app/r/[roomCode]/room-client.tsx`, `room-controls.tsx`, `room-page*.tsx`, `room-view-sections.tsx` | `phase`, `scoreMode`, handicap union에서 화면 상태를 직접 파생하도록 전환했다. |
| `tests/winner-only-sets.test.ts` | canonical `{ winner }` 결과의 승수, set diff, point diff 계약을 검증한다. |
| `tests/room-realtime-mutations.test.ts` | winner-only 완료, 결과 수정으로 재개, 재완료가 항상 `{ winner }`만 저장하는지 검증한다. |
| `tests/room-access-ui.test.ts` | canonical phase 기반 권한 표시와 winner-only 가짜 점수 코드 부재를 검증한다. |

## 본문 변경 정도 / 본문 무손실 여부

코드 작업이다. 사용자 화면과 action 명칭은 유지하면서 내부 데이터 표현을 엄격한 union으로 바꿨다. 상세 입력 화면은 detailed 결과만 편집하고 winner-only 화면은 `{ winner }`만 유지한다. 비활성 handicap의 formula/max는 snapshot 또는 화면 room 계약에 존재하지 않으며, 설정 화면에서 필요한 초기 UI 선택값만 로컬 상태 기본값으로 둔다.

## 검증 결과

실행 명령:

```powershell
node --env-file-if-exists=.env --test tests/winner-only-sets.test.ts tests/tournament.test.ts tests/room-handicap.test.ts
node --env-file-if-exists=.env --test tests/room-application-service.test.ts tests/room-realtime-mutations.test.ts
node --env-file-if-exists=.env --test tests/room-live-model.test.ts tests/room-match-display.test.ts tests/room-matrix-aggregates.test.ts tests/room-matrix-cell-display.test.ts
pnpm test
pnpm lint
git diff --check
```

추가 실행:

```powershell
node_modules/.bin/tsc.cmd --noEmit --pretty false
```

결과:

- OK: Stage 4 지정 테스트 78개 통과, 실패 0개.
- OK: 전체 테스트 225개 통과, 실패 0개.
- OK: 전체 TypeScript 검사 오류 0개.
- OK: `pnpm lint` — 203개 파일 검사, 오류 0개.
- OK: `git diff --check` — 오류 없음.
- OK: winner-only 완료·수정 재개·재완료 결과가 모두 `{ winner }`만 포함한다.
- OK: detailed 결과는 두 점수 필드를 사용하고 winner-only 결과와 혼합되지 않는다.
- OK: winner-only 결과의 point diff는 0이며 set diff와 승패만 반영된다.

## 잔여 위험

- 실제 DB backfill과 RPC/Broadcast transaction 검증은 Stage 5의 로컬 Supabase 통합 검증에 남아 있다.
- 공식 아키텍처 문서는 아직 Stage 5에서 실제 schema와 최종 union 계약에 맞춰 갱신해야 한다.

## 다음 단계 영향

- Stage 5 문서에는 winner-only 결과가 점수 필드 없이 `{ winner }`만 저장된다는 계약을 명시해야 한다.
- snapshot의 `scoringRule`은 `matchFormat + pointRule` 파생값이고 `phase`, `scoreMode`, handicap union이 canonical 설정임을 기록해야 한다.
- 로컬 Supabase 검증에서 신규 room, legacy backfill, 최초 mutation v3 전환, CAS 및 Broadcast rollback을 확인해야 한다.

## 승인 요청

- Stage 4 산출물과 검증 결과를 승인하면 Stage 5로 진행한다.
