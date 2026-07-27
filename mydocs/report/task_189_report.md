# Task #189 최종 보고서 — 테마 선택 기능 추가

GitHub Issue: [#189](https://github.com/kdm1jkm/ttscore/issues/189)

## 작업 요약

- 대상 이슈: #189
- 단계 수: 3
- 작업 목적: 전역 테마 선택과 hydration 전 초기 적용, 저장 지속성, 접근 가능한 선택 UI를
  추가하고 다섯 모드의 색상·대비 계약을 검증한다.

## 변경 파일 목록과 영향 범위

| 경로 | 변경 요약 | 영향 범위 |
|---|---|---|
| `src/lib/theme-preferences.ts` | system·light·dark·blue·mono 상태, 저장, DOM 적용, 초기화 스크립트 정의 | 전역 테마 상태와 새로고침 지속성 |
| `src/app/layout.tsx` | CSP nonce를 사용하는 hydration 전 초기화, 전역 선택기, Cache Components용 request-time Suspense 경계 배치 | 모든 App Router 화면의 첫 paint와 테마 접근 |
| `src/app/globals.css` | 테마별 의미 색상, color-scheme, 대비 및 중립 흑연색 dark 토큰 정의 | 배경·패널·텍스트·경계·강조 색상 |
| `src/components/ttscore/theme-selector.tsx` | 텍스트 없는 5개 radio 선택 메뉴와 system 모니터 아이콘 구현 | 전역 테마 조작 UI와 저장 동기화 |
| `src/components/ui/dropdown-menu.tsx` | Radix RadioGroup·RadioItem 래퍼 추가 | 단일 선택 의미, 키보드와 포커스 동작 |
| `tests/ui/theme-preferences.test.ts` | 값 파싱, 시스템 해석, DOM 정규화, 저장 실패, nonce 초기화 검사 | 상태·초기 적용 회귀 방지 |
| `tests/ui/theme-selector.test.ts` | 전역 배치, 5개 선택지, radio 의미, safe-area 계약 검사 | 선택 UI 회귀 방지 |
| `tests/ui/color-tokens.test.ts` | 테마별 WCAG AA 대비와 dark 배경값 검사 | 색상·대비 회귀 방지 |
| `tests/rendering-strategy.test.ts` | nonce request-time 경계와 Cache Components 결합 계약 검사 | 최신 main과의 정적·동적 렌더링 통합 회귀 방지 |
| `mydocs/plans/task_189.md`, `mydocs/plans/task_189_impl.md` | 작업 범위, 단계, 검증, 문서 위치 판단 기록 | Task 수행 근거 |
| `mydocs/working/task_189_stage1.md`~`task_189_stage3.md` | 단계별 구현·검증·사용자 피드백 보정 기록 | 단계 승인 이력 |

## 문서 위치 검증

별도 제품·사용자·API·아키텍처 문서는 변경하지 않았다. 수행계획서에서 정한 Task 산출물
위치와 실제 위치가 모두 일치한다.

| 파일 | 계획된 위치 | 실제 위치 | 결과 | 근거 |
|---|---|---|---|---|
| 수행·구현계획서 | `mydocs/plans/` | `mydocs/plans/task_189.md`, `mydocs/plans/task_189_impl.md` | OK | 계획 문서 위치 판단과 일치 |
| 단계 보고서 | `mydocs/working/` | `mydocs/working/task_189_stage1.md`~`task_189_stage3.md` | OK | 세 Stage 결과를 단계별 기록 |
| 최종 보고서 | `mydocs/report/` | `mydocs/report/task_189_report.md` | OK | 중앙 최종 보고서 템플릿 준수 |
| 제품 문서 | 변경 없음 | 변경 없음 | OK | 새 사용자·API·아키텍처 계약 없음 |

## 변경 전·후 정량 비교

| 지표 | 변경 전 | 변경 후 |
|---|---|---|
| 사용자가 선택할 수 있는 전역 테마 | 0개 | 5개(system·light·dark·blue·mono) |
| 테마 선택 저장 계약 | 없음 | `ttscore:theme:v1` 1개 |
| 테마 전용 자동 테스트 파일 | 0개 | 2개, 색상 토큰 검사 1개 확장 |
| 최신 전체 테스트 결과 | 해당 없음 | 541개 통과, 실패 0개 |
| Task 변경량 | 0 | 15개 파일 변경(최신 `origin/main` 기준) |
| 브라우저 warning/error | nonce hydration 경고 1건 재현 | production 최종 시나리오 0건 |

## 검증 결과

| 수용 기준 | 결과 |
|---|---|
| 다섯 선택값의 파싱·저장·시스템 해석 | OK — 전체 테스트에서 값 복구, matchMedia 해석, listener 계약 통과 |
| 첫 paint 전 테마 적용과 CSP nonce 유지 | OK — native nonce 초기화 계약·CSP 테스트·production 브라우저 경고 0건, 최신 통합 HTML의 CSP·script nonce 일치 |
| 전역 단일 선택 UI와 접근성 | OK — Radix radio menu 5개, 키보드·포커스·44px·safe-area 자동 및 수동 검증 통과 |
| 명시 선택 새로고침 지속성 | OK — production에서 mono 선택 후 새로고침에도 preference·palette 유지 |
| 테마 전환 시 DOM 조합 정규화 | OK — `.dark`, `data-theme`, `data-theme-preference` 전환 행렬 검사 통과 |
| 색상 대비와 dark 시각 보정 | OK — 지원 팔레트 핵심 조합 4.5:1 이상, dark page `#111315`·panel `#181b1f` 확인 |
| 주요 화면 전역 적용 | OK — `/`와 `/create`에서 선택기와 system dark 유지, 몰입형 경기 경로 숨김 계약 통과 |
| 정적·통합 검증 | OK — Biome 316개 파일, 전체 541개 테스트, coverage 기준, TypeScript, Next.js 16.2.10 Cache Components build 통과 |
| 운영 환경과 종료 정리 | OK — `pnpm local:final -- 189`, 포트 10189 응답, Task Compose 정상 기동 후 잔여 없음 |

### 단계별 검증 결과

- Stage 1: [`task_189_stage1.md`](../working/task_189_stage1.md) — 테마 상태·저장·시스템
  해석·nonce 초기화 계약과 hydration 경고 보정을 완료했다.
- Stage 2: [`task_189_stage2.md`](../working/task_189_stage2.md) — 전역 radio menu, 텍스트 없는
  분할 원, system 모니터 아이콘, desktop·mobile safe-area 검증을 완료했다.
- Stage 3: [`task_189_stage3.md`](../working/task_189_stage3.md) — WCAG AA 대비, production
  지속성·CSP·주요 화면, 중립 흑연색 dark 배경 보정을 완료했다.

### PR 통합 보정

- 최초 PR의 merge-ref에서 최신 main의 Cache Components와 Root Layout `headers()` 호출이
  결합되어 request-time API가 Suspense 밖에 있다는 build 실패를 확인했다.
- 진행 불가능 조건에 따라 `origin/main`을 merge하고, Next.js 16 공식 Cache Components·CSP
  가이드의 Root Layout 패턴대로 `headers()`와 nonce script·body를 `Suspense fallback={null}`
  내부의 async `RequestDocument`로 이동했다. nonce 기반 CSP가 요구하는 동적 문서 렌더링은
  유지하면서 다른 route의 PPR 경계를 보존했다.
- 보정 후 CI와 동일한 `pnpm verify`에서 90 suites·541 tests, 전체·핵심 coverage 기준,
  Cache Components production build가 통과했다. `pnpm local:final -- 189`의 `/`·`/create`·
  `/health` 200 응답과 CSP nonce·테마 script nonce 일치, 종료 후 잔여 없음도 재확인했다.

## 잔여 위험과 후속 작업

### 잔여 위험

- 브라우저 제어 환경에서 실제 OS 색상 설정을 실행 중 변경하지는 못했다. system의
  `matchMedia` change listener 등록·해제와 light·dark 해석은 자동 테스트로 검증했다.
- 행사·대회·실제 경기 데이터 화면은 별도 테스트 데이터를 생성하지 않았다. Root Layout과
  의미 색상 토큰 공유, 홈·만들기 화면 및 몰입형 경로 계약으로 전역 적용 경계를 확인했다.

### 후속 작업 후보

- 실제 기기에서 OS 테마를 실행 중 전환하는 탐색 검증은 필요 시 별도 QA Task로 수행한다.

## 작업지시자 승인 요청

- 최종 보고서와 수용 기준 검증 결과를 승인하면 PR 게시 절차로 진행한다.
