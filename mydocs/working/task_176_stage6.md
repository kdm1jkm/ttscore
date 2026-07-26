# Task #176 Stage 6 보고서 — 모바일 현황 여백을 일관되게 유지

GitHub Issue: [#176](https://github.com/kdm1jkm/ttscore/issues/176)
구현계획서: [`task_176_impl.md`](../plans/task_176_impl.md)
Stage: 6

## 단계 목적

Stage 5가 직접 진입·복귀·새로고침의 table width를 같게 만든 것은 유지하되, 좁은 화면에서 넓어진 복귀 상태를 최종 기준으로 선택한 판단은 무효화한다. 960px 미만에서는 현황표가 matrix wrapper 안에 맞고 `Shell`의 좌우 여백이 항상 보이는 상태를 최종 수용 기준으로 고정한다.

## 산출물

| 파일 | 변경 요약 |
|---|---|
| `src/app/globals.css` | 960px 미만 fixed table layout과 desktop auto layout·열 너비를 정적 CSS component 규칙으로 추가하고 mobile minimum 변수를 제거했다. |
| `src/app/r/[roomCode]/_matrix/room-matrix.tsx` | 표를 부모 폭에 맞추고 모바일 열을 자동 분배하며 긴 참가자 이름을 열 안에서 말줄임하도록 제한했다. |
| `tests/ui/room-mobile-layout.test.ts` | 960px 미만 부모 폭 맞춤, 정적 CSS 소유권, desktop 전환점 계약을 회귀 테스트로 고정했다. |
| `mydocs/plans/task_176_impl.md` | Stage 5 판단 무효화, Stage 6 수용 기준과 검증 viewport를 기록했다. |
| `mydocs/working/task_176_stage6.md` | 사용자 정정, 구현, 자동·production 검증 결과를 기록했다. |

## 사용자 피드백 반영

작업지시자의 최종 의도는 “여백을 없애는 것”이 아니라 “모든 진입 경로에서 여백이 일관되게 존재하는 것”이다. 따라서 다음 상태를 최종 기준으로 삼았다.

- 320~959px에서 `table width === wrapper clientWidth === wrapper scrollWidth`
- `Shell`의 좌우 gutter 유지
- `documentElement.clientWidth === documentElement.scrollWidth`, `window.scrollX === 0`
- 직접 진입·실제 `M1` 링크 복귀·새로고침의 geometry 동일
- 960px 이상에서만 참가자 수 기반 desktop minimum과 자동 table layout 복원

## 구현 내용

Stage 5의 CSP-safe `matrix-members-{N}` 정적 utility는 desktop comfort/wide minimum 계산에만 남겼다. 모바일에서는 참가자 수 기반 minimum을 제거하고 다음 정적 CSS 규칙으로 부모 폭에 맞췄다.

- `.matrix-responsive-layout`: 기본 `table-layout: fixed`
- `.matrix-player-axis-column`: 기본 `width: 3.5rem`
- `.matrix-player-column`: 남은 폭 자동 균등 배분
- `@media (min-width: 960px)`: `table-layout: auto`, 선수 축 `1px`, 참가자 열 `7rem` 복원

긴 참가자 이름이 fixed layout의 intrinsic minimum을 다시 키우지 않도록 header와 sticky row label에 `min-width: 0`, `overflow: hidden`, `text-overflow: ellipsis` 계약을 적용했다. React inline style과 CSP 정책은 변경하지 않았다.

최초 `w-full min-w-0`만 적용한 중간안은 320px에서 wrapper `298px` 대비 table `305.59px`로 약 8px 넘쳤다. intrinsic content minimum이 원인이었고 fixed layout·열 배분·말줄임을 함께 적용해 해결했다. 또 621px에서 auto layout을 복원한 중간안은 621~768px 내부 overflow를 다시 만들었으므로 desktop 전환점을 960px으로 정정했다.

## 검증 결과

실행 명령:

```bash
pnpm exec node --env-file-if-exists=.env --test tests/ui/room-mobile-layout.test.ts tests/ui/room-tabs.test.ts tests/http/content-security-policy.test.ts
pnpm lint
pnpm test
pnpm build
git diff --check
```

결과:

- OK — 표적 검증 8 tests, 3 suites, 8 pass, 0 fail
- OK — `pnpm lint`: 304 files checked, 오류 없음
- OK — `pnpm test`: 495 tests, 83 suites, 495 pass, 0 fail
- OK — `pnpm build`: Next.js 16.2.10 compile·TypeScript·page generation 완료
- OK — production table inline `style` attribute 없음

### production 브라우저 시나리오

`pnpm local:final -- 176`, 5명 detailed 경기방에서 실제 matrix `M1` 링크와 세부 입력의 `돌아가기`를 사용했다. 아래 수치는 direct·returned·reloaded 세 경로에서 모두 동일했다.

| viewport | Shell left/right | table width | wrapper client/scroll | document client/scroll | layout | 결과 |
|---|---:|---:|---:|---:|---|---|
| 320×720 | 10 / 310px | 298px | 298 / 298px | 320 / 320px | fixed | OK |
| 390×844 | 10 / 380px | 368px | 368 / 368px | 390 / 390px | fixed | OK |
| 620×900 | 16 / 604px | 586px | 586 / 586px | 620 / 620px | fixed | OK |
| 621×900 | 16 / 605px | 587px | 587 / 587px | 621 / 621px | fixed | OK |
| 667×375 | 16 / 651px | 633px | 633 / 633px | 667 / 667px | fixed | OK |
| 768×900 | 16 / 752px | 734px | 734 / 734px | 768 / 768px | fixed | OK |
| 1000×900 | 16 / 984px | 977.5px | 966 / 978px | 1000 / 1000px | auto, min 912px | OK |

모든 경로에서 `scrollX=0`, table `min-width=0px`(960px 미만), inline style 없음이 동일했다. 1000px에서는 desktop aggregate 열과 `912px` minimum이 유지됐다.

정리 확인:

- OK — 포트 `10176`, CDP 포트 `9226` LISTENING 없음
- OK — `ttscore-local-final-176` 컨테이너와 network 없음
- OK — 검증용 Edge profile, 중단 build 산출물, 임시 측정 스크립트·로그 삭제

## 잔여 위험

- 참가자가 매우 많은 모바일 표는 각 셀이 좁아지므로 이름을 말줄임한다. 전체 이름은 기존 `title` 속성으로 확인할 수 있고 경기 셀의 접근성 레이블과 링크는 유지된다.
- `origin/main`의 Task #177이 같은 matrix desktop 영역을 변경했으므로 PR 게시 단계에서 의미 기반 충돌 해결이 필요할 수 있다.
- 저장소의 다른 inline UI 계산은 Task #182에서 별도 처리한다.

## 다음 단계 영향

- Stage 5의 CSP 원인 정정은 유지하지만, 모바일에서 넓은 table과 내부 scroll을 보존한 결론은 Stage 6이 대체한다.
- 최종보고서를 6개 Stage, 모바일 gutter 보존, 960px 전환점, 최종 production geometry 기준으로 다시 작성한다.

## 승인 기록

- 작업지시자가 모바일 여백을 없애는 것이 아니라 일관되게 존재하도록 해야 한다고 정정했고, Task #176 완료를 지시했으므로 정정 최종보고서까지 연속 진행한다.
