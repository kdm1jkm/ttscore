# Task #33 구현계획서 — 폰트 파일을 Next.js 권장 위치와 로딩 방식으로 정리

수행계획서: [`task_33.md`](task_33.md)
GitHub Issue: [#33](https://github.com/kdm1jkm/ttscore/issues/33)

## 단계 개요

| Stage | 제목 | 주요 산출 | 검증 |
|---|---|---|---|
| 1 | 공식 방식과 정리 대상 확정 | Stage 1 보고서 | Next.js 설치 문서·자산·참조 재확인 |
| 2 | 활성 변수 폰트 이전과 참조 갱신 | `src/app/fonts/PretendardVariable.woff2`, `src/app/layout.tsx`, Stage 2 보고서 | 이전·새 경로, `next/font/local` 옵션, 정적 검사 |
| 3 | 미사용 자산 제거와 통합 검증 | `public/web/`·`biome.json` 정리, Stage 3 보고서 | 잔존 참조 검색, lint·production build·브라우저 로딩 |

## 문서 위치 확인

수행계획서의 "문서 위치 판단"을 그대로 따른다. 제품 공식 문서는 만들거나 변경하지 않으며, 이슈별 계획·보고 산출물은 표준 `mydocs/` 폴더에 둔다.

| 파일 | 수행계획서상 선택 위치 | Stage 산출물 경로 | 일치 여부 | 비고 |
|---|---|---|---|---|
| 수행·구현계획서 | `mydocs/plans/` | `mydocs/plans/task_33.md`, `mydocs/plans/task_33_impl.md` | OK | 이슈 기반 작업 산출물 |
| 단계 보고서 | `mydocs/working/` | `mydocs/working/task_33_stage{N}.md` | OK | Stage별 결과와 승인 근거 |
| 최종 보고서 | `mydocs/report/` | `mydocs/report/task_33_report.md` | OK | 모든 Stage 승인 뒤 최종 결과 보관 |
| 제품 공식 문서 | 해당 없음 | 해당 없음 | OK | 공개 문서화 범위가 아님 |

## Stage 1 — 공식 방식과 정리 대상 확정

### 산출물

신규:

- `mydocs/working/task_33_stage1.md`

수정:

- 없음

### 변경 내용

- 잠금 파일 기준으로 의존성을 준비해 `node_modules/next/dist/docs/`에 포함된 Next.js 16.2.10의 로컬 폰트 가이드와 경고를 읽는다.
- 현재 `next/font/local` 선언, CSS 변수 소비 지점, `public/web/`의 CSS·WOFF·WOFF2 자산을 다시 검색한다.
- 가이드가 수행계획서의 `src/app/fonts/PretendardVariable.woff2` 배치·상대 경로·현재 옵션 유지와 충돌하는지 판정한다. 충돌하거나 공개 URL 사용 근거가 발견되면 다음 Stage 전에 수행계획서 보정과 작업지시자 승인을 요청한다.
- 조사 결과와 Stage 2의 확정 변경 범위를 Stage 1 보고서에 기록한다.

### 검증

```powershell
pnpm install --frozen-lockfile
Get-ChildItem node_modules/next/dist/docs -Recurse -File | Where-Object { $_.FullName -match 'font' }
rg -n "next/font/local|--font-pretendard|Pretendard|public/web|\.woff2?|\.ttf|\.otf" src public
git diff --check
```

실제 설치본의 로컬 폰트 안내를 읽고, 활성 변수 폰트의 단일 참조가 `src/app/layout.tsx`에만 있음을 확인해야 한다.

### 커밋

```text
Task #33 Stage 1: 로컬 폰트 방식과 정리 대상 확정
```

## Stage 2 — 활성 변수 폰트 이전과 참조 갱신

### 산출물

신규:

- `src/app/fonts/PretendardVariable.woff2`
- `mydocs/working/task_33_stage2.md`

수정:

- `src/app/layout.tsx`

이동:

- `public/web/variable/woff2/PretendardVariable.woff2` → `src/app/fonts/PretendardVariable.woff2`

### 변경 내용

- Stage 1의 공식 가이드 확인 결과가 수행계획서와 일치할 때만 활성 변수 폰트를 `src/app/fonts/`로 이동한다.
- `src/app/layout.tsx`의 `localFont` `src`를 `./fonts/PretendardVariable.woff2`로 갱신한다.
- `weight: "45 920"`, `display: "swap"`, `--font-pretendard`를 유지해 `globals.css`와 Tailwind의 글꼴 연결을 바꾸지 않는다.
- 파일 해시 또는 Git 이동 상태를 확인해 활성 폰트의 바이트가 바뀌지 않았음을 기록한다.

### 검증

```powershell
rg -n "next/font/local|PretendardVariable|--font-pretendard|public/web/variable" src public
pnpm lint
git diff --check
```

`src/app/layout.tsx`는 새 상대 경로만 참조해야 하며, `globals.css`의 `--font-pretendard` 소비 구조는 바뀌지 않아야 한다.

### 커밋

```text
Task #33 Stage 2: 활성 폰트 경로를 앱 소스로 이전
```

## Stage 3 — 미사용 자산 제거와 통합 검증

### 산출물

신규:

- `mydocs/working/task_33_stage3.md`

수정:

- `biome.json`

삭제:

- `public/web/` 아래의 미사용 Pretendard CSS·WOFF·WOFF2 자산

### 변경 내용

- Stage 2의 새 경로 외에 `public/web/`의 CSS, 변수 폰트 경로, 정적·서브셋 WOFF·WOFF2 자산을 참조하는 코드·문서·설정이 없는지 다시 확인한다.
- 외부 공개 URL을 보존해야 할 근거가 없을 때만 `public/web/` 전체를 제거한다.
- 삭제된 CSS 경로만을 위해 존재하는 `biome.json`의 `!public/web/**/*.css` 제외 규칙을 함께 제거한다.
- 린트와 production build를 통과시키고, 개발·프로덕션 서버에서 직접 접근·새로고침 후 Pretendard가 적용되는지 확인한다.
- 결과와 미실행 검증의 사유를 Stage 3 보고서에 기록한다.

### 검증

```powershell
rg -n "public/web|pretendardvariable\.css|pretendard-subset\.css|PretendardVariable\.woff2" . --glob '!node_modules' --glob '!\.next'
pnpm lint
pnpm build
git diff --check
```

개발·프로덕션 브라우저에서 `/`와 경기방 URL을 직접 열고 새로고침한다. 두 환경에서 네트워크 오류 없이 로컬 Pretendard가 적용되는지 확인하고, 검증 뒤 시작한 서버는 종료한다.

### 커밋

```text
Task #33 Stage 3: 미사용 폰트 자산 정리와 통합 검증
```

## 검증

- 각 Stage 검증 명령은 단계 보고서 작성 전에 실행한다.
- 실패한 검증은 단계 완료로 처리하지 않는다.
- Stage 1에서 계획과 다른 공식 가이드·공개 URL 의존성이 확인되면 구현계획서를 갱신하고 작업지시자 승인을 다시 받는다.
- Stage 1~3 보고서는 각각 해당 Stage의 소스 변경과 같은 커밋에 포함한다.
- Stage 3 승인 후에만 `task-final-report` 절차로 최종 보고서, 오늘할일 완료 처리, PR 게시를 진행한다.

## 커밋

- Stage 1: 공식 방식 조사 결과와 `task_33_stage1.md`
- Stage 2: 활성 폰트 이전·참조 갱신과 `task_33_stage2.md`
- Stage 3: 미사용 자산 제거·통합 검증과 `task_33_stage3.md`
- 모든 커밋은 `Task #33 Stage {N}: ...` 형식을 사용한다.

## 단계 의존성

- Stage 2는 Stage 1의 Next.js 공식 방식·자산 정리 범위가 확정되고 승인된 뒤 진행한다.
- Stage 3은 Stage 2의 새 폰트 참조가 정적 검사를 통과하고 승인된 뒤 진행한다.
- 최종 보고서와 PR 게시는 Stage 3 검증·보고 승인 뒤에만 진행한다.

## 위험과 대응

- **로컬 가이드와 계획의 차이**: 실제 설치본의 가이드가 현재 경로·옵션과 다르면 억지로 계획을 따르지 않는다. 차이와 대안을 보고하고 승인 후 구현계획서를 보정한다.
- **공개 URL 호환성**: 저장소 밖에서 `/web/` URL을 직접 쓰는 사실이 확인되면 자산을 삭제하지 않고 호환 정책을 다시 승인받는다.
- **글꼴 적용 회귀**: 빌드 성공만으로 실제 렌더링을 보장할 수 없으므로 직접 접근·새로고침을 개발·프로덕션 서버 모두에서 검증한다.
- **서버 잔류**: 브라우저 검증에 사용한 개발·프로덕션 서버는 확인 후 종료하고 실행 상태로 남기지 않는다.

## 승인 요청 사항

- Stage 1에서 설치본의 Next.js 가이드와 현재 자산·참조를 확인한 뒤 Stage 보고서만 커밋하는 범위
- Stage 2에서 활성 변수 폰트를 `src/app/fonts/`로 이동하고 `layout.tsx`의 상대 경로만 갱신하는 범위
- Stage 3에서 내부 참조가 없는 `public/web/` 폰트·CSS 묶음을 제거하고, lint·build·브라우저 로딩을 검증하는 범위
- 각 Stage의 보고서와 변경을 같은 Stage 커밋으로 묶고, 다음 Stage마다 별도 승인을 받는 절차
