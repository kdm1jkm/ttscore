# Task #62 Stage 2 완료 보고서

GitHub Issue: [#62](https://github.com/kdm1jkm/ttscore/issues/62)
구현계획서: [`task_62_impl.md`](../plans/task_62_impl.md)
Stage: 2

## 단계 목적

경기 설정·참가자 관리 코드를 `_controls`, 경기 목록·표시·세트 편집 코드를 `_matches`로 분리해 `[roomCode]` 루트의 탐색 비용을 줄인다. `MatchRow`에서만 사용하는 참가자 쌍과 세트 mini-card 표현은 같은 파일로 통합한다.

## 산출물

| 파일 | 변경 요약 |
|---|---|
| `src/app/r/[roomCode]/_controls/` | 경기 설정, 참가자 관리, 실행 제어 파일 9개 이동 |
| `src/app/r/[roomCode]/_matches/` | 경기 목록, 표시, 세트 편집과 공용 match 계산 파일 10개 배치 |
| `src/app/r/[roomCode]/_matches/room-match-row.tsx` | `MatchMemberPair`, `MatchSetMiniCards`, `MatchSetMiniCard` 비공개 컴포넌트 통합 |
| `_room`, `_live`, `m/[matchIndex]`, matrix 소비 파일 | 새 `_controls`, `_matches` 경로를 직접 가리키도록 import 갱신 |
| 관련 테스트 6개 | 이동된 pure model과 고정 소스 경로 갱신 |
| `room-match-member-pair.tsx`, `room-match-set-mini-cards.tsx` | 통합 후 삭제 |

## 본문 변경 정도 / 본문 무손실 여부

- 21개 파일은 기능별 private folder로 이동하고 import만 갱신했다.
- 경기 행 전용 컴포넌트는 기존 JSX, class, ARIA label과 `setScoreDisplay`, `RoomMemberLabel` 사용을 그대로 유지해 한 파일로 옮겼다.
- 공개 model 함수, 상태 전이, server action과 데이터 계약은 변경하지 않았다.
- 추가 하위 폴더와 barrel export를 만들지 않았다.

## 검증 결과

실행 명령:

```bash
rg -n "room-match-(member-pair|set-mini-cards)" src tests
pnpm lint
pnpm test
git diff --check
```

결과:

- OK — 통합·삭제된 경기 행 파일의 잔여 참조가 없다.
- OK — `pnpm lint`: 197개 파일 검사, 오류·수정 없음.
- OK — `pnpm test`: 216개 테스트 통과, 실패 0.
- OK — architecture 테스트에서 dependency 방향, cycle 부재와 client/server 경계가 유지됐다.
- OK — `git diff --check` 경고 없음.
- OK — `_controls` 9개, `_matches` 10개로 분리되고 루트 직접 파일은 31개에서 10개로 감소했다.

## 잔여 위험

- 화면 수동 검증과 production build는 Stage 3 통합 검증에서 수행한다.
- 루트에는 `page.tsx`와 Stage 3에서 `_matrix`로 이동할 현황표 파일 9개가 남아 있다.

## 다음 단계 영향

- Stage 3에서 현황표·순위·matrix 파일 9개를 `_matrix`로 이동하면 루트에 `page.tsx`만 남는다.
- `_room`, `_matches`와 점수 입력에서 matrix 파일을 참조하는 import를 새 경로로 갱신해야 한다.
- 점수 입력의 수동 `useMemo`, 안내 JSX와 불필요한 공개 export를 계획대로 정리한다.
- Stage 3 시작 전 `origin/main` 전진 여부를 다시 확인하고 필요할 때만 rebase한다.

## 승인 요청

- Stage 2 산출물과 검증 결과를 승인하면 Stage 3으로 진행한다.
