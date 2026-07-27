# Task #189 Stage 1 완료 보고서 — 테마 상태·초기 적용 계약

GitHub Issue: [#189](https://github.com/kdm1jkm/ttscore/issues/189)
구현계획서: [`task_189_impl.md`](../plans/task_189_impl.md)
Stage: 1

## 단계 목적

지원 테마의 상태·저장·해석 계약을 단일 유틸리티로 고정하고, 저장된 선택 또는 시스템
설정을 hydration 전에 전역 DOM과 CSS 토큰에 적용한다. Stage 2의 선택 UI가 사용할
상태 경계와 브라우저 저장 계약을 먼저 확정하는 단계다.

## 산출물

| 파일 | 변경 요약 |
|---|---|
| `src/lib/theme-preferences.ts` | 82줄 신규. 5개 선택값, 저장 키, 파싱·해석·DOM 적용·저장 함수와 초기화 스크립트 정의 |
| `src/app/layout.tsx` | 기존 CSP `x-nonce`를 읽어 native 테마 초기화 스크립트를 `<head>`에 배치하고 nonce 속성까지 hydration 경고 범위 지정 |
| `src/app/globals.css` | 기본·blue·mono에 light, dark에 dark `color-scheme` 계약 추가 |
| `tests/ui/theme-preferences.test.ts` | 141줄 신규. 값 검증, 시스템 해석, 전환 정규화, 저장 실패, 초기 스크립트, Root Layout nonce 계약 검증 |
| `tests/ui/color-tokens.test.ts` | 각 지원 팔레트의 `color-scheme` 회귀 검사 추가 |

## 본문 변경 정도 / 본문 무손실 여부

코드 작업이므로 문서 본문 무손실 여부는 해당 없다. 기존 CSS 색상값과 의미 토큰,
`proxy.ts`의 CSP 정책은 변경하지 않았다. 기존 blue·mono·dark selector 계약을 보존하면서
브라우저 내장 컨트롤에도 맞는 `color-scheme`만 추가했다.

## 검증 결과

실행 명령:

```bash
pnpm test -- tests/ui/theme-preferences.test.ts tests/ui/color-tokens.test.ts tests/http/content-security-policy.test.ts
pnpm exec biome check --write src/lib/theme-preferences.ts src/app/layout.tsx src/app/globals.css tests/ui/theme-preferences.test.ts tests/ui/color-tokens.test.ts
pnpm exec tsc --noEmit
git diff --check
```

결과:

- OK — 저장소 테스트 스크립트가 전체 suite를 실행했고 522개 테스트가 모두 통과했다.
- OK — 신규 테마 테스트 6개와 기존 색상 토큰·CSP 테스트가 통과했다.
- OK — Biome이 변경 파일 5개를 검사하고 2개 파일의 형식을 정규화한 뒤 오류 없이 종료했다.
- OK — TypeScript `--noEmit` 검사가 오류 없이 통과했다.
- OK — `git diff --check`가 경고 없이 통과했다.
- 참고 — 로컬 `node_modules`가 없어 `pnpm install --frozen-lockfile`로 lockfile과 일치하는
  Next.js 16.2.10 의존성을 복원한 뒤, 패키지 내부 Script·CSP·hydration 가이드를 확인했다.
- OK — 최초 보고 뒤 개발 브라우저에서 발견된 nonce 속성 hydration 경고를 재현했다.
  브라우저가 nonce HTML 속성값을 빈 문자열로 숨기는 동작과 React prop 비교가 원인이어서,
  Next.js hydration 가이드의 native inline script 방식으로 바꾸고 script 자체에
  `suppressHydrationWarning`을 적용했다. CSP nonce와 hydration 전 실행은 유지했다.
- OK — `pnpm dev -p 10189`에서 최초 진입과 새로고침 후 브라우저 warning/error가 모두
  0건임을 확인했다. 초기화 script가 `system`과 시스템 dark 상태를 적용했으며, 검증 후
  남은 Next child process를 작업 경로와 port로 확인해 종료하고 port 10189 해제를 확인했다.

## 잔여 위험

- 실제 운영 CSP에서 nonce가 초기화 Script 태그에 출력되고 첫 paint 전에 실행되는지는
  Stage 3 운영 서버·브라우저 검증이 필요하다.
- 시스템 색상 설정 변경 listener와 사용자 조작 UI는 Stage 2 산출물이므로 아직 연결되지 않았다.

## 다음 단계 영향

- Stage 2는 `ThemePreference`, `readThemePreference`, `writeThemePreference`,
  `applyThemePreference`를 그대로 사용해 radio-menu 상태와 DOM을 동기화한다.
- `system` 선택일 때만 `matchMedia("(prefers-color-scheme: dark)")` change listener를
  등록하고 선택 변경·unmount 시 해제해야 한다.
- 선택 UI는 `data-theme-preference`를 현재 상태의 진실 원천으로 읽을 수 있다.

## 승인 요청

- Stage 1 산출물과 검증 결과를 승인하면 Stage 2 전역 테마 선택 UI 구현으로 진행한다.
