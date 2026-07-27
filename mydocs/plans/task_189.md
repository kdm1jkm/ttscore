# Task #189 수행계획서 — 테마 선택 기능 추가

GitHub Issue: [#189](https://github.com/kdm1jkm/ttscore/issues/189)

## 목적

사용자가 앱의 색상 테마를 선택하고 변경할 수 있게 한다. 선택된 테마는 전체 화면의
디자인 토큰에 일관되게 반영되고, 이후 방문에도 사용자의 선택을 유지해야 한다.

## 배경

현재 `src/app/globals.css`에는 기본·blue·mono 색상 변형과 `.dark` 토큰이 정의되어
있지만, 이를 선택·저장·초기 적용하는 사용자 기능은 없다. 따라서 기존 CSS 변수와
Tailwind/shadcn 의미 토큰 구조를 유지하면서 클라이언트 측 테마 상태와 접근 가능한
선택 UI를 연결한다.

## 범위

### 포함

- 지원 테마(시스템, 라이트, 다크, blue, mono)의 상태 모델과 적용 유틸리티를 추가한다.
- 전역 레이아웃에서 초기 테마를 적용하고, 주요 화면에서 접근 가능한 테마 선택 UI를 제공한다.
- 명시 선택값을 브라우저 `localStorage`에 저장하고, `system` 선택 시 `prefers-color-scheme` 변화를 반영한다.
- 테마별 색상 토큰, 선택값 지속, 키보드 조작·색 대비를 자동 및 수동으로 확인한다.

### 제외

- 경기 데이터, 권한 체계, 서버 저장소 또는 Supabase 스키마 변경
- 테마와 무관한 대규모 화면 재설계
- 사용자 계정 기반의 기기 간 테마 동기화

## 설계 방향

- 기존 `data-theme="blue"`·`data-theme="mono"`와 `.dark` CSS 계약을 확장해, `html` 요소에
  테마 식별자와 dark class를 함께 적용한다. 기존 의미 토큰이 모든 주요 화면으로 전파되므로
  컴포넌트별 색상 재작업을 최소화한다.
- 선택지는 `system`, `light`, `dark`, `blue`, `mono`로 고정한다. `system`은 저장 가능한
  기본값이며 `matchMedia("(prefers-color-scheme: dark)")`로 라이트/다크를 결정하고 OS 설정
  변경도 반영한다. 나머지 선택지는 명시 선택으로 OS 설정보다 우선한다.
- 선택값은 버전이 있는 전용 `localStorage` 키에 저장한다. SSR 시에는 안전한 기본 토큰으로
  렌더링하고, hydration 뒤에 선택값을 적용한다. 초기 색상 전환을 줄일 수 있는 작은 인라인
  초기화 방식은 Next.js 16 가이드와 CSP 계약을 확인한 후 채택 여부를 결정한다.
- 선택 UI는 전역 페이지에서 도달 가능한 위치에 두고, 라디오 그룹 또는 동등한 단일 선택
  컨트롤로 구현한다. 현재 선택 상태의 텍스트·시각 표시, 키보드 탐색, 포커스 링, 충분한
  대비를 제공한다.

## 문서 위치 판단

이번 변경은 구현과 작업 추적 산출물만 포함한다. 사용자용 테마 사용법을 별도 제품 문서로
공식화할 필요가 없으므로 `docs/` 변경은 하지 않고, 계획·구현계획·단계 보고·최종 보고를
`mydocs/`의 작업 산출물 위치에 둔다.

| 파일 | 분류 | 대상 독자 | 선택 위치 | 대안 위치 | 선택 이유 |
|---|---|---|---|---|---|
| `task_189*.md` | 작업 산출물 | 내부 작업자 | `mydocs/plans/`, `mydocs/working/`, `mydocs/report/` | `docs/` | Issue별 승인·검증 기록이며 사용자 공개 제품 문서가 아니다. |
| 해당 없음 | 공식 문서 | 사용자·기여자 | 해당 없음 | `docs/` | 구현만으로 기능을 이해·사용할 수 있고 별도 공식 계약을 만들지 않는다. |

## 예상 변경 파일

신규:

- `src/lib/theme-preferences.ts`
- `src/components/ttscore/theme-selector.tsx`
- `tests/ui/theme-preferences.test.ts`
- `tests/ui/theme-selector.test.ts`

수정:

- `src/app/layout.tsx`
- `src/app/globals.css`
- 주요 전역 진입 화면 또는 공통 헤더 컴포넌트
- `tests/ui/color-tokens.test.ts`

이번 task 산출물:

- `mydocs/plans/task_189.md`
- `mydocs/plans/task_189_impl.md`
- `mydocs/working/task_189_stage{N}.md`
- `mydocs/report/task_189_report.md`

## 잠정 단계

- **Stage 1 — 테마 상태·토큰 기반 정비**
  - 테마 식별자, 저장·복원, 시스템 설정 감지와 CSS 적용 계약을 구현한다.
  - 단위 테스트와 기존 색상 토큰 계약을 검증한다.
- **Stage 2 — 선택 UI와 전역 연결**
  - 전역에서 접근 가능한 테마 선택 컨트롤을 연결하고 키보드·포커스·선택 상태를 구현한다.
  - UI 계약 테스트와 주요 경로의 수동 확인을 수행한다.
- **Stage 3 — 통합 접근성·지속성 검증**
  - 모든 지원 테마의 주요 화면, 새로고침 후 지속, 시스템 설정 변화, 대비를 검증한다.
  - lint·관련 자동 테스트·build·`git diff --check`를 실행하고 결과를 단계 보고서에 남긴다.

## 검증 계획

### 단계별 검증

- Stage 1
  - `pnpm test -- tests/ui/theme-preferences.test.ts tests/ui/color-tokens.test.ts`
- Stage 2
  - `pnpm test -- tests/ui/theme-selector.test.ts`
  - Issue #189의 전용 개발 서버 포트 `10189`에서 키보드 선택과 적용 상태를 확인한다.
- Stage 3
  - `pnpm lint`
  - 관련 UI 테스트와 `pnpm build`
  - `pnpm local:final -- 189`으로 운영 서버 포트 `10189`에서 주요 화면·새로고침·테마별 대비를 확인하고 서버·Compose 정리 결과를 기록한다.

### 통합 검증

- 사용자가 지원 테마를 선택할 수 있고, 선택 결과가 주요 화면의 의미 색상 토큰에 일관되게 적용된다.
- 명시 선택값은 새로고침 후에도 유지되며, `system` 선택은 시스템 색상 설정을 따른다.
- 키보드 조작, 포커스 표시, 기본 색 대비를 확인한다.
- `git status --short`가 PR 준비 전 빈 출력이다.
- `git diff --check`가 경고 없이 통과한다.

## 리스크

- **초기 렌더링 색상 전환**: SSR과 브라우저 저장값의 차이로 첫 화면 색이 바뀔 수 있다. Next.js 16 문서와 CSP를 확인해 안전한 초기 적용 방식을 선택하고, 수동 검증에 포함한다.
- **기존 테마 계약 회귀**: blue·mono·dark의 선언 방식이 이미 테스트 계약이다. 기존 계약을 보존하고 확장 테스트로 방어한다.
- **명암 대비 저하**: 토큰 조합에 따라 텍스트·경계 대비가 낮아질 수 있다. 지원 테마별 주요 화면과 포커스 링을 점검한다.

## 승인 요청 사항

- `system`을 기본값으로 하고, 명시 선택은 브라우저 `localStorage`에 지속하는 정책을 승인해 주십시오.
- 지원 범위를 `system`, `light`, `dark`, `blue`, `mono` 5개 테마로 고정하는 방향을 승인해 주십시오.
- 위 3단계 구현 순서와 사용자용 별도 공식 문서를 만들지 않는 판단을 승인해 주십시오.

승인되면 `task_189_impl.md`에서 단계별 산출물, 검증 명령, 커밋 메시지를 구체화한다.
