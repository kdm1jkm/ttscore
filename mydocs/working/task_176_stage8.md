# Task #176 Stage 8 보고서 — 참가자 수에 맞춰 모바일 현황표 폭을 조정

GitHub Issue: [#176](https://github.com/kdm1jkm/ttscore/issues/176)
구현계획서: [`task_176_impl.md`](../plans/task_176_impl.md)
Stage: 8

## 단계 목적

Stage 7은 셀 최소 폭과 내부 scroll을 복원했지만 모든 참가자 수에서 큰 `comfort width`를 사용해 2명 표도 모바일 card 대부분을 채웠다. 참가자가 적으면 표가 적절히 줄어 가운데 놓이고, 참가자가 늘면 자연스럽게 card를 채운 뒤, 더 많아지면 내부 scroll로 전환되는 비례 폭 체계를 구현한다.

사용자가 지정한 `ui-styling`의 mobile-first, content-proportional width, consistent spacing, limited overflow 원칙을 적용한다.

## 산출물

| 파일 | 변경 요약 |
|---|---|
| `src/app/globals.css` | 참가자 수 기반 mobile preferred width 정적 CSS 변수를 추가했다. |
| `src/app/r/[roomCode]/_matrix/room-matrix.tsx` | 620px 이하에서 mobile preferred width를 사용하고 621px 이상에서 기존 comfort width를 복원했다. |
| `tests/ui/room-mobile-layout.test.ts` | mobile preferred width와 621px comfort 전환 계약을 추가했다. |
| `mydocs/plans/task_176_impl.md` | Stage 8 비례 폭 수용 기준과 2명·3명·5명 검증 계획을 기록했다. |
| `mydocs/working/task_176_stage8.md` | 실제 geometry·시각·자동 검증 결과를 기록했다. |

## 최종 모바일 폭 체계

정적 `matrix-members-{N}` utility가 다음 두 값을 분리해 제공한다.

- mobile preferred: `76px + participantCount × 84px`
- readable minimum: `44px + participantCount × 72px`

620px 이하 table은 `width: min(100%, mobile preferred)`와 readable minimum을 함께 사용한다.

- 참가자가 적음: preferred width로 축소하고 `mx-auto`로 가운데 배치
- 참가자가 중간: wrapper의 사용 가능한 폭을 채움
- 참가자가 많음: readable minimum을 보존하고 wrapper 내부 scroll로 전환

621px 이상에서는 기존 `comfort width`와 desktop aggregate minimum을 유지한다. 모든 계산은 build-time 정적 CSS이며 React inline style은 없다.

## 검증 결과

실행 명령:

```bash
pnpm exec node --env-file-if-exists=.env --test tests/ui/room-mobile-layout.test.ts tests/ui/room-tabs.test.ts tests/http/content-security-policy.test.ts
pnpm lint
pnpm test
pnpm local:final -- 176
git diff --check
```

결과:

- OK — 표적 검증 8 tests, 3 suites, 8 pass, 0 fail
- OK — `pnpm lint`: 304 files checked, 오류 없음
- OK — `pnpm test`: 495 tests, 83 suites, 495 pass, 0 fail
- OK — `pnpm local:final -- 176` 내부 Next.js 16.2.10 production build 성공
- OK — table inline style 없음, document overflow 없음

### 참가자 수별 production geometry

| viewport | 참가자 | wrapper client/scroll | table width | table left/right | card 내부 좌우 여백 | 결과 |
|---|---:|---:|---:|---:|---:|---|
| 320px | 2명 | 298 / 298px | 244px | 38 / 282px | 28 / 28px | compact centered |
| 320px | 3명 | 298 / 298px | 298px | 11 / 309px | 0 / 0px | fill |
| 320px | 5명 | 298 / 404px | 404px | 11 / 415px | 내부 scroll | readable minimum |
| 390px | 2명 | 368 / 368px | 244px | 73 / 317px | 63 / 63px | compact centered |
| 390px | 3명 | 368 / 368px | 328px | 31 / 359px | 21 / 21px | medium centered |
| 390px | 5명 | 368 / 404px | 404px | 11 / 415px | 내부 scroll | readable minimum |

모든 경우 Shell은 320·390px에서 좌우 10px gutter를 유지하고 `documentElement.clientWidth === scrollWidth`였다.

5명 방의 direct·returned·reloaded는 320px에서 table `404px`, wrapper `298/404px`, 390px에서 table `404px`, wrapper `368/404px`로 모두 같았다.

### 시각 확인

390px 원본 렌더링에서 2명·3명·5명 방을 나란히 비교했다.

- 2명: matrix가 244px로 중앙에 모여 불필요하게 빈 셀을 늘리지 않고 card 안에 충분한 breathing room을 만듦
- 3명: 328px로 자연스럽게 커지며 좌우 21px 여백을 남겨 compact와 full-width 사이의 중간 단계가 보임
- 5명: 404px minimum으로 전환되어 이름·점수·결과 입력 링크의 spacing을 보존하고 다음 열 일부가 보여 scroll affordance가 생김
- 세 경우 모두 rounded card, muted header, sticky 선수 열, 아래 순위 요약과의 spacing rhythm이 유지됨

정리 확인:

- OK — 포트 `10176`, CDP 포트 `9228` LISTENING 없음
- OK — `ttscore-local-final-176` 컨테이너와 network 없음
- OK — 검증용 Edge profile, screenshot, 측정 스크립트·로그 삭제

## 잔여 위험

- 긴 참가자 이름은 intrinsic content width에 따라 선호 폭보다 table을 넓힐 수 있으나 header 말줄임과 wrapper 내부 scroll로 문서 gutter를 보호한다.
- `origin/main`의 Task #177이 같은 matrix desktop 영역을 변경했으므로 PR 게시 단계에서 의미 기반 충돌 해결이 필요할 수 있다.
- 저장소의 다른 inline UI 계산은 Task #182에서 별도로 처리한다.

## 다음 단계 영향

- Stage 4~5의 CSP-safe 정적 CSS와 Stage 7의 readable minimum·내부 scroll은 유지한다.
- Stage 7의 모든 참가자 수에서 큰 comfort width를 사용한 결론만 Stage 8이 대체한다.
- 최종보고서를 8개 Stage와 참가자 수별 실제 모바일 폭 기준으로 다시 작성한다.

## 승인 기록

- 작업지시자가 모바일 현황표는 참가자가 적으면 적절히 줄어들어야 한다고 명시했으므로 `ui-styling` 기준의 Stage 8과 최종보고서 재정정을 진행한다.
