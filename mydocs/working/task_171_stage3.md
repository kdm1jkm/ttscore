# Task #171 Stage 3 보고서

GitHub Issue: [#171](https://github.com/kdm1jkm/ttscore/issues/171)
구현계획서: [`task_171_impl.md`](../plans/task_171_impl.md)
Stage: 3

## 단계 목적

BE persistence 성공과 Realtime Broadcast 실패를 분리하는 기존 정책을 유지하면서, match score 저장 결과에 실시간 반영 지연 warning을 담아 FE가 사용자에게 저장 성공과 Realtime 지연을 구분해 보여줄 수 있게 한다.

## 산출물

| 파일 | 변경 요약 |
|---|---|
| `src/domain/room-match-results.ts` | `MatchDraftSaveWarning`과 `realtimeWarning` contract 추가 |
| `src/server/room-application-service.ts` | match mutation 결과에 Broadcast delivery 실패 warning 매핑 추가 |
| `src/app/r/[roomCode]/m/[matchIndex]/use-match-score-sync.ts` | 저장 성공 후 Broadcast 지연 warning 메시지 표시 |
| `tests/domain/room/room-realtime-mutations.test.ts` | match 저장 결과가 Broadcast 실패 warning을 노출하는 회귀 테스트 추가 |

## 본문 변경 정도 / 본문 무손실 여부

코드 변경이다. 저장 실패는 기존 오류 처리 경로를 유지하고, 저장 성공 후 Broadcast 실패만 `broadcast-delayed` warning으로 표시한다. DB 저장과 Direct Broadcast 분리 정책은 변경하지 않았다.

## 검증 결과

실행 명령:

```bash
node --env-file-if-exists=.env --test tests/domain/room/room-realtime-mutations.test.ts tests/integration/supabase/realtime-publish.test.ts
git diff --check
```

결과:

- OK: room realtime mutations, supabase realtime publish 테스트 15개 통과, 실패 0개.
- OK: `git diff --check` 출력 없음.

## 잔여 위험

- warning은 match score 저장 경로에 우선 적용했다. setup form action처럼 반환값을 UI가 소비하지 않는 mutation은 기존 정책을 유지한다.

## 다음 단계 영향

- Stage 4 통합 검증에서 architecture, FE diagnostic, BE delivery 테스트를 함께 실행한다.
- 최종 보고서에 local adapter 제외 판단과 warning 정책 범위를 명시한다.

## 승인 요청

- 작업지시자가 “최종보고서까지 실행”을 지시했으므로 Stage 3 산출물과 검증 결과를 기록하고 최종 검증/보고로 계속 진행한다.
