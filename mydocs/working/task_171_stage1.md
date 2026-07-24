# Task #171 Stage 1 보고서

GitHub Issue: [#171](https://github.com/kdm1jkm/ttscore/issues/171)
구현계획서: [`task_171_impl.md`](../plans/task_171_impl.md)
Stage: 1

## 단계 목적

Realtime match score 관련 FE/BE 공통 계약을 `src/domain`으로 분리해 FE client 계약 파일이 `@/server/rooms` 타입을 참조하지 않도록 정리한다. local adapter는 제품 동작 요구가 아직 없으므로 새 concrete 구현 없이 기존 port/mock 경계로 유지한다.

## 산출물

| 파일 | 변경 요약 |
|---|---|
| `src/domain/room-match-results.ts` | match score mutation input/result 공통 타입 추가 |
| `src/server/room-application-service.ts` | match mutation 타입 정의를 domain contract import로 대체 |
| `src/server/rooms.ts` | match mutation 타입 import/export를 domain contract 기준으로 변경 |
| `src/app/actions/room-action-mutators.ts` | `MatchDraftSaveResult`를 domain contract에서 참조 |
| `src/app/actions/room-match-input.ts` | 서버 타입 대신 domain contract를 입력 parser 기준 타입으로 사용 |
| `src/app/r/[roomCode]/m/[matchIndex]/match-score-port.ts` | FE port의 서버 타입 참조 제거 |
| `src/app/r/[roomCode]/m/[matchIndex]/match-score-sync-model.ts` | FE sync model의 서버 타입 참조 제거 |
| `tests/architecture/client-component-boundaries.test.ts` | match score client contract가 server module을 import하지 않는 회귀 테스트 추가 |

## 본문 변경 정도 / 본문 무손실 여부

코드 변경이다. 런타임 동작은 보존하고 타입 소유 위치만 `server`에서 `domain`으로 이동했다. 기존 server wrapper API 이름은 유지했다.

## 검증 결과

실행 명령:

```bash
node --env-file-if-exists=.env --test tests/architecture/architecture-boundaries.test.ts tests/architecture/client-component-boundaries.test.ts
git diff --check
```

결과:

- OK: architecture/client boundary 테스트 7개 통과, 실패 0개.
- OK: `git diff --check` 출력 없음.
- 확인: `src/app/r/[roomCode]/m/[matchIndex]/match-score-port.ts`, `match-score-sync-model.ts`, `src/app/actions/room-match-input.ts`에서 `@/server/rooms`, `@/server`, `server/rooms` 패턴 없음.

## 잔여 위험

- Stage 3에서 action result warning을 추가할 때 common contract가 다시 커질 수 있다. FE/BE 공통 serializable shape만 추가한다.

## 다음 단계 영향

- Stage 2는 정리된 contract 위에서 FE Realtime diagnostic state를 추가한다.
- local adapter는 새 구현하지 않는 판단을 Stage 4 최종 보고서에도 기록한다.

## 승인 요청

- 작업지시자가 “최종보고서까지 실행”을 지시했으므로 Stage 1 산출물과 검증 결과를 기록하고 Stage 2로 계속 진행한다.
