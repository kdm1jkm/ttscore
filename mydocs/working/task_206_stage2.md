# Task #206 Stage 2 완료 보고서

GitHub Issue: [#206](https://github.com/kdm1jkm/ttscore/issues/206)
구현계획서: [`task_206_impl.md`](../plans/task_206_impl.md)
Stage: 2

## 단계 목적

Stage 1 구현을 전체 테스트·production build·보안 검토로 통합 검증하고, task 전용 port `10206`의 실제 production surface에서 즉시 1:1 생성과 상세점수 입력을 사용한다. 다중 viewport에서 발견한 target·reflow 결함을 RED→GREEN으로 수정하고 QA runtime을 완전히 정리한다.

## 산출물

| 파일 | 변경 요약 |
|---|---|
| `src/app/r/[roomCode]/m/[matchIndex]/match-score-controls.tsx` | 320px에서 `-1/+1`을 세로 배치해 최소 target 폭 44px 보장 |
| `src/app/r/[roomCode]/m/[matchIndex]/match-input-layout.tsx` | 짧은 화면에서도 돌아가기·세트·보조 action을 44px 미만으로 축소하지 않음 |
| `src/app/r/[roomCode]/m/[matchIndex]/match-editable-scoreboard.tsx` | intrinsic grid rows로 200% equivalent reflow에서 meta/control 겹침 제거 |
| `tests/ui/detailed-score-ux.test.ts` | responsive target·short-height·intrinsic row 회귀 계약 |
| `.omo/evidence/score-entry-ui-and-1v1/` | 전체 검증, browser action log, viewport/theme screenshot, RED/GREEN, cleanup receipt |
| `mydocs/working/task_206_stage2.md` | Stage 2 통합·브라우저 검증 기록 |

## 본문 변경 정도 / 본문 무손실 여부

코드 작업이므로 문서 본문 무손실 여부는 해당 없다. Stage 2 수정은 실제 Chromium이 발견한 responsive target·grid overlap에만 한정했다. 점수 계산, Server Action, Room document, Realtime protocol, access model은 변경하지 않았다.

## 검증 결과

전체 자동 검증:

```bash
pnpm test
pnpm build
pnpm lint
git diff --check
```

- `pnpm test`: 544 PASS, 0 FAIL.
- `pnpm build`: Next.js 16.2.10 production compile·TypeScript·12/12 page generation PASS.
- `pnpm lint`: 329 files, 오류 0.
- LSP diagnostics: match route 14 files·변경 test 오류 0.
- `git diff --check`: 출력 없음.

Next.js 현재 버전 계약:

- 설치된 `node_modules/next/dist/docs/01-app/02-guides/{forms,redirecting,server-actions}.md`와 `redirect` API 문서를 확인했다.
- Client Component `useActionState` form Action과 persistence `try/catch` 밖의 `redirect()` 패턴이 현재 Next 16 계약과 일치한다.

보안 검토:

- 독립 read-only review verdict: APPROVED, blocking finding 0.
- server-controlled preset, rate limit ordering, duplicate-click 방지, 고정 오류 문구, service-generated edit code redirect, 일반 생성 회귀가 모두 PASS.
- 기존 trust-proxy rate limiter와 server-side idempotency 부재는 이번 범위를 깨지 않는 상속/수용 위험으로 기록했다.

실제 browser SC2:

```text
agent-browser --session task206-final
http://127.0.0.1:10206/
```

- `1:1 경기 바로 만들기` 클릭 후 `/create`를 거치지 않고 `/r/{editCode}`로 이동.
- `선수 1`, `선수 2`, unique scheduled match link 1개 확인.

실제 browser SC1:

- `+1/-1`, 직접 keypad 점수, 세트 선택, 좌우 교체, 서브 교체, 점수판 전환·복귀를 실제 조작했다.
- 320x568, 768x900, 1024x520, 1280x720에서 page-level horizontal overflow 0.
- 모든 visible control은 44x44 이상이고 viewport clipping 0.
- light, dark, blue, mono theme capture 생성.

실제 browser SC3:

- 일반 `/create`: 경기 준비·참가자 입력·0명·disabled 경기 시작 유지, 자동 선수명 없음.
- read-only match: 점수 수정 0, 증감 0, 입력 action region 0.
- controlled DB failure: `/`에 남고 고정 오류 alert를 노출하며 버튼 재활성화.

Browser RED→GREEN:

1. 320x568 `-1/+1` 폭 36px → 80x44 PASS.
2. 1024x520 compact target 40~42px → undersized 0 PASS.
3. 384x450(768x900의 200% equivalent) meta/`+1` overlap → top/bottom intersection false PASS.

Runtime 정리:

- 모든 agent-browser session 종료.
- local-final process·Podman container·task network 종료.
- port `8000`, `54322`, `10206` listener 0.
- QA가 생성한 `.env.local` 삭제.
- cleanup receipt: `.omo/evidence/score-entry-ui-and-1v1/sc4/cleanup.md`.

## 잔여 위험

- Podman rootless compose cleanup 중 netns permission 경고가 출력됐지만 사후 container·network·port 검증은 모두 비어 있었다.
- controlled DB stop은 tmpfs를 초기화하므로 사후 row-count 비교는 사용할 수 없었다. 경로 불변·alert·버튼 재활성화와 자동 테스트를 결합해 실패 결과를 검증했다.
- visual dual-oracle 결과는 Stage 3에서 확정한다.

## 다음 단계 영향

- Stage 3는 현재 source 이후 생성한 fresh 9개 capture의 design-system/functional 및 visual/CJK oracle을 통과해야 한다.
- review-work 병렬 검토에서 criterion-cited blocker가 나오면 해당 surface만 재검증한다.

## 승인 요청

- 현재 스레드의 PR 게시까지 명시 승인에 따라 Stage 2 산출물과 검증 결과를 승인된 것으로 적용하고 Stage 3로 진행한다.
