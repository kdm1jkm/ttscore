# Task #189 Stage 2 완료 보고서 — 전역 테마 선택 UI

GitHub Issue: [#189](https://github.com/kdm1jkm/ttscore/issues/189)
구현계획서: [`task_189_impl.md`](../plans/task_189_impl.md)
Stage: 2

## 단계 목적

Stage 1에서 확정한 테마 상태·저장·DOM 계약을 사용자가 조작할 수 있는 전역 UI에
연결한다. Radix radio menu의 단일 선택 의미와 키보드 탐색을 유지하면서 desktop·mobile
화면에서 주요 조작부를 방해하지 않는 위치를 검증한다.

## 산출물

| 파일 | 변경 요약 |
|---|---|
| `src/components/ttscore/theme-selector.tsx` | 174줄 신규. 5개 테마 radio menu, 즉시 적용·저장, 시스템 설정 listener, safe-area 고정 trigger 구현 |
| `src/components/ui/dropdown-menu.tsx` | Radix `RadioGroup`·`RadioItem`과 선택 표시 래퍼 추가 |
| `src/app/layout.tsx` | Root Layout에 전역 `ThemeSelector` 1개 배치 |
| `tests/ui/theme-selector.test.ts` | 50줄 신규. 전역 배치, 5개 선택지, radio 의미, 저장·listener, safe-area 계약 검증 |
| `mydocs/plans/task_189_impl.md` | 경기 입력·점수판 경로에서는 선택기만 숨기고 적용된 테마는 유지하는 겹침 방지 판단 반영 |

## 본문 변경 정도 / 본문 무손실 여부

코드 작업이므로 문서 본문 무손실 여부는 해당 없다. 기존 Button·DropdownMenu API와
색상 토큰을 보존하고 radio primitive export만 추가했다. 홈·경기방·행사·대회 레이아웃은
수정하지 않았으며, Root Layout에서 선택기를 한 번 합성했다.

`frontend-design` 지침은 빨강/검정 라켓 양면을 닮은 분할 원형을 유일한 시각 서명으로
제한하는 데 사용했다. `ui-styling` 지침은 Radix radio 의미, 포커스·키보드 탐색,
44px trigger, safe-area와 의미 색상 토큰 사용에 반영했다.

## 검증 결과

실행 명령:

```bash
pnpm test -- tests/ui/theme-selector.test.ts tests/ui/theme-preferences.test.ts tests/ui/color-tokens.test.ts
pnpm lint
git diff --check
```

보조 검증:

```bash
pnpm exec tsc --noEmit
pnpm dev -p 10189
```

결과:

- OK — 저장소 전체 526개 테스트가 통과했다.
- OK — Biome lint가 314개 파일을 오류 없이 검사했다.
- OK — TypeScript `--noEmit` 검사와 `git diff --check`가 통과했다.
- OK — desktop 브라우저에서 radio menu가 5개 선택지를 노출하고 시스템 설정을 checked로
  표시했다. ArrowDown·Enter로 밝은 테마를 선택하고 새로고침 뒤 checked 상태가 유지됐다.
- OK — blue 선택 시 `data-theme="blue"`, `data-theme-preference="blue"`,
  `--ui-accent: #2563eb` 적용을 확인했다.
- OK — 390×844 mobile viewport에서 trigger·menu가 safe-area 안에 표시되고 홈의 만들기
  버튼과 고급 메뉴를 가리지 않았다. 기본 viewport도 동일하게 확인했다.
- OK — 최초 진입·선택·새로고침 과정의 browser warning/error가 0건으로, Stage 1의 nonce
  hydration 경고가 재발하지 않았다.
- OK — 검증 후 Next child process를 작업 경로와 port로 확인해 종료하고 port 10189 해제를
  확인했다.
- 사용자 피드백 보정 — dark의 초록 포인트를 블루 계열로 교체하고, trigger·menu의 모든
  표시 문구와 설명을 제거했다. 선택 UI는 왼쪽 표면색·오른쪽 포인트색의 반분 원 5개로
  단순화하며 Radix radio와 `aria-label`은 유지한다.
- OK — 보정 후 desktop·390×844 mobile에서 menu에 반분 원만 보이는지 확인했다. dark의
  `--ui-accent: #60a5fa`, `--ui-accent-strong: #93c5fd` 적용과 browser warning/error 0건을
  확인하고 port 10189 개발 서버를 종료했다.
- 사용자 피드백 보정 — system(auto) 항목은 색상 원 조합 대신 단순 모니터 아이콘으로
  교체하고, 명시 테마 4개에만 반분 원을 사용한다.
- OK — desktop dark 화면에서 첫 항목이 모니터 아이콘으로 표시되고 나머지 네 항목만
  반분 원으로 남은 것을 확인했다. browser warning/error는 0건이며 port 10189를 종료했다.

## 잔여 위험

- 운영 CSP·build 환경의 초기 script 실행과 모든 테마의 주요 화면 대비는 Stage 3에서
  검증해야 한다.
- 경기 입력·점수판은 전체 화면 조작부 겹침을 막기 위해 선택기를 숨긴다. 선택된 테마는
  계속 적용되며 사용자는 홈·경기방 등 주변 화면에서 변경할 수 있다.

## 다음 단계 영향

- Stage 3은 light·dark·blue·mono·system 각각에서 주요 화면 토큰과 새로고침 지속을
  확인하고 필요한 토큰만 보정한다.
- 운영 검증은 `pnpm local:final -- 189`로 port 10189를 사용하고 CSP console과 종료·Compose
  정리를 함께 기록한다.

## 승인 요청

- Stage 2 산출물과 검증 결과를 승인하면 Stage 3 통합 접근성·지속성 검증으로 진행한다.
