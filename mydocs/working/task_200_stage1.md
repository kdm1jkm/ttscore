# 단계 보고서 — Task #200 Stage 1

GitHub Issue: [#200](https://github.com/kdm1jkm/ttscore/issues/200)
수행계획서: [`task_200.md`](../plans/task_200.md)
구현계획서: [`task_200_impl.md`](../plans/task_200_impl.md)
Stage: 1 — CAS mutation lifecycle과 optimistic 수렴

## 단계 목적

client-generated mutation이 CAS conflict 후 같은 logical ID로 재시도될 때 최종 authoritative snapshot이 폐기되는 결함과, 최신 authoritative match 위에 오래된 pending full-match projection이 다시 적용되는 결함을 실패 우선 테스트로 재현하고 최소 수정한다.

## RED 증거

### conflict rejection 뒤 authoritative 폐기

명령:

```bash
node --env-file-if-exists=.env --test tests/domain/room/room-realtime-mutations.test.ts tests/domain/room/room-live-model.test.ts
```

관찰:

- 실패 테스트: `conflict rejection permits the successful retry authoritative snapshot`
- assertion: `1 !== 2`
- 기존 reducer가 conflict rejection에서 mutation ID를 `settledMutationIds`에 넣어 같은 ID의 최종 authoritative revision 2를 무시했다.
- 결과: 24 pass / 1 fail

### 최신 authoritative 뒤 pending full-match 퇴행

명령:

```bash
node --env-file-if-exists=.env --test tests/domain/room/room-live-model.test.ts
```

관찰:

- 실패 테스트: `newer authoritative match supersedes an older pending full-match projection`
- assertion: `true !== false`
- revision 2 authoritative snapshot이 같은 match의 canonical score 2를 전달해도 revision 1 pending `match.updated`가 남아 재적용됐다.
- 결과: 16 pass / 1 fail

## 구현

### conflict를 retry 가능한 상태로 처리

`src/app/r/[roomCode]/_live/room-live-model.ts`에서 rejection reason별 settlement를 분리했다.

- `storage-failed`는 logical mutation의 terminal 실패로 유지한다.
- `broadcast-failed`는 기존처럼 후속 authoritative를 허용한다.
- `conflict`는 pending을 rollback하지만 `seenMutationIds`에서 제거하고 terminal settlement에 넣지 않아 같은 ID의 retry provisional·authoritative를 받을 수 있게 한다.
- server의 기존 contract는 한 logical client mutation ID를 retry 전체에서 유지하므로 변경하지 않았다.

### 최신 authoritative가 포함한 match pending 제거

- authoritative full snapshot이 포함한 match ID 집합을 만든다.
- incoming revision보다 오래된 pending `match.updated` 중 그 snapshot에 포함된 match만 제거한다.
- 다른 target의 pending은 보존한 뒤 기존 순서로 rebase한다.
- 새 event framework나 범용 patch abstraction은 추가하지 않았다.

## 변경 파일

- `src/app/r/[roomCode]/_live/room-live-model.ts`
- `tests/domain/room/room-live-model.test.ts`
- `tests/domain/room/room-realtime-mutations.test.ts`
- `mydocs/working/task_200_stage1.md`

## 검증 결과

```bash
node --env-file-if-exists=.env --test tests/domain/room/room-realtime-mutations.test.ts tests/domain/room/room-live-model.test.ts
```

- 26 pass / 0 fail

```bash
pnpm exec biome check "src/app/r/[roomCode]/_live/room-live-model.ts" tests/domain/room/room-live-model.test.ts tests/domain/room/room-realtime-mutations.test.ts
git diff --check
```

- Biome formatting 차이 1건을 적용한 뒤 재검증한다.
- `git diff --check` 통과.
- LSP fresh diagnostics 요청은 세 파일 모두 3초 freshness timeout이 발생했지만 반환 diagnostics 배열은 0건이었다. Biome과 Node TypeScript test 실행으로 syntax/import/type-loading 경계를 추가 확인했다.

## 범위 판단

- 수행계획서의 DB schema/migration 제외 범위를 유지했다.
- Room event envelope과 server CAS retry는 변경하지 않았다.
- Realtime auth, publisher, provider와 UI caller는 다음 승인된 Stage에서만 변경한다.
- 기존 미추적 `.omo/`는 수정하거나 커밋하지 않는다.

## 다음 단계 영향

Stage 2는 이 Stage의 rejection/authoritative settlement 계약을 보존하면서 active HTTP Broadcast와 browser auth/channel attempt의 무응답을 bounded failure로 만든다.

## 승인 요청

Stage 1 source·test·보고서 검증 결과를 승인하면 Stage 2의 Broadcast deadline RED 테스트로 진행한다.
