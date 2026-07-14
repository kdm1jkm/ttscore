# 검증된 아키텍처 패턴을 Next.js 구조에 도입 구현계획서

수행계획서: [`task_32.md`](task_32.md)
GitHub Issue: [#32](https://github.com/kdm1jkm/ttscore/issues/32)

## 단계 개요

| Stage | 제목 | 주요 산출 | 검증 |
|---|---|---|---|
| 1 | 현행 구조 분석과 패턴 선정 | `mydocs/tech/task_32_architecture.md` | Next.js 로컬 가이드, 참고 저장소, 실제 import 관계 대조 |
| 2 | 구조 경계 적용 | Stage 1에서 확정한 `src/**`, `tests/architecture-boundaries.test.ts` | 경계 테스트, 관련 테스트, lint |
| 3 | 공식 문서와 통합 회귀 검증 | `docs/architecture.md` | `pnpm verify`, 주요 사용자 흐름 수동 회귀 |

## 문서 위치 확인

수행계획서에서 승인된 공식 문서와 내부 조사 기록의 경계를 그대로 따른다.

| 파일 | 수행계획서상 선택 위치 | Stage 산출물 경로 | 일치 여부 | 비고 |
|---|---|---|---|---|
| 공식 아키텍처 기준 | `docs/architecture.md` | `docs/architecture.md` | OK | 기여자와 유지보수자가 따르는 공식 배치 규칙 |
| 아키텍처 조사 근거 | `mydocs/tech/task_32_architecture.md` | `mydocs/tech/task_32_architecture.md` | OK | 대안 비교와 일회성 분석을 공식 문서에서 분리 |
| 단계 완료 보고 | `mydocs/working/` | `mydocs/working/task_32_stage{N}.md` | OK | 각 Stage 산출물과 같은 커밋에 포함 |

## Stage 1 — 현행 구조 분석과 패턴 선정

### 산출물

신규:

- `mydocs/tech/task_32_architecture.md`
- `mydocs/working/task_32_stage1.md`

수정:

- 없음

### 변경 내용

- `pnpm install --frozen-lockfile`로 lockfile을 바꾸지 않고 현재 의존성을 복원한다.
- `node_modules/next/dist/docs/`에서 프로젝트 구조, 파일 배치, 서버·클라이언트 컴포넌트와 서버 전용 코드 경계에 해당하는 현재 버전 가이드를 확인한다.
- 이슈에 연결된 참고 저장소의 원문과 예제를 확인하되 TTScore에 없는 요구를 가져오지 않는다.
- `src/app`, `src/server`, `src/lib`, `src/components`와 테스트의 정적 import를 추적해 현재 책임, 의존 방향과 순환 가능성을 기록한다.
- 기존 구조 유지, 계층형 구조 보정, 기능 단위 구조 등 후보를 비교하고 가장 적은 이동으로 이슈 수용 기준을 만족하는 패턴을 선정한다.
- Stage 2에서 변경할 정확한 파일 목록, 이동 전후 경로, 허용·금지 import 방향과 관련 테스트 목록을 조사 문서에 고정한다.
- 승인된 수행계획과 다른 공식 문서 위치, 새 패키지 또는 대규모 구조 변경이 필요하면 Stage 1을 완료하지 않고 계획 변경 승인을 요청한다.

### 검증

```powershell
Test-Path node_modules\next\dist\docs
rg --files node_modules/next/dist/docs
rg -n "^(import|export).*from ['\"](@/|\./|\.\./)" src tests
git diff --check
```

- `Test-Path`는 `True`여야 한다.
- Next.js 문서, 참고 저장소, 현재 코드 분석과 후보 비교 근거가 기술 조사 문서에 모두 있어야 한다.
- Stage 2 변경 목록의 각 항목은 실제 경계 위반 또는 경계 검증에 직접 연결되어야 한다.

### 커밋

```text
Task #32 Stage 1: 현행 구조 분석과 아키텍처 패턴 선정
```

## Stage 2 — 구조 경계 적용

### 산출물

신규:

- `tests/architecture-boundaries.test.ts`
- `mydocs/working/task_32_stage2.md`

이동 또는 수정:

- `mydocs/tech/task_32_architecture.md`의 승인된 Stage 2 변경 목록에 적힌 `src/**`
- 이동 대상 모듈을 직접 import하는 테스트 파일

### 변경 내용

- Stage 1에서 확정한 책임 경계를 위반하는 모듈만 이동하고 import 경로를 정리한다.
- Next.js 라우트 예약 파일과 서버·클라이언트 컴포넌트 경계는 `src/app`에 유지한다.
- 도메인 규칙이 화면, 라우트 또는 Supabase 구현을 역참조하지 않도록 의존 방향을 정리한다.
- 기존 Node.js 테스트 방식과 표준 라이브러리를 사용해 금지 import와 로컬 모듈 순환을 확인하는 단일 테스트를 추가한다.
- 기능 동작, 공개 함수 계약과 Supabase 스키마는 바꾸지 않는다.
- Stage 1 목록에 없는 제품 파일 변경이 필요하면 구현을 멈추고 구현계획서 변경 승인을 요청한다.

### 검증

```powershell
node --env-file-if-exists=.env --test tests/architecture-boundaries.test.ts
pnpm lint
pnpm test
git diff --check
```

- 경계 테스트는 금지 import와 정적 로컬 import 순환을 각각 검증한다.
- Stage 1에서 지정한 관련 테스트를 별도로 먼저 실행한 뒤 전체 테스트를 실행한다.
- 파일 이동 전후의 공개 export와 주요 호출 경로가 유지되어야 한다.

### 커밋

```text
Task #32 Stage 2: 구조 경계 적용과 자동 검증 추가
```

## Stage 3 — 공식 문서와 통합 회귀 검증

### 산출물

신규:

- `docs/architecture.md`
- `mydocs/working/task_32_stage3.md`

수정:

- 없음

### 변경 내용

- 선정한 패턴과 선택 이유, 계층 또는 모듈별 책임, 허용 의존 방향을 문서화한다.
- 새 파일을 배치하는 판단 순서와 현재 코드의 실제 경로를 이용한 예시를 제공한다.
- App Router 예약 파일, 서버·클라이언트 컴포넌트와 서버 전용 코드의 배치 규칙을 현재 Next.js 로컬 가이드에 맞게 명시한다.
- 구조 변경 체크리스트와 경계 테스트 실행 방법을 기록한다.
- 전체 자동 검증 후 방 생성, 참가자 편집, 경기 시작, 점수 입력, 경기 종료와 새로고침 흐름을 수동 회귀 확인한다.
- 수동 검증에 필요한 로컬 환경값이 없으면 임의의 비밀값을 만들거나 복사하지 않고 검증 한계로 기록한다.
- 로컬 개발 서버를 실행했다면 검증 직후 종료한다.

### 검증

```powershell
pnpm verify
git diff --check
git status --short
```

- `pnpm verify`의 lint, 전체 테스트와 Next.js 빌드가 모두 통과해야 한다.
- 가능한 로컬 환경에서 주요 사용자 흐름의 기존 동작을 확인하고 결과를 단계 보고서에 기록한다.
- `git status --short`에는 해당 Stage의 의도한 산출물만 있어야 한다.

### 커밋

```text
Task #32 Stage 3: 공식 아키텍처 문서와 통합 검증 완료
```

## 검증

- 각 Stage 검증 명령은 단계 보고서 작성 전에 실행한다.
- 실패한 검증은 단계 완료로 처리하지 않는다.
- Stage 1 조사 결과가 수행계획의 범위를 벗어나면 구조 변경을 시작하지 않고 계획을 갱신해 승인받는다.
- 문서 위치가 수행계획서 판단과 달라지면 구현 전에 계획 변경 승인을 받는다.
- 단계 보고서는 해당 Stage 산출물과 같은 커밋에 포함한다.

## 커밋

- Stage 1: 기술 조사와 `task_32_stage1.md`
- Stage 2: 승인된 구조 변경, 경계 테스트와 `task_32_stage2.md`
- Stage 3: 공식 아키텍처 문서와 `task_32_stage3.md`
- 커밋 메시지는 `Task #32 Stage {N}: {핵심 내용}` 형식을 따른다.

## 단계 의존성

- Stage 2는 Stage 1 조사 결과와 단계 보고서 승인 후 진행한다.
- Stage 2 제품 변경 파일은 승인된 Stage 1 조사 문서의 정확한 목록으로 제한한다.
- Stage 3은 Stage 2 검증과 단계 보고서 승인 후 진행한다.
- 최종 보고서는 Stage 3 승인 후 작성한다.

## 위험과 대응

- **Stage 2 범위 불확실성**: 조사 전 파일 이동을 고정하면 잘못된 구조를 강제할 수 있다. Stage 1 보고서에서 정확한 파일 목록을 승인받아 Stage 2 입력으로 사용한다.
- **Next.js 규칙 충돌**: 일반 아키텍처 패턴보다 설치된 Next.js 버전의 로컬 가이드를 우선한다.
- **경계 테스트 오탐**: 저장소에서 실제 사용하는 정적 import 형태만 대상으로 시작하고 새로운 파서는 추가하지 않는다.
- **수동 검증 환경 부재**: 유효한 Supabase 환경이 없으면 자동 검증 결과와 수동 검증 한계를 분리해 보고한다.
- **범위 확장**: Stage 1 목록 밖 리팩터링, 새 패키지와 기능 변경은 수행하지 않는다.

## 승인 요청 사항

- Stage 1 조사에서 Stage 2의 정확한 제품 변경 목록을 확정하고 별도 단계 승인을 받는 방식
- Stage 2에서 기존 테스트 방식과 표준 라이브러리만 사용하는 단일 경계 테스트 추가
- Stage 3에서 `docs/architecture.md` 작성과 `pnpm verify` 및 가능한 수동 회귀를 함께 수행하는 범위
- 각 Stage 산출물과 단계 보고서를 지정된 커밋 메시지로 함께 커밋하는 방식
