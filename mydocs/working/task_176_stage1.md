# Task #176 Stage 1 보고서 — 모바일 현황 너비 불일치 원인 확정

GitHub Issue: [#176](https://github.com/kdm1jkm/ttscore/issues/176)
구현계획서: [`task_176_impl.md`](../plans/task_176_impl.md)
Stage: 1

## 단계 목적

동일 경기방에서 현황 직접 진입, 세부 점수 입력 진입 후 내부 돌아가기, 새로고침 경로의 layout geometry와 scroll 상태를 비교해 모바일 좌우 여백이 사라지는 최초 원인 레이어를 확정한다. 소스 수정 전에 Next.js 16.2.10의 App Router client navigation, `useRouter`, Client Component 문서를 확인하고 최소 수정 경계를 고정한다.

## 산출물

| 파일 | 변경 요약 |
|---|---|
| `mydocs/working/task_176_stage1.md` | 재현 fixture, viewport별 geometry, 원인, 검증, Stage 2 수정 경계를 기록했다. |

확인한 주요 소스:

- `src/app/globals.css`
- `src/app/r/[roomCode]/_room/room-page.tsx`
- `src/app/r/[roomCode]/_room/room-client.tsx`
- `src/app/r/[roomCode]/_room/room-view-sections.tsx`
- `src/app/r/[roomCode]/_matrix/room-matrix.tsx`
- `src/app/r/[roomCode]/m/[matchIndex]/match-input-client.tsx`
- `src/app/r/[roomCode]/m/[matchIndex]/winner-only-match-input.tsx`
- 설치된 Next.js 16.2.10의 `linking-and-navigating.md`, App Router `use-router.md`, `server-and-client-components.md`

## 본문 변경 정도 / 본문 무손실 여부

Stage 1은 원인 조사 단계로 제품 소스와 기존 문서를 수정하지 않았다. 재현용 데이터는 local Supabase에만 생성한 뒤 `ttscore-supabase-176` project를 `down`하여 폐기했다.

## 원인 분석

### 정상 경로 비교

5명 풀리그 상세 점수 경기방을 생성하고 320×700, 375×812, 390×844, 620×844, 621×844, 667×375, 768×1024에서 다음 경로를 실제 click/back으로 비교했다.

1. `/r/{roomCode}` 직접 진입
2. matrix의 결과 입력 링크로 `/r/{roomCode}/m/{matchIndex}` 진입
3. 세부 입력의 `돌아가기`를 눌러 `window.history.back()` 복귀
4. 현황 새로고침

390px에서 직접 진입·복귀·새로고침은 모두 다음 값으로 같았다.

| 항목 | 직접 진입 | 복귀 | 새로고침 |
|---|---:|---:|---:|
| document client/scroll width | 390 / 390 | 390 / 390 | 390 / 390 |
| Shell left/right/width | 10 / 380.4 / 370.4 | 10 / 380.4 / 370.4 | 10 / 380.4 / 370.4 |
| matrix wrapper width/client/scroll | 370.4 / 369 / 404 | 370.4 / 369 / 404 | 370.4 / 369 / 404 |

375px 이상과 620px/621px 경계, landscape에서도 직접 진입·복귀·새로고침의 Shell과 matrix wrapper geometry는 같았다. matrix wrapper를 최대 `scrollLeft=35.2px`까지 내부 가로 스크롤한 뒤 세부 입력에서 돌아온 경우에도 wrapper의 `scrollLeft`는 0으로 재생성됐고 바깥 gutter는 유지됐다. 따라서 matrix 내부 scroll restoration은 원인이 아니다.

### 결함 재현

320×700에서 `html`의 `min-w-80`(`min-width: 320px`)와 세로 scrollbar가 동시에 존재하면 다음 문서 overflow가 생겼다.

- `documentElement.clientWidth = 305px`
- `documentElement.scrollWidth = 320px`
- 문서 자체 가로 scroll 가능 범위 = 약 15.2px

직접 진입 상태에서 `scrollX=0`이면 Shell은 `left=10px`, `right=310px`, `width=300px`로 정상이다. 문서를 오른쪽 끝까지 스크롤하면 다음 상태가 되어 사용자 제보와 동일하게 왼쪽 여백이 사라진다.

- `scrollX: 0 → 15.2px`
- Shell `left: 10px → -5.2px`
- Shell `right: 310px → 294.8px`
- matrix wrapper도 `left: 10px → -5.2px`

이 상태에서 세부 입력으로 이동한 뒤 내부 `돌아가기`를 실행하면 브라우저 history가 `scrollX=15.2px`를 복원했다. 따라서 복귀 후 Shell과 matrix wrapper의 왼쪽 gutter가 화면 밖으로 밀린 상태가 유지된다. 새로고침하면 `scrollX=0`으로 초기화되어 여백이 다시 생긴다.

### 확정 원인과 수정 경계

- 최초 원인 레이어: `src/app/globals.css`의 전역 `html { @apply min-w-80 ... }`
- 직접 증상: viewport의 실제 content width보다 root minimum width가 커질 때 문서 자체 horizontal overflow가 생김
- 경로 차이: Next.js client navigation이 아니라 브라우저 history의 정상 scroll position 복원
- 정상인 계약: 경기방 `Shell`의 10px 모바일 gutter, `min-w-0` 상위 경계, matrix wrapper의 자체 `overflow-x-auto`, table의 intrinsic minimum width
- 변경하지 않을 파일: room page, matrix, detailed/winner-only navigation 파일
- Stage 2 최소 수정: root가 viewport content width보다 넓어지지 않도록 `html`의 고정 320px minimum을 제거하고 font 계약만 유지
- 회귀 방어: 전역 root에 고정 minimum width가 없고 matrix의 내부 overflow 소유권은 유지되는지 UI 계약 테스트 추가

Next.js 16.2.10 문서는 client-side transition이 shared layout을 유지하고 `router.back()`/native history가 이전 history entry로 이동하는 계약임을 확인했다. 결함은 이 정상 history 복원을 `router.push()`로 우회할 문제가 아니라, 복원 가능한 문서 가로 overflow 자체를 제거해야 하는 CSS 문제다.

## 검증 결과

실행 명령:

```bash
pnpm exec node --env-file-if-exists=.env --test tests/ui/room-tabs.test.ts
git diff --check
```

결과:

- OK — `tests/ui/room-tabs.test.ts`: 2 tests, 2 pass, 0 fail
- OK — `git diff --check`: 경고 없음
- OK — 375·390·620·621·667 landscape·768px의 직접 진입·복귀·새로고침 geometry 동일
- OK — 320px에서 문서 `scrollX=15.2px` 복귀 시 Shell `left=-5.2px`로 여백 소실 재현
- OK — matrix 자체 `scrollLeft=35.2px` 상태는 복귀 후 0으로 재생성되어 원인에서 제외
- OK — 개발 서버는 고정 포트 `10176`만 사용
- OK — 개발 서버 PID `41604` 종료 후 포트 `10176` LISTENING 없음
- OK — `pnpm supabase:down -- -p ttscore-supabase-176`로 컨테이너와 network 제거

## 잔여 위험

- 전역 `html` minimum width 제거는 경기방 외 route에도 적용된다. Stage 2에서 기존 Shell·form·table의 자체 너비와 overflow 계약을 소스 검사 및 전체 lint로 확인한다.
- 브라우저 자동 테스트 프레임워크가 저장소에 없으므로 실제 history geometry는 브라우저 시나리오로 검증하고, 자동 테스트는 CSS·matrix의 소유권 계약을 방어한다.

## 다음 단계 영향

- Stage 2 소스 수정은 `src/app/globals.css` 한 파일로 제한한다.
- `src/app/r/[roomCode]/**`의 Shell, matrix, navigation 구현은 변경하지 않는다.
- 신규 `tests/ui/room-mobile-layout.test.ts`에서 root 고정 minimum 제거와 matrix 내부 overflow 유지 계약을 함께 검증한다.
- 320px에서 `documentElement.scrollWidth === clientWidth`, 직접 진입·복귀·새로고침의 `scrollX=0`과 10px gutter 유지를 핵심 수용 기준으로 사용한다.

## 승인 요청

- 작업지시자가 2026-07-27 최종보고서까지 연속 진행을 승인했다.
- Stage 1 결과는 승인된 수행계획의 원인 확정 범위에 해당하므로 Stage 2로 진행한다.
