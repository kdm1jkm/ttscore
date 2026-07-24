# 단계 보고서 — Task #164 Stage 2

GitHub Issue: [#164](https://github.com/kdm1jkm/ttscore/issues/164)
구현계획서: [`task_164_impl.md`](../plans/task_164_impl.md)
Stage: 2

## 단계 목적

Stage 1의 `conflict: "stale-revision"` state 계약을 Event/Competition 편집 UI에 연결해, 사용자가 stale revision을 일반 입력 오류와 구분하고 최신 snapshot을 읽은 뒤 재시도할 수 있게 했다.

## 산출물

| 파일 | 변경 요약 |
|---|---|
| `src/app/stale-revision-recovery.tsx` | stale revision 전용 안내와 “최신 상태 새로고침” 버튼을 표시하는 공통 client component를 추가했다. |
| `src/app/event-console.tsx` | Event name save state가 stale conflict일 때 recovery component를 표시한다. |
| `src/app/competition-console.tsx` | Competition DSL draft/apply, entries, start state가 stale conflict일 때 각각 recovery component를 표시한다. |
| `tests/event-competition-ui.test.ts` | conflict flag에서만 refresh boundary가 연결되는 source-level regression을 추가했다. |

## 본문 변경 정도 / 본문 무손실 여부

기존 form action, pending button, validation message 출력은 유지했다. stale conflict flag가 있는 경우에만 안내 영역을 추가로 표시한다. 자동 retry는 추가하지 않았고, refresh 버튼은 기존 코드의 start success reload 패턴과 같이 `window.location.reload()`를 호출하게 했다.

## 검증 결과

실행 명령:

```bash
node --env-file-if-exists=.env --test tests/event-competition-ui.test.ts
git diff --check
```

결과:

- OK — `event-competition-ui.test.ts`: 3 tests, 1 suite, 3 pass, 0 fail.
- OK — `git diff --check`: 출력 없음.

Next.js 문서 확인:

- `node_modules`가 설치되어 있지 않아 `node_modules/next/dist/docs/`는 직접 읽을 수 없었다.
- 동일 버전 tarball `next@16.2.10`을 `npm pack`으로 임시 경로에 받아 `package/dist/docs/01-app/02-guides/server-actions.md`, `package/dist/docs/01-app/02-guides/forms.md`, `package/dist/docs/01-app/03-api-reference/04-functions/use-router.md`, `package/dist/docs/01-app/03-api-reference/04-functions/refresh.md`를 확인했다.
- 확인 내용: `useActionState`는 action return state를 UI에 표시하는 공식 경로이고, `router.refresh()`는 client state를 보존할 수 있다. 이번 stale recovery는 최신 snapshot과 controlled input 초기화를 확실히 다시 맞추기 위해 기존 코드에 이미 있는 full reload 패턴을 사용했다.

## 잔여 위험

- full reload는 임시 입력을 보존한다고 보장하지 않는다. UI 문구는 최신 상태 확인 후 다시 시도하도록 안내한다.
- browser smoke는 Stage 3에서 통합 기준으로 수행한다.

## 다음 단계 영향

- Stage 3에서 form/UI targeted tests, lint, smoke 또는 동등 smoke를 묶어 최종 수용 기준을 확인한다.

## 승인 요청

- 작업지시자가 “최종보고서까지 작성”을 명시했으므로 Stage 3으로 계속 진행했다.
