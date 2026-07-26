# Task #174 Stage 4 보고서 — 세부 점수 입력과 점수판 재설계

GitHub Issue: [#174](https://github.com/kdm1jkm/ttscore/issues/174)
구현계획서: [`task_174_impl.md`](../plans/task_174_impl.md)
Stage: 4

## 단계 목적

세부 점수 입력의 탐색·상태·점수 조작·진행 action을 의도별 영역으로 분리하고 숫자 입력부를 compact하게 줄였다. 점수판은 편집 control을 제거하고 두 선수의 현재 점수, 세트, 서브를 하나의 실제 점수판형 surface로 통합했다.

## 산출물

| 파일 | 변경 요약 |
|---|---|
| `src/app/r/[roomCode]/m/[matchIndex]/match-input-client.tsx` | 입력 화면을 toolbar·set rail·상태·score control·action 5영역으로 재배치 |
| `src/app/r/[roomCode]/m/[matchIndex]/match-input-layout.tsx` | set rail과 화면 utility 분리, 입력·점수판 toolbar 및 하단 action 정돈 |
| `src/app/r/[roomCode]/m/[matchIndex]/match-score-controls.tsx` | 큰 4:3 score card를 최대 7rem의 compact 숫자 입력부와 인접 ±1 control로 축소 |
| `src/app/r/[roomCode]/m/[matchIndex]/match-read-only-screen.tsx` | 선수·point·set·serve와 세트별 점수를 단일 scoreboard surface로 통합 |
| `src/app/r/[roomCode]/m/[matchIndex]/winner-only-match-layout.tsx` | 분리된 공통 toolbar·set rail 적용과 safe-area 보정 |
| `tests/ui/detailed-score-ux.test.ts` | 세부입력 영역 분리, compact score, 통합 점수판, safe-area 계약 추가 |
| `tests/ui/room-access-ui.test.ts` | 현재 point와 set fallback의 분리된 점수판 계산 계약 갱신 |

## 구현 결과

- set rail은 가로 내부 scroll을 사용해 낮은 landscape에서 여러 줄로 밀리지 않도록 했다.
- 돌아가기와 점수판 전환은 상단 toolbar, 좌우·서브 교체는 하단 보조 action, 다음 세트는 하단 primary action으로 분리했다.
- 양쪽 score control은 최대 112×112px이며 낮은 landscape에서는 112×56px로 줄어든다. 직접 점수 입력과 ±1 조작은 같은 선수 묶음 안에 유지했다.
- 점수판은 양 선수 card를 분리하지 않고 border-2 단일 board 안에서 맞대는 구조로 바꿨다. 현재 point를 주 점수로, set score와 세트별 점수를 하단 보조 정보로 표시한다.
- 현재 서브는 해당 선수 영역에 표시하고 scoreboard에는 점수 입력·증감·교체·다음 세트 control을 렌더링하지 않는다.
- input·scoreboard·winner-only canvas에 safe-area inset을 반영했다.
- `viewMode`, 점수 저장·동기화, 서브 계산, 좌우 preference, 다음 세트 model, fullscreen hook, view access와 완료 fallback은 변경하지 않았다.

## 본문 변경 정도 / 본문 무손실 여부

기존 전환·조작 문구만 재배치했고 새 설명문을 추가하지 않았다. domain model, Server Action, Realtime·저장 port와 access 판정은 무손실이다. winner-only는 공통 rail·toolbar API 변경에 필요한 layout 보정 외 판정·문구·저장을 변경하지 않았다.

## 검증 결과

실행 명령:

```bash
node --env-file-if-exists=.env --test tests/domain/match/match-input-sets-model.test.ts tests/domain/match/match-read-only-model.test.ts tests/domain/match/match-score-sync-model.test.ts tests/domain/match/score-keypad.test.ts tests/domain/match/match-serve-display.test.ts tests/ui/detailed-score-ux.test.ts tests/ui/room-access-ui.test.ts tests/ui/scoreboard-fullscreen.test.ts tests/ui/winner-only-ux-acceptance.test.ts
pnpm lint
pnpm build
git diff --check
```

결과:

- OK — targeted: 41 tests, 8 suites, pass 41, fail 0
- OK — `pnpm lint`: Biome 303 files, warning/error 0
- OK — `pnpm build`: Next.js 16.2.10 compile·TypeScript·static generation 성공
- OK — `git diff --check`: 경고 없음

로컬 Supabase production browser fixture:

- 6명과 긴 이름을 사용한 detailed room 생성 및 M1 진입 성공
- 직접 입력 10점, ±1, 서브 교체, 좌우 교체, 세트 완료 후 자동 진행, 재진입 저장 확인
- 입력 → 점수판 → 입력 복귀에서 set·point·serve와 좌우 preference 유지 확인
- edit scoreboard와 view access scoreboard 모두 통합 board, 현재 point, set score, 세트별 점수, 현재 서브 확인
- scoreboard에서 점수 수정·±1·좌우·서브·다음 세트 control 0개 확인
- 320×568, 375×667, 568×320, 768×900, 1280×900에서 입력·점수판 horizontal overflow 0, clipped control 0, control overlap 0 확인
- 동일 viewport에서 score 입력부 112px 이하, 낮은 landscape 높이 56px 확인
- Stage 3 잔여 확인도 함께 수행해 현황·경기 page horizontal overflow 0, 내부 table scroll, sticky 위치, 경기 결과 action 높이 44px 확인
- 검증 후 10174 listener와 `ttscore-local-final-174` Compose project·임시 경기 데이터 종료 확인

최초 production build는 `.env.local` 생성 전에 실행해 client public Supabase 환경값이 없는 bundle이 만들어졌다. 브라우저 console의 `Supabase public environment is not configured`를 확인한 뒤 로컬 환경값을 생성하고 같은 source를 재빌드해 정상 room·Realtime 화면을 검증했다. 제품 코드 실패는 아니며 최종 검증에서는 환경 생성 후 build 순서를 사용한다.

## 잔여 위험

- in-app browser는 coarse pointer를 모사하지 않아 실제 mobile fullscreen 진입은 실행하지 못했다. fullscreen 지원 판정은 unit test로 통과했으며 Stage 5에서 가능한 범위의 전환·해제 계약을 다시 확인한다.
- 완료 경기의 set fallback은 domain·source contract로 통과했으며 실제 완료 room은 Stage 5 통합 시나리오에서 확인한다.

## 다음 단계 영향

- Stage 5는 source를 확대하지 않고 홈·설정·현황·경기·세부입력·점수판, theme·keyboard·zoom·reduced-motion과 winner-only를 통합 검증한다.
- 작업지시자가 최종 보고서까지 사전 승인했으므로 별도 단계 대기 없이 Stage 5로 진행한다.
