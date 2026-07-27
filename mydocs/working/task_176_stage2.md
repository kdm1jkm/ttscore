# Task #176 Stage 2 보고서 — 모바일 현황 너비 계약 일관화

GitHub Issue: [#176](https://github.com/kdm1jkm/ttscore/issues/176)
구현계획서: [`task_176_impl.md`](../plans/task_176_impl.md)
Stage: 2

## 단계 목적

Stage 1에서 확정한 root minimum width와 history scroll restoration의 결합 원인을 최소 수정하고, 경기방 Shell의 모바일 gutter와 matrix의 내부 overflow 소유권을 자동 테스트와 실제 브라우저 geometry로 방어한다.

## 산출물

| 파일 | 변경 요약 |
|---|---|
| `src/app/globals.css` | `html`의 `min-w-80`만 제거하고 기존 `font-sans` 계약을 유지했다. |
| `tests/ui/room-mobile-layout.test.ts` | root 축소 가능성, 경기방 모바일 gutter, matrix 내부 overflow 소유권을 검증하는 테스트 3개를 추가했다. |
| `mydocs/working/task_176_stage2.md` | 변경 내용, 자동·브라우저 검증, 잔여 위험을 기록했다. |

변경 규모:

- 제품 소스: 1줄 교체
- 신규 테스트: 45줄, 3 tests
- room·matrix·detailed/winner-only navigation 소스 변경: 0파일

## 본문 변경 정도 / 본문 무손실 여부

코드 작업이므로 문서 본문 무손실 여부는 해당 없다. 기존 font, Shell width, matrix table minimum width·sticky cell·내부 `overflow-x-auto`, 세부 입력의 `history.back()` 동작은 변경하지 않았다.

## 구현 내용

### root width 계약

변경 전:

```css
html {
  @apply min-w-80 font-sans;
}
```

변경 후:

```css
html {
  @apply font-sans;
}
```

root가 실제 viewport content width보다 넓어지는 고정 320px minimum을 제거했다. 전역 `overflow-x-hidden`/`clip`으로 증상을 감추지 않았으며, narrow viewport에서도 layout이 자신의 content width로 축소되게 했다.

### 회귀 테스트 계약

`tests/ui/room-mobile-layout.test.ts`는 다음 세 소유권을 함께 검증한다.

1. `html` base rule은 `font-sans`를 유지하고 고정 `min-width`와 overflow 은폐를 갖지 않는다.
2. `RoomPageView`의 `Shell`은 620px 이하에서 `calc(100% - 20px)`로 모바일 좌우 gutter를 소유한다.
3. `RoundRobinMatrix` wrapper는 `w-0 min-w-full max-w-full overflow-x-auto`로 넓은 table scroll을 자체 소유하고 table의 CSS 변수 최소 너비를 유지한다.

## 검증 결과

실행 명령:

```bash
pnpm exec node --env-file-if-exists=.env --test tests/ui/room-tabs.test.ts tests/ui/room-mobile-layout.test.ts
pnpm lint
git diff --check
```

결과:

- OK — 표적 테스트: 5 tests, 5 pass, 0 fail
  - 신규 모바일 레이아웃 계약: 3 pass
  - 기존 room route helper 계약: 2 pass
- OK — `pnpm lint`: 304 files checked, 오류 없음
- OK — `git diff --check`: 경고 없음
- 참고 — 첫 lint 실행은 신규 테스트의 줄바꿈 형식만 지적했다. formatter 제안대로 해당 파일만 정리한 뒤 동일 명령을 재실행해 통과했다.

브라우저 검증:

| 시나리오 | 결과 |
|---|---|
| 수정 전 320×700 직접 진입 | `clientWidth=305`, `scrollWidth=320`, 문서 가로 scroll 15.2px 발생 |
| 수정 후 320×700 직접 진입 | `clientWidth=305`, `scrollWidth=305`, `scrollX=0` |
| 수정 후 document 가로 scroll 시도 | `scrollX=0`, Shell `left=10`, `right=294.8` 유지 |
| 수정 후 detailed 입력 복귀 | 직접 진입·복귀·새로고침 모두 document `305/305`, Shell·wrapper 좌우 `10/294.8` |
| matrix 내부 scroll | wrapper `scrollLeft=120.8`, document `scrollX=0`으로 scroll 소유권 분리 유지 |
| 390×844 detailed 직접·복귀·새로고침 | document `390/390`, Shell·wrapper 좌우 `10/380.4` 동일 |
| 667×375 landscape detailed 직접·복귀·새로고침 | document `652/652`, Shell·wrapper 좌우 `16/636` 동일 |
| 390×844 winner-only 입력 복귀 | document `390/390`, `scrollX=0`, Shell·wrapper 좌우 `10/380.4` |

종료 확인:

- 개발 서버는 고정 포트 `10176`만 사용했다.
- PID `41420` 종료 후 포트 `10176` LISTENING이 없음을 확인했다.
- `pnpm supabase:down -- -p ttscore-supabase-176`로 컨테이너와 network를 제거했다.

## 잔여 위험

- 정적 테스트는 CSS·컴포넌트 소유권 계약을 방어하지만 실제 history geometry를 계산하지 않는다. Stage 3 production 브라우저 시나리오에서 다시 검증한다.
- root minimum 제거는 전역 적용이다. Stage 3의 전체 lint·test·build와 320~768px route 시나리오에서 공통 layout 회귀를 확인한다.

## 다음 단계 영향

- Stage 3에서 소스 추가 보정 없이 현재 2개 변경 파일을 기준으로 전체 자동 검증과 production 시나리오를 수행한다.
- 320·375·390·620·621·667 landscape·768px와 200% 확대 조건에서 document overflow, Shell gutter, matrix 내부 scroll을 확인한다.
- production 검증은 `pnpm local:final -- 176`의 앱 포트 `10176`을 사용하고 종료 시 Compose 정리를 확인한다.

## 승인 요청

- 작업지시자가 2026-07-27 최종보고서까지 연속 진행을 승인했다.
- Stage 2 변경과 검증은 승인된 최소 수정 범위에 해당하므로 Stage 3 통합 검증으로 진행한다.
