# Task #206 Stage 1 완료 보고서

GitHub Issue: [#206](https://github.com/kdm1jkm/ttscore/issues/206)
구현계획서: [`task_206_impl.md`](../plans/task_206_impl.md)
Stage: 1

## 단계 목적

조회 전용 점수판과 상세점수 입력 화면이 같은 point-set-set-point 시각 문법을 사용하도록 route-local 표현 계층을 정리하고, 메인 화면에서 자동 선수명으로 일반 2인 경기방을 즉시 만드는 별도 Server Action을 TDD로 구현한다.

## 산출물

| 파일 | 변경 요약 |
|---|---|
| `src/app/r/[roomCode]/m/[matchIndex]/match-scoreboard-surface.tsx` | 선수 헤더, 공통 4열 grid, point/set card, 경기 meta, 세트 요약 표현 계층 |
| `src/app/r/[roomCode]/m/[matchIndex]/match-editable-scoreboard.tsx` | 입력 전용 point card와 증감 control을 조립하는 semantic wrapper |
| `src/app/r/[roomCode]/m/[matchIndex]/match-read-only-screen.tsx` | 공통 점수 surface를 사용하는 조회 전용 wrapper |
| `src/app/r/[roomCode]/m/[matchIndex]/match-input-client.tsx` | 점수·Realtime orchestration 보존, editable wrapper 연결 |
| `src/app/r/[roomCode]/m/[matchIndex]/match-input-layout.tsx` | 세트 선택에서 잘못된 toggle 의미 제거, `aria-current="step"` 유지 |
| `src/app/r/[roomCode]/m/[matchIndex]/match-score-controls.tsx` | 공통 point card frame을 사용하는 편집 point control |
| `src/app/_actions/room/one-on-one-room.ts` | 자동 선수명과 일반 2인 방 기본값의 typed server preset |
| `src/app/_actions/room/actions.ts` | create rate limit·저장 실패·edit-code redirect를 재사용하는 즉시 생성 Action |
| `src/app/_home/new-room-form.tsx` | 일반 만들기 링크와 pending/error 접근성을 갖춘 즉시 1:1 form |
| `tests/ui/detailed-score-ux.test.ts` | 공유 4열 surface, 입력·조회 semantic 경계, 세트 접근성 계약 |
| `tests/ui/room-access-ui.test.ts` | view access edit-control 부재와 공통 서브 표기 회귀 |
| `tests/app/create/flow.test.ts` | 즉시 Action, typed preset, rate limit·저장 실패·일반 생성 회귀 |

## 본문 변경 정도 / 본문 무손실 여부

코드 작업이므로 문서 본문 무손실 여부는 해당 없다. 점수 계산, 세트 진행, 좌우 교체, 서브 계산, 낙관적 저장, Realtime, room access, winner-only 동작은 기존 model/hook을 그대로 사용했다. 입력 orchestration 파일은 총 254줄이지만 비공백 실제 LOC는 238줄이며, editable 보드 85줄을 별도 route-local 컴포넌트로 분리했다.

## 검증 결과

PIN:

```bash
node --env-file-if-exists=.env --test tests/domain/match/match-read-only-model.test.ts tests/domain/match/match-input-sets-model.test.ts tests/domain/match/match-score-sync-model.test.ts tests/ui/room-access-ui.test.ts tests/ui/detailed-score-ux.test.ts tests/app/create/flow.test.ts tests/domain/room/room-application-service.test.ts
```

- 의존성 설치 후 변경 전 60 PASS, 0 FAIL.

SC1 RED→GREEN:

```bash
node --env-file-if-exists=.env --test tests/ui/detailed-score-ux.test.ts tests/ui/room-access-ui.test.ts
```

- RED: 공유 surface 부재로 8 PASS, 1 FAIL.
- GREEN: 18 PASS, 0 FAIL.

SC2 RED→GREEN:

```bash
node --env-file-if-exists=.env --test tests/app/create/flow.test.ts
```

- RED: 즉시 Action·typed preset 부재로 2 PASS, 2 FAIL.
- GREEN: 4 PASS, 0 FAIL.

SC3 RED→GREEN:

```bash
node --env-file-if-exists=.env --test tests/app/create/flow.test.ts tests/ui/room-access-ui.test.ts
```

- RED: 저장 실패 변환·오류 노출 부재로 13 PASS, 1 FAIL.
- GREEN: 14 PASS, 0 FAIL.

Stage 1 봉인:

```bash
node --env-file-if-exists=.env --test tests/domain/match/match-read-only-model.test.ts tests/domain/match/match-input-sets-model.test.ts tests/domain/match/match-score-sync-model.test.ts tests/ui/detailed-score-ux.test.ts tests/ui/room-access-ui.test.ts tests/app/create/flow.test.ts tests/domain/room/room-application-service.test.ts
pnpm lint
git diff --check
```

- focused tests: 63 PASS, 0 FAIL.
- Biome: 329 files, 오류 0.
- LSP diagnostics: match route 14 files, room Action 8 files, home form·create-flow test 각각 오류 0.
- `git diff --check`: 출력 없음.
- RED/GREEN evidence: `.omo/evidence/score-entry-ui-and-1v1/sc{1,2,3}/`.

## 잔여 위험

- 실제 브라우저에서 짧은 가로 화면의 scroll 소유권, 4열 카드 최소 폭, touch target과 theme 표현을 확인해야 한다.
- Supabase가 필요한 실제 생성 흐름과 edit/view 두 세션 Realtime은 Stage 2 production surface에서 검증해야 한다.

## 다음 단계 영향

- Stage 2는 전체 test·build를 통과한 뒤 task 전용 포트 `10206`에서 즉시 1:1 생성과 상세점수 입력을 실제 사용한다.
- 입력 화면 outer ratio는 조회 화면과 달리 고정하지 않았으므로 1024x520에서 clipping 여부를 우선 확인한다.

## 승인 요청

- 현재 스레드의 PR 게시까지 명시 승인에 따라 Stage 1 산출물과 검증 결과를 승인된 것으로 적용하고 Stage 2로 진행한다.
