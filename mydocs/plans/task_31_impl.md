# Task #31 구현계획서 — Hero 시스템 모노스페이스 강제 제거

수행계획서: [task_31.md](task_31.md)
GitHub Issue: [#31](https://github.com/kdm1jkm/ttscore/issues/31)

## 단계 개요

| Stage | 제목 | 주요 산출 | 검증 |
|---|---|---|---|
| 1 | Next.js 폰트 구성과 Hero 원인 확인 | Stage 1 보고서 | 로컬 가이드·`font-mono` 원인 확인 |
| 2 | Hero 기본 글꼴 적용 | `src/app/page.tsx`, Stage 2 보고서 | `font-sans` 적용·lint |
| 3 | Hero 화면 회귀 검증 | Stage 3 보고서 | 데스크톱·모바일 확인, test·build |

## 문서 위치 확인

공식 제품 문서는 변경하지 않는다. 홈 Hero 소스와 이슈별 계획·보고 산출물만 수정한다.

| 파일 | 수행계획서상 선택 위치 | Stage 산출물 경로 | 일치 여부 | 비고 |
|---|---|---|---|---|
| 홈 Hero 소스 | `src/app/page.tsx` | `src/app/page.tsx` | OK | 글꼴 유틸리티만 보정 |
| 수행·구현계획서 | `mydocs/plans/` | `mydocs/plans/task_31.md`, `mydocs/plans/task_31_impl.md` | OK | 이슈 기반 산출물 |
| 단계 보고서 | `mydocs/working/` | `mydocs/working/task_31_stage{N}.md` | OK | Stage별 결과와 승인 근거 |
| 최종 보고서 | `mydocs/report/` | `mydocs/report/task_31_report.md` | OK | 최종 결과 보관 |

## Stage 1 — Next.js 폰트 구성과 Hero 원인 확인

### 산출물

신규:

- `mydocs/working/task_31_stage1.md`

수정:

- 없음

### 변경 내용

- 의존성을 복원하고 설치된 Next.js 16.2.10의 `node_modules/next/dist/docs/`에서 로컬 폰트 가이드를 읽는다.
- `layout.tsx`의 Pretendard 변수, `globals.css`의 `font-sans`·`font-mono` 토큰, `page.tsx` Hero의 `font-mono`를 연결해 확인한다.
- Hero의 시스템 모노스페이스 강제가 기기별 차이의 직접 원인임을 단계 보고서에 기록한다.

### 검증

```powershell
pnpm install --frozen-lockfile
rg -n -- 'next/font/local|font-sans|font-mono|Pretendard' src/app/layout.tsx src/app/globals.css src/app/page.tsx
git diff --check
```

### 커밋

```text
Task #31 Stage 1: Hero 폰트 적용 원인 확인
```

## Stage 2 — Hero 기본 글꼴 적용

### 산출물

신규:

- `mydocs/working/task_31_stage2.md`

수정:

- `src/app/page.tsx`

### 변경 내용

- Hero 제목의 `font-mono`만 `font-sans`로 교체해 기존 Pretendard 토큰을 사용한다.
- 제목의 크기·두께·행간·반응형 클래스와 Hero 외 `font-mono` 사용처는 변경하지 않는다.

### 검증

```powershell
rg -n -- 'font-mono|font-sans' src/app/page.tsx src/app/globals.css
pnpm lint
git diff --check
```

### 커밋

```text
Task #31 Stage 2: Hero에 Pretendard 적용
```

## Stage 3 — Hero 화면 회귀 검증

### 산출물

신규:

- `mydocs/working/task_31_stage3.md`

수정:

- 없음

### 변경 내용

- 로컬 개발 서버에서 `/`를 데스크톱·모바일 폭으로 새로고침·직접 접근해 Hero 제목의 계산된 `font-family`와 Pretendard WOFF2 요청을 확인한다.
- Hero 제목의 글자 폭·줄바꿈, 홈 Hero와 방 생성 폼 레이아웃을 확인하고 서버를 종료한다.
- 전체 자동 검증 결과를 Stage 3 보고서에 기록한다.

### 검증

```powershell
pnpm test
pnpm build
git diff --check
git status --short
```

### 커밋

```text
Task #31 Stage 3: Hero 폰트 회귀 검증
```

## 검증

- 실패한 검증은 Stage 완료로 처리하지 않는다.
- Stage 2 변경은 `src/app/page.tsx`의 Hero 글꼴 유틸리티로 한정한다.
- Stage 보고서는 해당 Stage 산출물과 같은 커밋에 포함한다.

## 단계 의존성

- Stage 2는 Stage 1의 설치된 Next.js 가이드 확인과 승인 뒤 진행한다.
- Stage 3은 Stage 2의 변경·검증과 승인 뒤 진행한다.
- 최종 보고·PR 게시 단계는 Stage 3 보고서 승인 뒤 별도로 진행한다.

## 위험과 대응

- **의도된 모노스페이스 표현 훼손**: `src/app/page.tsx`의 Hero 한 곳만 바꾸고 다른 사용처는 수정하지 않는다.
- **제목 레이아웃 변화**: Pretendard 메트릭으로 폭·줄바꿈이 달라질 수 있으므로 두 화면 폭에서 확인한다.
- **의존성 부재**: 현재 `node_modules`가 없으므로 Stage 1에서 lockfile 고정 설치와 로컬 가이드 확인이 끝날 때까지 소스를 수정하지 않는다.

## 승인 요청 사항

- Stage 1의 의존성 복원과 설치된 Next.js 로컬 가이드 확인
- Stage 2에서 Hero 제목의 `font-mono`만 `font-sans`로 교체하는 최소 변경
- Stage 3의 데스크톱·모바일 계산 글꼴·WOFF2 요청 확인 및 lint·test·build 검증
- Stage별 보고서와 검증 결과를 같은 Stage 커밋에 묶고 매 Stage 종료 후 승인을 받는 절차
