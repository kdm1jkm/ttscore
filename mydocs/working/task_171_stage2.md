# Task #171 Stage 2 보고서

GitHub Issue: [#171](https://github.com/kdm1jkm/ttscore/issues/171)
구현계획서: [`task_171_impl.md`](../plans/task_171_impl.md)
Stage: 2

## 단계 목적

FE Realtime adapter가 보고하는 비민감 diagnostic을 Provider/store/state/UI까지 연결해 구독/auth 실패를 사용자가 관찰할 수 있게 한다.

## 산출물

| 파일 | 변경 요약 |
|---|---|
| `src/app/r/[roomCode]/_live/room-realtime-port.ts` | diagnostic 메시지 매핑 추가 |
| `src/app/r/[roomCode]/_live/room-live-model.ts` | `realtimeDiagnostic` 상태와 diagnostic event 처리 추가 |
| `src/app/r/[roomCode]/_live/room-live-store.ts` | `receiveDiagnostic` store action 추가 |
| `src/app/r/[roomCode]/_live/room-live-provider.tsx` | `onDiagnostic`을 store action으로 연결 |
| `src/app/r/[roomCode]/_room/room-client.tsx` | 기존 `Notice` 패턴으로 Realtime diagnostic 표시 |
| `tests/domain/room/room-live-model.test.ts` | diagnostic state 저장과 live event 수신 시 해제 검증 추가 |

## 본문 변경 정도 / 본문 무손실 여부

코드 변경이다. 기존 Realtime 수신/optimistic rebase 동작은 보존하고 diagnostic 상태만 추가했다. 메시지는 auth/session/subscribe code와 subscribe status만 사용해 민감 정보를 노출하지 않는다.

## 검증 결과

실행 명령:

```bash
node --env-file-if-exists=.env --test tests/domain/room/room-realtime-lifecycle.test.ts tests/domain/room/room-live-model.test.ts tests/architecture/client-component-boundaries.test.ts
git diff --check
```

결과:

- OK: client boundary, room live model, room realtime lifecycle 테스트 21개 통과, 실패 0개.
- OK: `git diff --check` 출력 없음.

## 잔여 위험

- UI 메시지는 연결 실패를 관찰 가능하게 만들지만 자동 재구독 정책은 바꾸지 않았다. 재구독 정책은 별도 task가 필요하다.

## 다음 단계 영향

- Stage 3는 저장 성공과 Broadcast 실패를 구분하는 server action 결과 warning을 FE score sync에 연결한다.

## 승인 요청

- 작업지시자가 “최종보고서까지 실행”을 지시했으므로 Stage 2 산출물과 검증 결과를 기록하고 Stage 3으로 계속 진행한다.
