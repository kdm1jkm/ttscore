# Task #196 Stage 6 완료보고서

GitHub Issue: [#196](https://github.com/kdm1jkm/ttscore/issues/196)
구현계획서: [`task_196_impl.md`](../plans/task_196_impl.md)
Stage: 6

## 단계 목적

제품 UI를 사람이 파일 경로와 JSX 의미 구조만으로 따라갈 수 있게 재배치하고, Tailwind CSS를 직접 다루는 표현 계층과 그 계층만 사용해 실제 화면을 조합하는 제품 UI 계층을 분리한다. 기존 시각 결과와 사용자 동작은 유지한다.

## 산출물

| 경로 | 변경 요약 |
|---|---|
| `src/app/_home/**`, `src/app/_resources/**`, `src/app/_client/**` | app 루트의 평면 파일을 홈, 공유 리소스, 브라우저 client 책임으로 모았다. |
| `src/app/e/[eventCode]/event-console.tsx`, `src/app/c/[competitionCode]/competition-console.tsx` | route 전용 console을 소유 route 옆으로 옮겼다. |
| `src/components/ttscore/**` | 실제 제품 UI가 의미·기능·상태를 표현하되 Tailwind class와 inline style을 직접 지정하지 않게 전환했다. |
| `src/components/ui/app/**` | `src/app/**`와 같은 상대 경로로 제품 화면의 정적 표현을 소유한다. 실제 UI 파일에서 같은 경로를 따라가면 디자인 정의를 찾을 수 있다. |
| `src/components/ui/appearance/ttscore/**` | `src/components/ttscore/**`와 같은 상대 경로로 제품 component의 정적 표현을 소유한다. |
| `src/components/ui/appearance/create-appearance.tsx` | `as`와 typed `part`만 노출하고 class 조합을 표현 계층 안에 가두는 최소 polymorphic factory다. |
| `src/components/ui/{root-html,theme-swatch,segmented-control,indexed-member-label,competition-tree-node,room-matrix}.tsx` | 런타임 상태에 따른 class 선택도 실제 UI 밖의 typed 표현 component로 옮겼다. |
| `tests/architecture/architecture-boundaries.test.ts` | 제품 UI의 JSX `className`·`style`, CSS import, Tailwind/CVA/class utility 직접 의존을 AST로 금지한다. |
| `tests/support/ui-contract-source.ts` | 사용자 의미를 검사하는 기존 source 계약이 실제 UI와 대응 appearance 파일을 함께 읽게 한다. |
| `docs/architecture.md`, `docs/testing.md` | UI 경계, 파일 탐색 규칙과 현재 504개 테스트 기준을 문서화했다. |

## 분리 원칙

- 실제 UI는 route, 상태, form, 의미론적 HTML과 접근성 속성을 소유한다.
- 표현 UI는 Tailwind class, 시각 variant와 layout primitive를 소유하고 제품 상태나 서버 기능을 import하지 않는다.
- 정적 표현은 실제 파일과 동일한 상대 경로에 둬 검색이나 barrel 없이 양방향 탐색할 수 있게 했다.
- 동적 표현은 문자열 class를 제품 UI에 새지 않도록 의미가 있는 typed component로 제한했다.
- 기존 JSX가 충분히 읽히는 곳에는 별도 wrapper·registry·schema를 추가하지 않았다. 새 dependency도 없다.

## 정량 확인

- `src/app/**`와 `src/components/ttscore/**`의 JSX `className`·`style`: 0건
- 테스트 파일: 104개, 루트 평면 테스트: 0개
- 테스트: 504개, suite: 84개, 실패: 0개
- Biome 검사 파일: 369개

## 브라우저 회귀 확인

실행 조건:

- Next.js 16.2.10 개발 서버: `pnpm dev -p 10196`
- desktop viewport: 1440 × 900
- mobile viewport: 390 × 844
- route: `/`, `/create`
- theme: dark, 명시적 light

확인 결과:

- 홈 화면의 H1, 설명, 만들기 동작과 행사·대회 disclosure 순서가 Stage 5 기준과 같았다.
- 만들기 화면의 H1과 경기 준비·설정·참가자 관리·대진 설정 구조, desktop 2열과 mobile 1열 배치가 유지됐다.
- mobile dark/light 모두 document 가로 넘침이 없었고 theme 전환 시 `html.dark`가 올바르게 반영됐다.
- heading, `main`, `section`, `form`, `fieldset` 의미 구조와 전역 테마 버튼 접근 이름이 유지됐다.
- Supabase fixture가 없는 환경이어서 Event·Competition·Room 데이터 화면은 기존 UI 계약 테스트로 검증했다.
- screenshot은 임시 비교에만 사용했고 저장소에 넣지 않았다. browser tab, viewport override, 개발 서버, 로그와 포트 10196을 정리했다.

## 검증 결과

실행 명령:

```powershell
pnpm exec tsc --noEmit
pnpm lint
pnpm test
pnpm build
pnpm verify
git diff --check
```

결과:

- OK — TypeScript, Biome와 production build가 통과했다.
- OK — 504개 테스트·84개 suite가 모두 통과했다.
- OK — 전체 coverage Line 91.25%, Branch 84.37%, Functions 90.93%로 gate를 통과했다.
- OK — 핵심 coverage Line 94.67%, Branch 87.44%, Functions 95.63%로 gate를 통과했다.
- OK — UI 의존 방향과 스타일 소유권을 포함한 architecture 경계 6개가 통과했다.
- OK — `pnpm verify`와 `git diff --check`가 통과했다.

## 잔여 위험

- appearance의 정적 part 이름은 변경 비용을 줄이기 위해 화면 내부 순서를 반영하는 최소 이름을 일부 유지한다. 제품 의미는 실제 UI JSX와 component 이름에서 읽고, 시각 조정 때만 대응 appearance 파일을 본다.
- Supabase-backed 데이터 화면은 fixture 없이 브라우저 회귀를 만들지 못했다. 관련 source·접근성 계약과 전체 build는 통과했다.

## 다음 단계 영향

- 향후 제품 UI에 Tailwind class나 inline style을 직접 추가하면 architecture test가 실패한다.
- UI 기능 변경은 `src/app/**` 또는 `src/components/ttscore/**`, 디자인 변경은 같은 상대 경로의 `src/components/ui/app/**` 또는 `src/components/ui/appearance/ttscore/**`에서 시작한다.
- Stage 1~6 통합 결과를 최종보고서에 정리한다.

## 승인 상태

- 작업지시자가 최종보고서까지 승인했으므로 Stage 6 커밋 후 최종 통합 검증과 결과보고서 작성으로 진행한다.
