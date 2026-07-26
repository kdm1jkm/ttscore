# Task #176 Stage 7 보고서 — 모바일 현황표의 여백과 가독성을 복원

GitHub Issue: [#176](https://github.com/kdm1jkm/ttscore/issues/176)
구현계획서: [`task_176_impl.md`](../plans/task_176_impl.md)
Stage: 7

## 단계 목적

Stage 6이 “여백이 존재해야 한다”는 요구를 바깥 `Shell` gutter만으로 해석해 table을 wrapper 폭으로 강제 압축한 결론을 무효화한다. 바깥 좌우 gutter는 항상 유지하면서 matrix 내부의 선수명·점수 셀도 최소 폭과 padding을 가져 보기 좋은 표가 되도록 복원한다.

사용자가 지정한 `ui-styling`의 모바일 우선 spacing, 제한된 내부 overflow, semantic table, 읽기 쉬운 typography, focus·접근성 보존 원칙을 적용했다.

## 산출물

| 파일 | 변경 요약 |
|---|---|
| `src/app/globals.css` | 참가자 수 기반 CSP-safe mobile minimum width 공식을 복원했다. |
| `src/app/r/[roomCode]/_matrix/room-matrix.tsx` | table auto layout, 참가자 열 너비, matrix wrapper 내부 스크롤, 원래 label 배치를 복원했다. |
| `tests/ui/room-mobile-layout.test.ts` | 바깥 gutter와 읽기 좋은 table minimum·열 너비·내부 overflow의 동시 보존 계약을 고정했다. |
| `mydocs/plans/task_176_impl.md` | Stage 6 압축형 결론 무효화와 Stage 7 수용 기준을 기록했다. |
| `mydocs/working/task_176_stage7.md` | UI 정정, 자동 검증, production geometry와 시각 확인 결과를 기록했다. |

## 사용자 피드백 반영

최종 “여백 존재” 기준은 다음 두 종류의 공간을 함께 뜻한다.

- 바깥 공간: `Shell`이 소유하는 viewport 좌우 gutter
- 표 내부 공간: 선수명·점수 셀이 읽기 좋은 최소 열 너비와 padding

Stage 6은 첫 번째만 남기고 두 번째를 없애 390px에서 5명 table 전체를 `368px`로 압축했다. Stage 7은 5명 mobile minimum을 `404px`로 복원하고, viewport에서 넘치는 부분만 matrix wrapper가 내부 스크롤하도록 했다. 문서 전체 가로 스크롤은 계속 허용하지 않는다.

## 구현 내용

- `matrix-members-{N}` 정적 utility에 `--matrix-min-width: calc(44px + N × 72px)`를 복원했다.
- table은 `w-[min(100%,var(--matrix-comfort-width))]`, `table-auto`, `[min-width:var(--matrix-min-width)]`를 사용한다.
- 참가자 열은 mobile `72px`, 621px 이상 `112px`의 기존 spacing scale을 복원했다.
- matrix wrapper의 `overflow-x-auto`, sticky 선수 열, rounded border·shadow, thin scrollbar를 유지했다.
- header의 선수명 말줄임과 경기 링크의 기존 focus ring·ARIA label을 유지했다.
- React inline style은 다시 도입하지 않아 production strict CSP와 경로별 일관성을 보존했다.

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
- OK — production table inline `style` attribute 없음

### production geometry

5명 detailed 경기방에서 실제 `M1` 링크와 경기 입력 화면의 `돌아가기`를 사용했다. 아래 값은 direct·returned·reloaded 세 경로에서 모두 동일했다.

| viewport | Shell left/right | table width | wrapper client/scroll | 선수 열 | 셀 좌우 padding | document client/scroll | 결과 |
|---|---:|---:|---:|---:|---:|---:|---|
| 320×720 | 10 / 310px | 404px | 298 / 404px | 69.92px | 4 / 4px | 320 / 320px | OK |
| 390×844 | 10 / 380px | 404px | 368 / 404px | 69.92px | 4 / 4px | 390 / 390px | OK |
| 620×900 | 16 / 604px | 586px | 586 / 586px | 101.97px | 8 / 8px | 620 / 620px | OK |
| 621×900 | 16 / 605px | 587px | 587 / 587px | 103.75px | 8 / 8px | 621 / 621px | OK |
| 667×375 | 16 / 651px | 633px | 633 / 633px | 113.09px | 8 / 8px | 667 / 667px | OK |
| 768×900 | 16 / 752px | 734px | 734 / 734px | 131.14px | 8 / 8px | 768 / 768px | OK |
| 1000×900 | 16 / 984px | 966px | 966 / 966px | 116.22px | 8 / 8px | 1000 / 1000px | OK |

모든 경로에서 `scrollX=0`이었다. 320·390px은 바깥 좌우 10px gutter를 유지하면서 table만 내부 스크롤했고, 620px 이상에서는 사용 가능한 폭에 맞춰 table과 열이 자연스럽게 확장됐다. 1000px에서는 desktop aggregate minimum `912px`와 aggregate 열이 유지됐다.

### 시각 확인

390px 실제 렌더링을 원본 해상도로 확인했다.

- matrix 카드의 rounded border·shadow와 바깥 10px gutter가 분리되어 보임
- sticky 선수 열과 참가자 header가 서로 다른 muted tone으로 구분됨
- 선수명·경기 번호·결과 입력 링크가 겹치지 않음
- 오른쪽 다음 열이 일부 보여 가로로 더 볼 수 있다는 자연스러운 scroll affordance가 존재함
- 아래 순위 요약 카드와 spacing rhythm이 유지됨

정리 확인:

- OK — 포트 `10176`, CDP 포트 `9227` LISTENING 없음
- OK — `ttscore-local-final-176` 컨테이너와 network 없음
- OK — 검증용 Edge profile, screenshot, 측정 스크립트·로그 삭제

## 잔여 위험

- 참가자 수가 많으면 table 내부 스크롤 거리가 늘어나지만 sticky 선수 열과 overscroll containment로 현재 행 식별과 문서 gutter를 유지한다.
- `origin/main`의 Task #177이 같은 matrix desktop 영역을 변경했으므로 PR 게시 단계에서 의미 기반 충돌 해결이 필요할 수 있다.
- 저장소의 다른 inline UI 계산은 Task #182에서 별도로 처리한다.

## 다음 단계 영향

- Stage 4~5의 CSP-safe 정적 CSS 원인·해결은 유지한다.
- Stage 6의 “960px 미만 table=wrapper, 내부 overflow 없음” 결론은 Stage 7이 대체한다.
- 최종보고서를 7개 Stage, 바깥 gutter와 table 내부 spacing의 동시 보존, 최종 production geometry 기준으로 다시 작성한다.

## 승인 기록

- 작업지시자가 여백이 실제로 존재하고 UI 표가 보기 좋아야 한다고 명시했으므로 `ui-styling` 기준으로 Stage 7과 최종보고서 재정정을 진행한다.
