# Task #178 Stage 3 보고서 — 반응형·테마·상태 통합 검증

GitHub Issue: [#178](https://github.com/kdm1jkm/ttscore/issues/178)
구현계획서: [`task_178_impl.md`](../plans/task_178_impl.md)
Stage: 3

## 단계 목적

Stage 2 점수판을 production build와 실제 브라우저 렌더링으로 검증하고, 작은 viewport에서 발견된 가시 영역 문제를 승인 범위 안에서 보정했다. 반응형·테마·접근성·공유 fallback·입력 화면 무변경을 통합 확인하고 검증 서버와 임시 route를 제거했다.

## 산출물

| 파일 | 변경 요약 |
|---|---|
| `src/app/r/[roomCode]/m/[matchIndex]/match-read-only-screen.tsx` | 상위 fixed canvas·grid·board에 `min-w-0`을 전파해 실제 320px 축소 보장 |
| `mydocs/working/task_178_stage3.md` | production·browser·theme·viewport·종료 검증 결과 기록 |

검증용 `src/app/task178-preview/page.tsx`는 정적 props로 실제 `MatchReadOnlyScreen`을 렌더링하기 위해 일시적으로 사용했으며 검증 후 파일과 빈 디렉터리를 제거했다. 최종 production build route 목록에 preview route가 없음을 확인했다.

## 본문 변경 정도 / 본문 무손실 여부

코드 작업이므로 문서 본문 무손실은 해당 없음이다. Stage 3 제품 변경은 `match-read-only-screen.tsx`의 폭 축소 가능성 보강으로 제한했다. 카드 순서·비율·색상·데이터 계산과 입력 화면은 변경하지 않았다.

보존한 계약:

- `포인트 A | 세트 A | 세트 B | 포인트 B` DOM 순서
- `1fr | 0.6fr | 0.6fr | 1fr`, 세트 카드 `2/3` 높이
- `scoreboardScore ?? setScore`, `setWinsForDisplay`, `swapped`, serve 표시
- toolbar·safe-area·입력 복귀·fullscreen 버튼
- 입력 화면·#137·도메인·저장·Realtime 무변경

## 검증 결과

실행 명령:

```bash
pnpm test
pnpm lint
pnpm build
pnpm start -p 10178
git diff --exit-code 5d0658df...HEAD -- ':(literal)src/app/r/[roomCode]/m/[matchIndex]/match-score-controls.tsx'
git diff --check
git status --short
```

자동 검증 결과:

- OK — `pnpm test`: 491 tests, 82 suites, 491 pass, 0 fail.
- OK — `pnpm lint`: 303 files 검사, 수정·오류 없음.
- OK — `pnpm build`: Next.js 16.2.10 production build·TypeScript·6개 static page generation 성공.
- OK — 최종 route 목록에 검증용 `/task178-preview` 없음.
- OK — `match-score-controls.tsx`는 Task #178 분기 기준 commit `5d0658df`부터 무변경.
- OK — `git diff --check`: 공백 오류 없음.

production server:

- 포트: Task #178 고정 포트 `10178`
- `GET /health`: HTTP 200, `{"status":"ok"}`
- 검증용 preview SSR: HTTP 200, 선수명·현재 서브·입력 복귀 문구 확인
- 종료: pnpm parent와 Next.js node listener를 모두 종료하고 포트 10178 listener 부재 확인

브라우저 시각 검증:

- 브라우저 자동화 플러그인 런타임은 로컬 kernel asset 경로 오류로 시작되지 않았다. 대안으로 설치된 Microsoft Edge headless와 Chrome DevTools Protocol device emulation을 사용했다.
- 320×568 light: `window.innerWidth=320`, `document.documentElement.scrollWidth=320`. visible overflow 없음. 네 카드·입력 복귀·fullscreen 버튼·선수명·하단 rail 표시.
- 568×320 dark: `innerWidth=568`, `scrollWidth=568`. 낮은 landscape에서 네 카드와 toolbar·하단 rail이 한 화면에 표시.
- 768×1024 blue: `innerWidth=768`, `scrollWidth=768`. 긴 선수명, 좌우 포인트, 중앙 세트 비율 유지.
- 1280×720 mono: `innerWidth=1280`, `scrollWidth=1280`. desktop 확장과 중앙 세트 축소 비율 유지.
- 1280 desktop의 200% 확대 등가인 640 CSS px에서도 네 카드와 toolbar·하단 rail이 잘림 없이 표시.
- CDP overflow inventory에서 `sr-only` 1px 요소만 내부 text overflow로 보고됐으며 visible layout overflow는 없었다.

테마 계산값:

- dark set card: background `rgb(251, 191, 36)`, foreground `oklch(0.125529 0.0246652 84.4152)`
- blue set card: background `rgb(245, 158, 11)`, foreground `oklch(0.115289 0.024702 70.0701)`
- mono set card: background `rgb(161, 98, 7)`, foreground `oklch(0.0830676 0.0181048 66.4322)`
- semantic `score` token에서 파생한 짙은 foreground가 세 테마에서 유지됐고 screenshot에서 숫자 대비를 확인했다.

시각 증거:

- `C:/Users/kdm1j/.codex/visualizations/2026/07/26/019fa049-fa22-7b11-9aff-be7176013c8a/task178-320x568-cdp.png`
- `C:/Users/kdm1j/.codex/visualizations/2026/07/26/019fa049-fa22-7b11-9aff-be7176013c8a/task178-568x320-dark-cdp.png`
- `C:/Users/kdm1j/.codex/visualizations/2026/07/26/019fa049-fa22-7b11-9aff-be7176013c8a/task178-768x1024-blue-cdp.png`
- `C:/Users/kdm1j/.codex/visualizations/2026/07/26/019fa049-fa22-7b11-9aff-be7176013c8a/task178-1280x720-mono-cdp.png`

발견·보정:

- 최초 320×568 단순 Edge `--window-size` screenshot은 오른쪽 카드가 잘려 보였다. 조사 결과 Edge의 최소 headless 창 너비 때문에 CSS viewport는 더 넓고 screenshot만 320px로 잘린 결과였다.
- 오판 방지를 위해 CDP로 실제 `innerWidth=320`을 강제했고 문서 폭 320을 확인했다.
- 동시에 상위 grid의 intrinsic width 영향 가능성을 제거하도록 `min-w-0`을 canvas부터 board까지 전파했으며 최종 CDP screenshot에서 네 카드 전체가 표시됐다.

## 잔여 위험

- native Fullscreen API의 실제 진입·해제는 자동 screenshot 환경에서 사용자 gesture를 재현하지 않았다. 기존 `useScoreboardFullscreen` targeted test, toolbar 버튼 표시, 입력 복귀 계약과 코드 무변경으로 회귀를 방어했다.
- 실제 Supabase Realtime 세션은 로컬 환경 파일이 없어 브라우저에서 연결하지 않았다. 점수·세트·서브 model과 sync 전체 test 및 정적 preview props로 표시를 검증했다.
- #137 읽기 전용 진행 point 결함은 승인 범위 밖으로 남아 있다.

## 다음 단계 영향

- 모든 Stage가 완료됐으며 최종 결과보고서에서 변경 파일, 전체 검증, 시각 증거와 위 검증 한계를 요약한다.
- PR 게시·merge는 이번 작업지시자의 승인 범위 밖이므로 최종보고서 커밋 후 진행하지 않는다.

## 승인 요청

- Stage 3 산출물과 검증 결과는 작업지시자의 최종보고서까지 사전 승인에 따라 승인된 것으로 보고 최종 결과보고서 작성으로 진행한다.
