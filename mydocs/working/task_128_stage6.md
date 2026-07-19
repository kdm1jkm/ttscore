# Task #128 Stage 6 보고서

GitHub Issue: [#128](https://github.com/kdm1jkm/ttscore/issues/128)
구현계획서: [`task_128_impl.md`](../plans/task_128_impl.md)
Stage: 6

## 단계 목적

경기방 aggregate snapshot의 전역 상태 범위를 확장해 `archived`를 DB SOT에서 복원·저장하고 authoritative Realtime snapshot과 클라이언트 Zustand snapshot까지 동일하게 전달한다. 기존 저장 문서와 기존 Realtime payload의 호환성을 유지하면서 이후 archive mutation이 사용할 계약을 먼저 확정한다.

## 산출물

| 파일 | 변경 요약 |
|---|---|
| `src/domain/room-types.ts` | `RoomSnapshot.room.archived`를 canonical client snapshot에 추가했다. |
| `src/domain/room-document.ts` | `RoomDocument.room.archived`를 boolean aggregate 상태로 정의하고 기본값을 `false`로 지정했다. |
| `src/domain/room-document-codec.ts` | 구버전·archived 누락 v3 문서를 `false`로 복원하고 JSONB `settings.archived`에 기록한다. |
| `src/domain/room-events.ts` | authoritative Realtime snapshot schema에 `archived`를 추가했다. |
| `src/server/room-snapshot-projector.ts` | DB 문서의 `archived`를 접속자 snapshot과 authoritative snapshot에 투영한다. |
| `src/server/room-application-service.ts` | 신규 경기방 aggregate의 초기 `archived: false`를 명시했다. |
| `src/app/r/[roomCode]/_live/room-live-model.ts` | authoritative snapshot 수신 시 Zustand room snapshot의 `archived`를 교체한다. |
| `tests/domain/room/room-document.test.ts` | 구버전 기본값과 archived JSONB round-trip을 검증한다. |
| `tests/domain/room/room-events.test.ts` | authoritative snapshot의 archived schema 전달을 검증한다. |
| `tests/domain/room/room-live-model.test.ts` | authoritative archived 상태가 client snapshot에 반영되는지 검증한다. |
| `tests/domain/match/match-score-sync-model.test.ts` | canonical match snapshot fixture를 확장했다. |
| `docs/architecture.md` | aggregate snapshot과 authoritative Realtime 범위에 archived 정책을 문서화했다. |
| `mydocs/plans/task_128_impl.md` | Stage 6 산출물·검증·의존성을 계획서에 기록했다. |

## 본문 변경 정도 / 본문 무손실 여부

코드·아키텍처 문서 변경이다. 기존 v1/v2 저장 형식은 수정하지 않고 읽을 때 `archived: false`를 보정한다. v3 metadata typed column과 RPC 인자는 확장하지 않고 기존 JSONB `settings` aggregate에 값을 저장해 현재 저장 경계를 유지했다. archive mutation/API/UI 자체는 추가하지 않았으며, 이번 Stage에서는 이후 동작이 사용할 snapshot·storage·Realtime 계약만 확장했다.

## 검증 결과

실행 명령:

```powershell
node_modules/.bin/biome.cmd check src tests scripts next.config.ts postcss.config.mjs
node_modules/.bin/tsc.CMD --noEmit
node --env-file-if-exists=.env --test tests/**/*.test.ts
node_modules/.bin/next.cmd build
git diff --check
```

결과:

- OK — Biome: 230개 파일 검사 통과.
- OK — TypeScript: `node_modules/.bin/tsc.CMD --noEmit` 통과.
- OK — 전체 테스트: 341 pass / 0 fail.
- OK — Next.js 16.2.10 production build 성공.
- OK — `git diff --check`: whitespace 오류 없음.
- OK — 저장 codec 기본값·JSONB round-trip, strict authoritative schema, Zustand merge를 Stage 전용 테스트로 확인했다.

## 잔여 위험

- archive mutation/API/UI는 범위에 포함하지 않았으므로 실제 archive 전환을 수행하는 사용자 흐름은 후속 Stage에서 구현해야 한다.
- 기존 `archived` 누락 문서는 `false`로 복원되며, 해당 문서가 다른 mutation으로 저장될 때 JSONB settings에 canonical `archived: false`가 기록된다.
- authoritative snapshot은 기존 정책대로 DB 저장 성공 후 전송되며, Realtime 재연결 자체가 DB를 다시 조회하지 않는 경계는 유지된다.

## 다음 단계 영향

- Stage 6 승인 후 `task-final-report` 절차로 최종 보고서와 PR #131 갱신을 진행한다.
- 최종 보고에는 aggregate snapshot의 `archived` 확장, 341개 테스트, 230개 파일 린트, TypeScript와 production build 결과를 반영한다.

## 승인 요청

- Stage 6 산출물과 검증 결과를 승인하면 Task #128 최종 보고 및 기존 PR #131 갱신 절차로 진행한다.
