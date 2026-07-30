# Task #196 Stage 5 완료보고서

GitHub Issue: [#196](https://github.com/kdm1jkm/ttscore/issues/196)
구현계획서: [`task_196_impl.md`](../plans/task_196_impl.md)
Stage: 5

## 단계 목적

테스트 위치를 source 소유권과 실행 경계에 대응시키고, 재귀 test glob의 실제 수집 결과를 기준으로 중복 wrapper를 제거한다. UI 전면 리팩터링 직전의 화면·viewport·theme 기준도 실제 브라우저에서 확인한다.

## 산출물

| 경로 | 변경 요약 |
|---|---|
| `tests/app/**` | create flow, rendering strategy, resource form, Competition DSL editor와 Room route 표시 모델 테스트를 route 책임별로 모았다. |
| `tests/domain/{competition,event,match,resource,room}/**` | 평면 competition/event 파일과 남은 match/room 규칙을 source domain 경로에 대응시켰다. |
| `tests/server/{competition,event}/**` | application service, DSL hash와 snapshot projector 테스트를 서버 리소스 경계에 배치했다. |
| `tests/support/aggregate-stores.ts` | Event와 Competition service 테스트가 공유하는 memory store를 테스트 support 경계에 뒀다. |
| `tests/ui/event-competition.test.ts` | source 문자열 기반 제품 UI 검사를 기존 UI 테스트와 모았다. |
| `tests/*.test.ts` wrapper 6개 | 재귀 glob이 이미 실행하는 테스트를 다시 import하던 1줄 중복 wrapper를 제거했다. |
| `docs/testing.md` | 현재 테스트 구조, 고유 수집 수, coverage와 mutation 대상 경로를 실제 상태로 갱신했다. |
| `scripts/mutation-core.mjs` | Stage 2~4에서 이동한 domain/Room service의 실제 경로를 사용하도록 수정했다. |
| `mydocs/working/task_196_stage5.md` | 수집 동등성, UI 기준선과 검증 결과를 기록했다. |

## 테스트 수집 비교

| 구분 | 테스트 파일 | 테스트 | suite | 결과 |
|---|---:|---:|---:|---|
| 이동 전 package 실행 | 110개(1줄 wrapper 6개 포함) | 543 | 90 | 543 passed |
| 이동 후 고유 수집 | 104개 | 503 | 84 | 503 passed |

40개 테스트와 6개 suite의 차이는 wrapper가 다시 실행한 architecture 5개, client boundary 3개, CSP 2개, rate-limit 2개, Room application 20개, Room realtime 8개다. 실제 테스트 본문과 assertion은 삭제하지 않았고, `tests/**/*.test.ts`가 모든 104개 파일을 직접 수집한다. `tests/` 루트에는 `.test.ts`가 0개다.

## UI 기준선

실행 조건:

- Next.js 16.2.10 개발 서버: `pnpm dev -p 10196`
- desktop viewport: 1440 × 900
- mobile viewport: 390 × 844
- 확인 route: `/`, `/create`
- 확인 theme: system이 해석한 dark, 명시적 light

확인 결과:

- `/` desktop dark는 `main` 안에 H1 `TTScore`, 설명, `/create` 링크, 닫힌 행사·대회 disclosure가 순서대로 있고 전역 `테마 선택` 버튼이 별도 존재한다.
- `/create` desktop dark는 H1 `경기방을 설정하세요` 아래 경기 준비·설정·참가자 관리·대진 설정 H2를 유지하고, 설정/참가자 영역이 넓은 화면에서 두 열로 배치된다.
- `/create` mobile dark/light는 같은 heading·fieldset·form 의미 구조를 한 열로 유지했다. 390px viewport에서 document scroll width는 375px로 viewport를 넘지 않았다.
- system dark에서 `html.dark`, 명시적 light에서 `dark` 제거를 확인했다. theme menu는 `menu`와 시스템·밝게·어둡게·블루·모노 `menuitemradio` 구조다.
- 참가자가 없는 초기 상태에서 경기 시작 버튼은 disabled이며, 설정 선택은 pressed/radio 상태로 노출된다.
- Supabase 환경이 없는 개발 서버였으므로 저장 aggregate가 필요한 Event·Competition·Room code route는 기준 화면을 생성하지 않았다. 이들 화면은 기존 source/접근성 UI 테스트를 기준으로 보존하고, 최종 검증에서도 환경 한계를 명시한다.
- 기준 screenshot은 비교용 임시 증거로만 확인하고 repository에는 추가하지 않았다. 확인 후 viewport override, browser tab, 개발 서버와 임시 로그를 모두 정리했으며 포트 10196이 비어 있음을 확인했다.

## 검증 결과

실행 명령:

```powershell
pnpm exec tsc --noEmit
pnpm lint
pnpm test
pnpm test:coverage
pnpm test:coverage:core
node --env-file-if-exists=.env --test tests/architecture/*.test.ts
pnpm build
git diff --check
```

결과:

- OK — TypeScript와 Biome 검사가 통과했다.
- OK — 고유 503개 테스트·84개 suite가 모두 통과했다.
- OK — 전체 coverage Line 91.25%, Branch 84.37%, Functions 90.93%로 gate를 통과했다.
- OK — 핵심 coverage Line 94.67%, Branch 87.44%, Functions 95.63%로 gate를 통과했다.
- OK — 새 경로의 architecture 테스트 8개가 직접 수집되어 통과했다.
- OK — Next.js production build와 `git diff --check`가 통과했다.
- OK — Task #196 전용 포트 10196의 desktop/mobile, dark/light 기준 화면을 확인했다.

## 잔여 위험

- source 문자열을 읽는 UI 테스트는 Stage 6의 경로 이동과 primitive 전환에 맞춰 검사 대상 경로를 갱신해야 한다. assertion의 사용자 의미는 유지한다.
- Supabase-backed 화면은 실제 데이터 fixture 없이 시각 기준을 확보하지 못했다. Stage 6에서는 기존 UI 계약 테스트와 가능한 정적 shell을 우선 비교하고 확인하지 못한 화면을 보고한다.
- mutation runner 대상 경로는 실제 source로 복구했지만 mutation testing은 일반 Stage gate가 아니므로 이 단계에서 실행하지 않았다.

## 다음 단계 영향

- Stage 6은 이 커밋의 고유 503개 테스트와 104개 test file을 회귀 기준으로 사용한다.
- UI 파일을 route 가까이 옮긴 뒤 테스트도 이미 마련된 `tests/app`, `tests/ui`, `tests/architecture` 책임에서 경로만 갱신한다.
- Tailwind 직접 소유권을 `src/components/ui/**`와 `src/app/globals.css`로 제한하고, `src/components/ttscore/**`와 `src/app/**`는 표현 primitive API만 사용하게 전환한다.

## 승인 요청

- 작업지시자가 최종 결과보고서까지 연속 승인했으므로, Stage 5 커밋 후 구현계획서의 마지막 구현 단계인 Stage 6 UI 전면 리팩터링으로 진행한다.
