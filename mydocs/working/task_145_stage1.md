# Task #145 Stage 1 보고서 — Realtime baseline 정합성 보강

GitHub Issue: [#145](https://github.com/kdm1jkm/ttscore/issues/145)
구현계획서: [`task_145_impl.md`](../plans/task_145_impl.md)
Stage: 1

## 단계 목적

`room-live-model`의 provisional event 처리에서 `baseRevision`을 검사하지 않아, 최신 authoritative snapshot 이후 늦게 도착한 stale provisional delta가 현재 화면을 임시로 과거 상태로 덮을 수 있는 위험을 제거했다. Stage 2~3의 delta+value 계약과 local optimistic overlay가 안전하게 올라갈 수 있도록 baseline reducer 정책을 먼저 고정했다.

## 산출물

| 파일 | 변경 요약 |
|---|---|
| `src/app/r/[roomCode]/_live/room-live-model.ts` | provisional event 적용 전 `event.baseRevision !== state.revision`이면 pending 등록 없이 무시하도록 gating 추가 |
| `tests/domain/room/room-live-model.test.ts` | stale provisional이 최신 authoritative 상태를 덮지 않는 테스트와 future provisional을 normal path에서 임의 적용하지 않는 테스트 추가 |
| `mydocs/working/task_145_stage1.md` | Stage 1 산출물과 검증 결과 기록 |

## 본문 변경 정도 / 본문 무손실 여부

코드 변경은 Realtime reducer의 provisional branch에 한정했다. 기존 room mismatch, duplicate mutation, rejected rollback, `broadcast-failed` 후 authoritative 수렴, stale authoritative 처리, full snapshot replacement 경계는 유지했다. normal path에 DB fetch, `router.refresh()`, recovery query를 추가하지 않았다.

## 검증 결과

실행 명령:

```bash
node --env-file-if-exists=.env --test tests/domain/room/room-live-model.test.ts
node --env-file-if-exists=.env --test tests/architecture/client-component-boundaries.test.ts
git diff --check
```

결과:

- OK — `tests/domain/room/room-live-model.test.ts`: 9 tests / 0 fail. 신규 stale/future provisional 테스트 포함 통과.
- OK — `tests/architecture/client-component-boundaries.test.ts`: 2 tests / 0 fail. route 내부 DB 재조회·중복 client entry 경계 회귀 없음.
- OK — `git diff --check`: 출력 없음.

## 잔여 위험

- future provisional을 무시하면 다른 client의 임시 반영이 늦어질 수 있다. 이번 Stage 정책은 잘못된 baseline에 delta를 적용하지 않는 정합성을 우선하고 authoritative snapshot으로 수렴하는 방향이다.
- local optimistic dedupe와 client/server mutation correlation은 아직 구현하지 않았다. Stage 3에서 이어서 처리한다.

## 다음 단계 영향

- Stage 2는 세부 점수 payload에 `delta`, target `score`, observed/base score를 함께 보내는 계약을 구현한다.
- Stage 3 local optimistic overlay는 이번 Stage의 `baseRevision === state.revision` 조건을 전제로 local pending과 server provisional echo를 dedupe해야 한다.

## 승인 요청

- Stage 1 산출물과 검증 결과는 사전 승인된 Stage 1~4 진행 범위에 포함되므로, 같은 승인 범위 안에서 Stage 2로 진행한다.
