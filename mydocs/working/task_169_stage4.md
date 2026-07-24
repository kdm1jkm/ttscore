# 단계 보고서 — Task #169 Stage 4

GitHub Issue: [#169](https://github.com/kdm1jkm/ttscore/issues/169)
구현계획서: [`task_169_impl.md`](../plans/task_169_impl.md)
Stage: 4

## 단계 목적

Event/Competition polling fallback 변경을 browser smoke와 통합 검증으로 확인하고 최종 보고서 작성 전 상태를 고정했다.

## 산출물

| 파일 | 변경 요약 |
|---|---|
| `src/app/_live/event-competition-realtime.tsx` | smoke 중 확인한 in-flight release 누락을 보정. refresh effect cleanup에서 `refreshPendingRef.current = false`로 reset |
| `tests/event-competition-realtime.test.ts` | pending flag cleanup reset 회귀 assertion 추가 |
| `mydocs/working/task_169_stage4.md` | Stage 4 smoke·통합 검증 결과 기록 |
| `mydocs/report/task_169_report.md` | 최종 보고서 작성 |

## 본문 변경 정도 / 본문 무손실 여부

Stage 4 smoke에서 polling refresh 뒤 effect cleanup이 pending release timer를 정리하면서 `refreshPendingRef`가 true로 남을 수 있음을 확인했다. 이 경우 이후 polling tick이 `polling-skipped-in-flight`로 고정되어 remote snapshot이 stale 상태로 남았다. cleanup에서 pending flag를 명시 reset하도록 보정했고, Event/Competition targeted tests와 browser smoke를 재실행했다.

## 검증 결과

실행 명령:

```bash
node --env-file-if-exists=.env --test tests/event-competition-realtime.test.ts tests/event-competition-ui.test.ts
corepack pnpm test
corepack pnpm build
# local final server: corepack pnpm local:final -- 169
# browser smoke at http://127.0.0.1:10169
git diff --check
git status --short
```

결과:

- OK — targeted tests: `tests 14`, `pass 14`, `fail 0`.
- OK — `corepack pnpm test`: `tests 478`, `pass 478`, `fail 0`.
- OK — `corepack pnpm build`: Next.js 16.2.10 production build 성공.
- OK — `git diff --check` 경고 없음.
- OK — browser smoke 서버 포트는 `10000 + 169 = 10169`.
- OK — Event two-browser smoke:
  - Browser A edit URL에서 `Task 169 Smoke Event` 생성.
  - Browser B public URL은 `WebSocket` constructor를 throw하도록 차단해 Broadcast/WebSocket 수신 실패 조건을 만들었다.
  - Browser A에서 event name을 `Task 169 Smoke Event Polling`으로 저장해 revision 2를 만들었다.
  - Browser B는 수동 새로고침 없이 `Task 169 Smoke Event Polling`, `revision 2`로 갱신됐다.
- OK — Competition two-browser smoke:
  - Browser A에서 event-owned competition `Task 169 Smoke Competition` 생성.
  - Browser B public competition URL은 `WebSocket` constructor를 throw하도록 차단했다.
  - Browser A에서 참가자 `One`, `Two`를 저장해 revision 2를 만들었다.
  - Browser B는 수동 새로고침 없이 `revision 2 · 참가자 2명`으로 갱신됐다.
- OK — local final server 종료: `hub stop task169-final`로 종료했다. 종료 snapshot은 강제 종료에 따른 `exit=1`을 반환했지만 process는 남아 있지 않다.

## 잔여 위험

- Browser smoke는 local Supabase와 headless Chromium 조건에서 수행했다. production network jitter와 browser timer throttling은 policy/test로 방어하되 production 직접 검증은 별도 배포 후 확인 대상이다.
- Realtime이 정상 동작하는 조건에서는 polling이 보완 경계로 남는다. smoke에서는 WebSocket constructor 차단으로 fallback 경로를 강제로 확인했다.

## 다음 단계 영향

- 최종 보고서에 Stage 4 smoke 결과와 local `origin/main` merge 사유를 기록한다.
- PR 게시 전에는 task-final-report Skill 단계에서 clean working tree와 PR 본문 검증 구조를 다시 확인해야 한다.

## 승인 요청

작업지시자가 “최종보고서까지 진행”을 명시했으므로 최종 보고서를 함께 커밋하고 PR 게시 전 상태에서 보고한다.
