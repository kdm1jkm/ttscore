# Task #178 Stage 1 보고서 — 전용 점수판 레퍼런스 계약 고정

GitHub Issue: [#178](https://github.com/kdm1jkm/ttscore/issues/178)
구현계획서: [`task_178_impl.md`](../plans/task_178_impl.md)
Stage: 1

## 단계 목적

전용 점수판 구현 전에 현재 화면 진입·표시·fullscreen·fallback 계약과 범위 밖 입력 화면을 기준선으로 고정했다. 레퍼런스 이미지에서 확인한 좌우 대형 포인트판·중앙 소형 세트판 배열과 실제 카드 규격 차이를 Stage 2 구현 경계로 기록하고, 설치된 Next.js 16.2.10 문서를 확인했다.

## 산출물

| 파일 | 변경 요약 |
|---|---|
| `mydocs/working/task_178_stage1.md` | 현재 동작, 레퍼런스 배열·비율, 프레임워크 문서 판단과 baseline 검증 결과 기록 |

제품 소스·테스트·공식 문서는 변경하지 않았다.

## 본문 변경 정도 / 본문 무손실 여부

코드 작업 전 기준선 단계이므로 해당 없음이다. `match-read-only-screen.tsx`, `match-input-client.tsx`, `match-score-controls.tsx`, `package.json`, `pnpm-lock.yaml`은 Stage 1 시작 commit `58a0cda1`부터 변경되지 않았다.

고정한 계약:

- 진입: `viewMode === "scoreboard"`인 편집 화면에서 `scoreboardActive`가 `MatchReadOnlyScreen`을 렌더링한다.
- 표시: `scoreboardScore ?? setScore`가 진행 point와 완료·보기 fallback을 구분한다.
- utility: 입력 복귀·뒤로가기·fullscreen 진입/해제와 safe-area를 유지한다.
- 범위 밖: 원래 입력 화면의 `ScoreSide`, keypad, ±1, 좌우·서브 교체, 다음 세트는 변경하지 않는다.
- 레퍼런스: `포인트 A | 세트 A | 세트 B | 포인트 B` 순서, 세트 카드 폭 55~62%·높이 60~70%·숫자 45~60% 상한을 적용한다.

Next.js 16.2.10 설치 문서 확인:

- `node_modules/next/dist/docs/01-app/01-getting-started/05-server-and-client-components.md`: `match-input-client.tsx`의 `use client` 경계에서 import한 표시 컴포넌트가 client module graph에 포함되므로 `match-read-only-screen.tsx`에 별도 client directive나 새 경계를 추가하지 않는다.
- `node_modules/next/dist/docs/01-app/01-getting-started/11-css.md`: 현재 전역 Tailwind 설정을 유지하고 점수판 전용 배치는 component utility class로 구현한다. 새 global CSS나 CSS import를 추가하지 않는다.
- `node_modules/next/dist/docs/03-architecture/accessibility.md`: 기존 route와 toolbar accessible name을 유지하고 새 숫자 카드는 올바른 `aria-*`와 semantic text를 제공한다.

## 검증 결과

실행 명령:

```bash
pnpm install --frozen-lockfile
node --env-file-if-exists=.env --test tests/domain/match/match-read-only-model.test.ts tests/domain/match/match-score-sync-model.test.ts tests/match-serve-display.test.ts tests/ui/detailed-score-ux.test.ts tests/ui/room-access-ui.test.ts tests/ui/scoreboard-fullscreen.test.ts
pnpm lint
git diff --exit-code 58a0cda1...HEAD -- package.json pnpm-lock.yaml ':(literal)src/app/r/[roomCode]/m/[matchIndex]/match-read-only-screen.tsx' ':(literal)src/app/r/[roomCode]/m/[matchIndex]/match-input-client.tsx' ':(literal)src/app/r/[roomCode]/m/[matchIndex]/match-score-controls.tsx'
git diff --check
```

결과:

- OK — `pnpm install --frozen-lockfile`: lockfile 최신 상태, 462 packages 복원, `package.json`·`pnpm-lock.yaml` 변경 없음.
- OK — targeted test: 26 tests, 5 suites, 26 pass, 0 fail.
- OK — `pnpm lint`: 303 files 검사, 수정·오류 없음.
- OK — Stage 1 제품 소스·manifest 무변경 확인.
- OK — `git diff --check`: 공백 오류 없음.
- 참고 — sandbox 안의 첫 targeted test에서 pnpm store React 파일 읽기가 `EPERM`으로 제한되어 같은 명령을 확장 권한으로 재실행했고 모두 통과했다. 코드 실패는 없었다.

## 잔여 위험

- 레퍼런스 비율은 실제 브라우저 viewport에서 아직 구현·시각 검증되지 않았다.
- `MatchReadOnlyScreen` 공유 변경이 보기 접근과 완료 fallback에 미치는 영향은 Stage 2에서 확인해야 한다.
- #137의 읽기 전용 진행 point 결함은 승인 범위 밖으로 유지한다.

## 다음 단계 영향

- Stage 2는 `match-read-only-screen.tsx`와 `tests/ui/detailed-score-ux.test.ts`를 주 대상으로 한다.
- 중앙 세트 카드 두 장은 상단 정렬하고 포인트 카드보다 폭·높이·숫자를 모두 작게 구현한다.
- 카드 면에는 숫자만 표시하고 콜론·설명 column·물리 구조 표현을 추가하지 않는다.
- `match-score-controls.tsx`, `match-input-client.tsx`, `match-read-only-model.ts`는 무변경을 유지한다.

## 승인 요청

- Stage 1 산출물과 검증 결과는 작업지시자의 최종보고서까지 사전 승인에 따라 승인된 것으로 보고 Stage 2로 진행한다.
