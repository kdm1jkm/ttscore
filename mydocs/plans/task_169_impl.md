# 구현계획서 — Task #169

수행계획서: [`task_169.md`](task_169.md)
GitHub Issue: [#169](https://github.com/kdm1jkm/ttscore/issues/169)

## 단계 개요

| Stage | 제목 | 주요 산출 | 검증 |
|---|---|---|---|
| 1 | refresh 경계와 Next.js 문서 확인 | `mydocs/working/task_169_stage1.md`, Event/Competition refresh boundary 조사 결과 | Next.js docs 확인 가능 여부, source boundary 확인, `git diff --check` |
| 2 | polling fallback 정책 구현 | Event/Competition refresh provider/hook, Event/Competition page/console 연결 | targeted provider/hook tests, `git diff --check` |
| 3 | diagnostic과 regression tests 보강 | Event/Competition realtime/UI tests, diagnostics source boundary | `node --env-file-if-exists=.env --test tests/event-competition-realtime.test.ts tests/event-competition-ui.test.ts`, `git diff --check` |
| 4 | smoke·통합 검증과 최종 보고 | `mydocs/working/task_169_stage4.md`, `mydocs/report/task_169_report.md` | two-browser smoke at `10169`, `pnpm test`, `pnpm build`, `git diff --check`, `git status --short` |

## 문서 위치 확인

수행계획서의 문서 위치 판단과 동일하게 공식 제품 문서 변경은 수행하지 않는다. task 고유 계획, 단계 결과, 최종 결과만 `mydocs/` 산출물로 기록한다.

| 파일 | 수행계획서상 선택 위치 | Stage 산출물 경로 | 일치 여부 | 비고 |
|---|---|---|---|---|
| `mydocs/plans/task_169_impl.md` | `mydocs/plans/` | `mydocs/plans/task_169_impl.md` | OK | 승인된 수행계획의 단계별 구현·검증 계획이다. |
| `mydocs/working/task_169_stage{N}.md` | `mydocs/working/` | `mydocs/working/task_169_stage{N}.md` | OK | 단계별 구현·검증 결과 기록 위치다. |
| `mydocs/report/task_169_report.md` | `mydocs/report/` | `mydocs/report/task_169_report.md` | OK | 최종 수용 기준, smoke, 통합 검증 결과를 남긴다. |
| 공식 제품 문서 | 해당 없음 | 해당 없음 | OK | 이번 변경은 내부 stale fallback 동작이며 별도 사용자 문서 변경이 필요하지 않다. |

## Stage 1 — refresh 경계와 Next.js 문서 확인

### 산출물

신규:

- `mydocs/working/task_169_stage1.md`

수정 가능:

- 없음. Stage 1은 조사와 확정만 수행한다.

### 변경 내용

- `node_modules/next/dist/docs/`에서 현재 Next.js 16 client navigation/refresh 관련 문서를 확인한다. `node_modules`가 없으면 확인 불가 사실을 기록하고, source 변경 전 dependency install 또는 대체 확인이 필요한지 판단한다.
- Event/Competition 현재 boundary를 확인한다.
  - `src/app/e/[eventCode]/page.tsx`
  - `src/app/c/[competitionCode]/page.tsx`
  - `src/app/event-console.tsx`
  - `src/app/competition-console.tsx`
  - `tests/event-competition-realtime.test.ts`
- #163 산출물 부재와 현재 checkout의 `realtime.subscribe` 부재가 구현 범위를 막는지 판단한다.
- polling fallback의 최소 계약을 확정한다.
  - 기본 foreground interval `10_000ms`
  - refresh error 시 capped exponential backoff `10_000ms → 20_000ms → 40_000ms → 80_000ms → 160_000ms → 240_000ms`
  - tick jitter ±20%
  - Realtime, polling, visibility 복귀 refresh 중 어떤 경로든 마지막 수신 성공 시 timer reset
  - in-flight coalescing

### 검증

```bash
git diff --check
```

### 커밋

```text
Task #169 Stage 1: refresh 경계 확인
```

## Stage 2 — polling fallback 정책 구현

### 산출물

신규:

- `src/app/event-competition-refresh-provider.tsx` 또는 동등한 공용 client provider/hook 파일
- provider/hook behavior targeted test 파일 또는 기존 Event/Competition test 보강
- `mydocs/working/task_169_stage2.md`

수정 가능:

- `src/app/e/[eventCode]/page.tsx`
- `src/app/c/[competitionCode]/page.tsx`
- `src/app/event-console.tsx`
- `src/app/competition-console.tsx`
- `tests/event-competition-realtime.test.ts`
- `tests/event-competition-ui.test.ts`

### 변경 내용

- Event/Competition 화면이 공용 refresh provider/hook 경계를 사용하게 연결한다.
- provider/hook에는 `refresh`, `now`, `setTimeout`, `clearTimeout`, `random` 같은 테스트 주입 지점을 최소한으로 둔다.
- foreground 기본 interval은 `10_000ms`로 고정한다.
- polling refresh 실패 시 capped exponential backoff를 증가시키고, 성공 시 기본 interval로 reset한다.
- Realtime event, polling refresh, visibility 복귀 refresh 중 어떤 경로든 성공하면 마지막 수신 성공 시각을 갱신하고 다음 timer를 기본 interval 기준으로 다시 계산한다.
- 각 timer에는 ±20% jitter를 적용하되, test에서는 deterministic random을 주입해 범위를 검증한다.
- in-flight refresh가 있으면 새 tick은 중복 refresh를 시작하지 않고 diagnostic만 남긴다.
- hidden/background 상태에서는 polling을 pause 또는 완화하고, visible 복귀 시 즉시 coalesced refresh를 예약한다.

### 검증

```bash
node --env-file-if-exists=.env --test tests/event-competition-realtime.test.ts tests/event-competition-ui.test.ts
git diff --check
```

### 커밋

```text
Task #169 Stage 2: polling fallback 정책 구현
```

## Stage 3 — diagnostic과 regression tests 보강

### 산출물

신규:

- `mydocs/working/task_169_stage3.md`

수정 가능:

- Stage 2에서 추가한 provider/hook 파일
- `tests/event-competition-realtime.test.ts`
- `tests/event-competition-ui.test.ts`
- 필요 시 Event/Competition diagnostic source boundary 파일

### 변경 내용

- Realtime delivery diagnostic과 polling refresh diagnostic을 source/test에서 분리한다.
- 최소 diagnostic 경계는 다음 의미를 구분한다.
  - auth/session/realtime-auth/subscribe
  - polling-refresh-success
  - polling-refresh-error
  - polling-skipped-in-flight
  - polling-visibility-paused
  - polling-timer-reset-after-success
- source-text test에만 의존하지 않고 provider/hook behavior test로 interval, backoff, jitter, timer reset을 방어한다.
- 기존 Event/Competition Realtime boundary test가 Room Realtime 경계를 잘못 건드리지 않는지 확인한다.

### 검증

```bash
node --env-file-if-exists=.env --test tests/event-competition-realtime.test.ts tests/event-competition-ui.test.ts
git diff --check
```

### 커밋

```text
Task #169 Stage 3: polling diagnostic 테스트 보강
```

## Stage 4 — smoke·통합 검증과 최종 보고

### 산출물

신규:

- `mydocs/working/task_169_stage4.md`
- `mydocs/report/task_169_report.md`

수정 가능:

- Stage 2~3 변경 파일의 후속 정리

### 변경 내용

- 포트 `10169`에서 Event/Competition browser smoke를 수행한다.
- 가능한 경우 두 브라우저 조건으로 Broadcast 미수신 또는 구독 실패 조건에서 polling 갱신을 확인한다.
- 불가피하게 외부 Supabase/브라우저 조건이 부족하면, 실행 가능한 smoke와 targeted tests가 어떤 계약을 대신 검증했는지 최종 보고서에 한계로 분리한다.
- `pnpm test`, `pnpm build`, `git diff --check`, `git status --short` 결과를 최종 보고서에 기록한다.
- 공식 제품 문서 변경 없음과 security checklist 결과를 최종 보고서에 기록한다.

### 검증

```bash
# browser smoke: pnpm dev -p 10169 또는 pnpm start -p 10169, 완료 후 서버 종료
pnpm test
pnpm build
git diff --check
git status --short
```

### 커밋

```text
Task #169 Stage 4 + 최종 보고서: polling fallback 검증 정리
```

## 검증

- 각 Stage 검증 명령은 단계 보고서 작성 전에 실행한다.
- 실패한 검증은 단계 완료로 처리하지 않는다.
- 계획 변경이 필요하면 구현계획서를 먼저 갱신하고 작업지시자 승인을 받는다.
- 문서 위치가 수행계획서 판단과 달라지면 구현 전에 수행계획서 또는 구현계획서를 갱신하고 작업지시자 승인을 받는다.

## 커밋

- 단계 커밋은 단계 산출물과 `mydocs/working/task_169_stage{N}.md`를 함께 묶는다.
- 최종 단계는 `mydocs/report/task_169_report.md`를 함께 묶어 커밋한다.
- 커밋 메시지는 계획서에 적은 표준 형식을 따른다.

## 단계 의존성

- Stage 2는 Stage 1의 refresh boundary와 Next.js 확인 결과 확정 후 진행한다.
- Stage 3은 Stage 2 provider/hook 계약 구현 후 진행한다.
- Stage 4는 Stage 2~3 targeted tests 통과 후 진행한다.

## 위험과 대응

- **Next.js 문서 부재**: `node_modules`가 설치되지 않아 `node_modules/next/dist/docs/`를 확인할 수 없으면 dependency install 또는 기존 저장소 패턴 확인 결과를 단계 보고서에 남긴다.
- **#163 산출물 부재**: 현재 checkout에 #163 Realtime provider가 없으면 polling fallback이 별도 refresh provider를 먼저 만들 수 있는지 판단하고, #163 의존 구현이 필요하면 범위 변경을 보고한다.
- **polling 부하**: 기본 interval이 10초이므로 visibility pause, in-flight coalescing, capped backoff, jitter를 필수 계약으로 둔다.
- **timer reset 누락**: Realtime 성공만 reset하고 polling 성공을 놓치는 버그를 behavior test로 방어한다.
- **security**: production secret 원문 기록과 Supabase destructive operation은 수행하지 않는다. diagnostic에는 secret/token 값을 포함하지 않는다.

## 승인 요청 사항

작업지시자가 “최종보고서까지 진행”을 명시했으므로 이 구현계획의 Stage 1~4를 순차 진행하고, 최종 보고서 작성 후 PR 게시 전 상태에서 결과를 보고한다.
