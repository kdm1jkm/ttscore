# Task #189 구현계획서 — 테마 선택 기능 추가

수행계획서: [`task_189.md`](task_189.md)
GitHub Issue: [#189](https://github.com/kdm1jkm/ttscore/issues/189)

## 단계 개요

| Stage | 제목 | 주요 산출 | 검증 |
|---|---|---|---|
| 1 | 테마 상태·초기 적용 계약 | `src/lib/theme-preferences.ts`, `src/app/layout.tsx`, `src/app/globals.css` | 상태 파싱·저장·시스템 감지·CSP 초기화 계약 테스트 |
| 2 | 전역 테마 선택 UI | `src/components/ttscore/theme-selector.tsx`, `src/components/ui/dropdown-menu.tsx` | 단일 선택 의미·키보드·전역 노출 UI 테스트 |
| 3 | 통합 접근성·지속성 검증 | 테마 관련 테스트 및 필요한 토큰 보정 | lint, 전체 관련 테스트, build, 포트 10189 수동 검증 |

## 문서 위치 확인

수행계획서에서 별도 제품 문서는 만들지 않고 Task 산출물만 `mydocs/`에 두기로 한
판단을 그대로 따른다.

| 파일 | 수행계획서상 선택 위치 | Stage 산출물 경로 | 일치 여부 | 비고 |
|---|---|---|---|---|
| `task_189_impl.md` | `mydocs/plans/` | `mydocs/plans/task_189_impl.md` | OK | 구현 전 단계·검증 경계 |
| `task_189_stage{N}.md` | `mydocs/working/` | `mydocs/working/task_189_stage{N}.md` | OK | 각 Stage 완료·검증 기록 |
| `task_189_report.md` | `mydocs/report/` | `mydocs/report/task_189_report.md` | OK | 최종 결과 기록 |
| 해당 없음 | `docs/` 변경 없음 | 해당 없음 | OK | 새 사용자·API·아키텍처 계약이 없음 |

## Stage 1 — 테마 상태·초기 적용 계약

### 산출물

신규:

- `src/lib/theme-preferences.ts`
- `tests/ui/theme-preferences.test.ts`

수정:

- `src/app/layout.tsx`
- `src/app/globals.css`
- `tests/ui/color-tokens.test.ts`

### 변경 내용

- `ThemePreference`를 `system | light | dark | blue | mono`로 고정하고, 저장 키를
  `ttscore:theme:v1`로 정의한다. 알 수 없거나 손상된 값은 `system`으로 복구한다.
- `system`은 `matchMedia("(prefers-color-scheme: dark)")` 결과에 따라 `.dark`를
  전환하고 시스템 설정 변경을 구독한다. 명시 테마는 시스템 설정보다 우선한다.
- `html`에는 사용자 선택을 `data-theme-preference`로 기록한다. `blue`·`mono`는
  `data-theme`, `dark`는 `.dark`에 매핑하며 다른 상태로 전환할 때 남은 속성과 class를
  제거해 조합 오염을 막는다.
- 기존 CSS 의미 토큰 구조를 유지하면서 각 지원 테마의 토큰 계약과
  `color-scheme`을 명시한다. `blue`·`mono`는 라이트 표면의 색상 변형으로 정의하고,
  다크 표면은 `dark` 하나로 제공한다.
- 현재 `proxy.ts`가 전달하는 `x-nonce`를 Root Layout에서 읽어 nonce가 있는 native
  inline script를 `<head>`에 배치한다. hydration 전에 저장값·시스템 설정을 적용하고,
  `html`과 script에는 `suppressHydrationWarning`을 사용한다. script 자체에 경고 억제
  범위를 두는 이유는 브라우저가 nonce HTML 속성값을 빈 문자열로 숨기기 때문이다.
  CSP 정책 자체는 완화하지 않는다.
- 구현 직전 설치된 Next.js 16의 `node_modules/next/dist/docs/`에서 Script·CSP·nonce
  가이드를 다시 확인하고, 문서와 다른 API가 확인되면 구현 전에 계획 변경 승인을 받는다.

### 검증

```bash
pnpm test -- tests/ui/theme-preferences.test.ts tests/ui/color-tokens.test.ts tests/http/content-security-policy.test.ts
git diff --check
```

### 커밋

```text
Task #189 Stage 1: 테마 상태와 초기 적용 계약 구현
```

## Stage 2 — 전역 테마 선택 UI

### 산출물

신규:

- `src/components/ttscore/theme-selector.tsx`
- `tests/ui/theme-selector.test.ts`

수정:

- `src/app/layout.tsx`
- `src/components/ui/dropdown-menu.tsx`

### 변경 내용

- Root Layout에 `ThemeSelector`를 한 번 배치해 홈·경기방·행사·대회 화면에서 같은
  컨트롤에 접근하게 한다. 화면 전체가 조작면인 경기 입력·점수판 경로는 컨트롤 겹침을
  막기 위해 선택기만 숨기고 이미 선택된 전역 테마는 그대로 적용한다.
- 탁구 라켓의 양면 색을 연상시키는 절제된 2색 표식을 테마 버튼의 단일 시각 서명으로
  사용한다. 주변 레이아웃과 타이포그래피는 기존 TTScore 체계를 유지하며 장식 요소를
  추가하지 않는다.
- 버튼에는 화면 표시명 `테마`와 접근 가능한 이름을 제공하고, 작은 화면에서도
  최소 터치 영역·safe-area·가시적인 포커스 링을 보장한다. 주요 조작부를 가리지 않는
  전역 모서리 위치를 실제 화면 캡처로 점검한다.
- Radix Dropdown Menu에 radio group/item 래퍼를 추가해 다섯 선택지가 단일 선택으로
  노출되게 한다. 선택 항목은 체크 표시, 이름, 짧은 설명을 함께 제공한다.
- 최초 client mount에서 현재 DOM 상태를 읽어 UI 상태를 맞춘다. 선택 시 DOM 적용과
  `localStorage` 저장을 즉시 수행하고, `system`일 때만 시스템 테마 변경 listener를
  유지·정리한다.
- 인터페이스 문구는 `시스템 설정`, `밝게`, `어둡게`, `블루`, `모노`로 사용자가
  제어하는 결과를 직접 표현한다.

### 검증

```bash
pnpm test -- tests/ui/theme-selector.test.ts tests/ui/theme-preferences.test.ts tests/ui/color-tokens.test.ts
pnpm lint
git diff --check
```

Issue #189 전용 개발 서버 `pnpm dev -p 10189`에서 메뉴 열기, 화살표·Enter·Escape 조작,
선택 표시, 모바일 터치 영역, 주요 화면과의 겹침을 확인하고 서버 종료 결과를 기록한다.

### 커밋

```text
Task #189 Stage 2: 전역 테마 선택 UI 연결
```

## Stage 3 — 통합 접근성·지속성 검증

### 산출물

수정:

- `src/app/globals.css` 및 테마 선택 관련 파일(검증에서 확인된 보정만 허용)
- `tests/ui/theme-preferences.test.ts`
- `tests/ui/theme-selector.test.ts`
- `tests/ui/color-tokens.test.ts`

### 변경 내용

- 기본·blue·mono·dark 각각에서 홈, 경기방, 경기 입력, 행사·대회 화면의 배경·텍스트·경계·
  강조·위험·포커스 토큰이 일관되게 적용되는지 확인하고 필요한 토큰만 보정한다.
- 새로고침 후 명시 선택 유지, 잘못된 저장값 복구, `system`의 OS 설정 변경 반영,
  테마 전환 시 남은 class/data 속성 제거를 검증한다.
- 키보드만으로 선택 가능 여부, 포커스 표시, 텍스트와 컨트롤의 기본 대비,
  `prefers-reduced-motion` 계약을 확인한다.
- 운영 서버 검증은 `pnpm local:final -- 189`를 사용해 앱 포트 `10189`를 고정한다.
  HTTP 응답과 주요 시나리오 확인 후 앱 서버와 Compose project가 종료되었는지 기록한다.

### 검증

```bash
pnpm lint
pnpm test -- tests/ui/theme-preferences.test.ts tests/ui/theme-selector.test.ts tests/ui/color-tokens.test.ts tests/http/content-security-policy.test.ts
pnpm build
pnpm local:final -- 189
git diff --check
```

### 커밋

```text
Task #189 Stage 3: 테마 지속성과 접근성 검증 완료
```

## 검증

- 각 Stage 검증 명령은 단계 보고서 작성 전에 실행한다.
- 실패한 검증은 단계 완료로 처리하지 않는다.
- 개발·운영 서버는 모두 앱 포트 `10189`를 사용하며 종료와 Compose 정리를 확인한다.
- 계획 변경이 필요하면 구현계획서를 먼저 갱신하고 작업지시자 승인을 받는다.
- 문서 위치가 수행계획서 판단과 달라지면 구현 전에 수행계획서를 갱신하고 작업지시자
  승인을 받는다.

## 커밋

- 단계 커밋은 단계 산출물과 `mydocs/working/task_189_stage{N}.md`를 함께 묶는다.
- 커밋 메시지는 `Task #189 Stage {N}: {핵심 내용 요약}` 형식을 따른다.

## 단계 의존성

- Stage 2는 Stage 1의 상태·DOM·CSS 계약과 초기화 방식이 확정되고 Stage 1 보고서가
  승인된 뒤 진행한다.
- Stage 3은 Stage 2의 전역 UI와 수동 배치 검증이 완료되고 Stage 2 보고서가 승인된 뒤
  진행한다.

## 위험과 대응

- **초기 색상 깜빡임**: nonce 기반 inline 초기화로 hydration 전에 적용하고
  운영 CSP에서 실제 실행 여부를 확인한다.
- **CSP 회귀**: 기존 nonce와 `strict-dynamic`을 유지하고 CSP 테스트·운영 브라우저 콘솔을
  확인한다. `unsafe-inline` 추가는 허용하지 않는다.
- **테마 상태 조합 오염**: 모든 전환이 `.dark`, `data-theme`,
  `data-theme-preference`를 한 함수에서 정규화하도록 하고 전환 행렬 테스트를 둔다.
- **전역 컨트롤 겹침**: desktop·mobile 주요 화면을 캡처해 고정 위치와 safe-area를 검토하고,
  Stage 2 범위에서 위치만 보정한다.
- **대비 회귀**: 기존 의미 토큰을 우선 사용하고 테마별 배경/전경·포커스 조합을 Stage 3에서
  점검한다.

## 승인 요청 사항

- 위 3개 Stage의 산출물, 검증 명령, 커밋 메시지 경계를 승인해 주십시오.
- blue·mono를 라이트 표면 색상 변형으로 유지하고 dark를 별도 어두운 테마로 제공하는
  상태 모델을 승인해 주십시오.
- 기존 CSP nonce를 사용한 hydration 전 초기화와 전역 radio-menu 형태의 테마 컨트롤을
  승인해 주십시오.
