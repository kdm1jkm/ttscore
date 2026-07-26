# Task #174 Stage 3 보고서 — 현황과 경기 화면 경량 정돈

GitHub Issue: [#174](https://github.com/kdm1jkm/ttscore/issues/174)
구현계획서: [`task_174_impl.md`](../plans/task_174_impl.md)
Stage: 3

## 단계 목적

현황 matrix·모바일 집계표와 경기 table의 기존 정보 구조와 상태 표현을 유지하면서 표면, 간격, sticky 경계와 결과 진입의 touch·focus 영역을 가볍게 정돈했다.

## 산출물

| 파일 | 변경 요약 |
|---|---|
| `src/app/r/[roomCode]/_room/room-view-sections.tsx` | 현황 matrix와 모바일 집계표 사이 간격 정돈 |
| `src/app/r/[roomCode]/_matrix/room-matrix.tsx` | matrix 외곽 surface·경계·sticky 선수 열 구분 강화 |
| `src/app/r/[roomCode]/_matrix/room-matrix-cell.tsx` | 결과 진입 링크의 전체 cell hit area와 focus-visible 확보 |
| `src/app/r/[roomCode]/_matrix/room-matrix-summary.tsx` | 모바일 집계표 surface와 header 밀도 통일 |
| `src/app/r/[roomCode]/_matches/room-match-table.tsx` | 경기 table surface와 header 밀도 통일 |
| `src/app/r/[roomCode]/_matches/room-match-row.tsx` | 결과 action touch target과 set mini control 간격 보정 |
| `tests/ui/room-access-ui.test.ts` | 읽기·편집 결과 링크와 최소 interaction area 계약 보강 |

## 구현 결과

- matrix, 집계표, 경기 table에 같은 radius·border·surface를 적용해 한 화면의 시각 밀도를 맞췄다.
- sticky 선수 열의 경계를 얇은 inset shadow로 분리해 가로 scroll 중 열 경계를 읽기 쉽게 했다.
- matrix의 작게 보이는 결과 chip은 시각 크기를 키우지 않고 전체 match cell을 링크 hit area로 사용한다.
- 경기 결과 action은 최소 높이·너비 44px을 확보했고 set mini control은 간격과 최소 크기를 보정했다.
- tab·sort·share 조건, matrix·table의 semantic 구조, 선수·매치·세트 정보 순서와 상태 판정은 변경하지 않았다.
- 새 설명 문구, legend, badge와 별도 card를 추가하지 않았다.

## 본문 변경 정도 / 본문 무손실 여부

className과 결과 링크의 내부 시각 span 구조만 변경했다. 사용자 문구, 입력 action, sort·상태·집계 계산과 set editor 동작은 무손실이다.

## 검증 결과

실행 명령:

```bash
node --env-file-if-exists=.env --test tests/ui/room-access-ui.test.ts tests/ui/room-tabs.test.ts tests/ui/room-view-preferences.test.ts tests/domain/room/room-matrix-cell-display.test.ts tests/domain/room/room-matrix-cell-tone.test.ts tests/domain/match/room-match-display.test.ts
node --env-file-if-exists=.env --test tests/ui/room-access-ui.test.ts tests/ui/winner-only-ux-acceptance.test.ts tests/domain/room/room-matrix-cell-display.test.ts tests/domain/room/room-matrix-cell-tone.test.ts tests/domain/room/room-matrix-view-data.test.ts tests/domain/room/room-matrix-aggregates.test.ts
pnpm lint
git diff --check
```

결과:

- OK — 계획서 targeted: 30 tests, 6 suites, pass 30, fail 0
- OK — 보강 targeted: 23 tests, 6 suites, pass 23, fail 0
- OK — `pnpm lint`: Biome 302 files, warning/error 0
- OK — `git diff --check`: 경고 없음
- OK — 결과 링크의 편집·읽기 문구, 전체 matrix cell focus target, 경기 결과 44px action source contract 확인

실데이터가 필요한 긴 이름·다수 참가자 viewport 확인은 Stage 5의 local Supabase 통합 fixture에서 홈·설정·세부입력과 함께 수행한다. 이 확인 전에는 page-level overflow와 sticky 실제 동작을 최종 성공으로 간주하지 않는다.

## 잔여 위험

- 긴 이름과 많은 참가자를 포함한 320px·375px·768px·1024px·1280px 실제 브라우저 확인이 남아 있다.
- 전체 cell 링크로 넓힌 matrix hit area가 scroll gesture를 방해하지 않는지 touch viewport에서 확인해야 한다.

## 다음 단계 영향

- Stage 4는 현황·경기 소스를 더 수정하지 않고 상세 점수 입력·점수판의 UI 구조에 집중한다.
- 작업지시자가 최종 보고서까지 사전 승인했으므로 별도 단계 대기 없이 Stage 4로 진행한다.
