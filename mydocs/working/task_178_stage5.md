# Task #178 Stage 5 — 점수판 고정 비율과 주변 여백 적용

GitHub Issue: [#178](https://github.com/kdm1jkm/ttscore/issues/178)
구현계획서: [`task_178_impl.md`](../plans/task_178_impl.md)
Stage: 5

## 단계 목적

점수판 surface가 viewport를 가득 채우며 화면 방향에 따라 늘어나던 구조를 제거했다. 선수명·네 점수 카드·하단 보조 정보를 포함한 점수판은 자체 `3:2` 종횡비와 `72rem` 최대 폭을 유지하고, 가용 너비와 높이 중 먼저 제한되는 축에 맞춰 비례 축소된다. 남는 공간은 세로·가로·정사각형 화면에서 점수판 주변 여백으로 사용한다.

## 산출물

| 파일 | 변경 요약 |
|---|---|
| `src/app/r/[roomCode]/m/[matchIndex]/match-read-only-screen.tsx` | 점수판 section size container, surface `3:2`, `min(100%,150cqh,72rem)` 너비, 좁은 가로 화면의 하단 정보 두 줄 배치 적용 |
| `tests/ui/detailed-score-ux.test.ts` | 고정 비율·크기 산식·viewport 전체 확장 제거·낮은 화면 한 줄 강제 제거 계약 추가 |
| `mydocs/feedback/task_178_feedback.md` | 화면 방향과 독립된 점수판 비율 및 주변 여백 피드백 기록 |
| `mydocs/plans/task_178.md` | 고정 비율 설계·Stage 5·수용 기준·위험 추가 |
| `mydocs/plans/task_178_impl.md` | Stage 5 산출물·구현·검증·커밋 계획 추가 |
| `mydocs/working/task_178_stage5.md` | Stage 5 구현·수치 측정·시각 검증 결과 기록 |

## 본문 변경 정도 / 본문 무손실 여부

점수판의 데이터, DOM 순서, 네 카드 내부 비율, TTScore semantic 색상, 접힘선 부재, toolbar와 입력·fullscreen 동작은 변경하지 않았다. 바깥 점수판 surface의 크기 계산과 좁은 가로 화면에서 하단 정보가 모두 보이게 하는 grid 흐름만 수정했다. `match-score-controls.tsx`는 Task #178 분기 기준에서 변경되지 않았다.

## 검증 결과

실행 명령:

```bash
node --env-file-if-exists=.env --test tests/domain/match/match-read-only-model.test.ts tests/domain/match/match-score-sync-model.test.ts tests/match-serve-display.test.ts tests/ui/detailed-score-ux.test.ts tests/ui/room-access-ui.test.ts tests/ui/scoreboard-fullscreen.test.ts
pnpm test
pnpm lint
pnpm build
git diff --exit-code 5d0658df -- ':(literal)src/app/r/[roomCode]/m/[matchIndex]/match-score-controls.tsx'
git diff --check
```

결과:

- OK — targeted 26개 테스트가 모두 통과했다.
- OK — 전체 491개 테스트가 모두 통과했다.
- OK — lint가 303개 파일을 오류 없이 검사했다.
- OK — Next.js 16.2.10 production build와 TypeScript 검사가 통과했다.
- OK — 설치된 Next.js 16.2.10 CSS 가이드에 따라 기존 Tailwind utility 경로를 사용했고 production CSS 생성이 통과했다.
- OK — `match-score-controls.tsx`는 Task #178 분기 기준 commit `5d0658df`에서 변경되지 않았다.
- OK — `git diff --check`가 경고 없이 통과했다.

실제 CSS bounding box 측정:

| viewport | section | 점수판 surface | 계산 비율 | 남는 공간 |
|---|---:|---:|---:|---|
| 375×667 세로 | 359×599 | 359×239.328 | 1.500033 | 위 179.828px / 아래 179.844px |
| 568×320 가로 | 552×258 | 387×258 | 1.500000 | 좌 82.5px / 우 82.5px |
| 768×768 정사각형 | 744×692 | 744×496 | 1.500000 | 위 98px / 아래 98px |
| 1280×720 데스크톱 | 1256×644 | 966×644 | 1.500000 | 좌 145px / 우 145px |

- OK — 네 viewport 모두 document width·height가 viewport와 같아 page-level overflow가 없다.
- OK — 568×320의 하단 정보는 두 줄로 배치되며 세트 이력 container `width`와 `scrollWidth`가 모두 367px이고 S1~S5가 전부 보인다.
- OK — 임시 `/task178-preview`, 포트 10178·10179의 listener, Next.js·Edge process와 전용 Edge profile을 제거했다.

시각 증거:

- `C:/Users/kdm1j/.codex/visualizations/2026/07/26/019fa049-fa22-7b11-9aff-be7176013c8a/task178-stage5-portrait.png`
- `C:/Users/kdm1j/.codex/visualizations/2026/07/26/019fa049-fa22-7b11-9aff-be7176013c8a/task178-stage5-landscape.png`
- `C:/Users/kdm1j/.codex/visualizations/2026/07/26/019fa049-fa22-7b11-9aff-be7176013c8a/task178-stage5-square.png`
- `C:/Users/kdm1j/.codex/visualizations/2026/07/26/019fa049-fa22-7b11-9aff-be7176013c8a/task178-stage5-desktop.png`

## 잔여 위험

- 앱 내 브라우저 연결은 로컬 kernel asset 경로 오류로 사용할 수 없어 헤드리스 Edge CDP로 동일 URL의 bounding box와 screenshot을 검증했다.
- `cqh` container query unit을 지원하지 않는 오래된 browser에서는 높이 기반 상한이 적용되지 않을 수 있다. 현재 production 검증 대상인 최신 Edge에서는 정상 동작하며 기존 점수판 기능에는 영향이 없다.

## 다음 단계 영향

- 기존 최종보고서를 Stage 5의 고정 비율, 주변 여백, 하단 정보 보정과 최신 수치 검증에 맞춰 갱신한다.
- 원격 push, PR 생성과 merge는 별도 승인 전에는 진행하지 않는다.

## 승인 요청

- 작업지시자가 최종보고서까지 사전 승인했고 Stage 5 보정을 명시했으므로 산출물과 검증 결과를 커밋한 뒤 최종보고서를 갱신한다.
