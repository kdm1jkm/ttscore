# 수행계획서 — Task #33

GitHub Issue: [#33](https://github.com/kdm1jkm/ttscore/issues/33)

## 목적

TTScore가 사용하는 Pretendard 폰트 자산을 Next.js App Router의 `next/font/local` 사용 방식에 맞춰 애플리케이션 소스 가까이에 배치하고, 폰트 로딩 경로를 일관되게 정리한다. 실제로 사용되지 않는 이전 공개 폰트 묶음은 제거해 배포 산출물과 유지보수 범위를 줄인다.

완료 후에는 직접 접근과 새로고침을 포함한 개발·프로덕션 환경에서 동일한 로컬 폰트가 로드되고, 이전 경로나 중복 선언이 남지 않아야 한다.

## 배경

현재 `src/app/layout.tsx`는 `next/font/local`로 `public/web/variable/woff2/PretendardVariable.woff2`를 직접 참조한다. 반면 `public/web/`에는 이 변수 폰트 외에도 CSS 선언, 개별 굵기의 WOFF·WOFF2 파일, 서브셋 파일이 함께 존재하지만 애플리케이션 소스의 참조 검색에서 사용 지점이 확인되지 않았다.

이슈 #33의 수용 기준에 따라 구현 전 해당 Next.js 버전의 설치된 공식 폰트 가이드를 다시 확인한다. 현재 작업 트리에는 `node_modules/`가 없으므로, 구현 단계에서 의존성 준비 후 `node_modules/next/dist/docs/`의 관련 안내와 경고를 확인하고 최종 경로·옵션을 확정한다.

## 범위

### 포함

- 현재 Pretendard 폰트 파일, CSS 선언, 애플리케이션 참조 지점의 재확인
- 설치된 Next.js 16.2.10의 공식 로컬 폰트 가이드 확인
- 활성 변수 폰트를 `src/app/fonts/`로 이동하고 `next/font/local`의 상대 경로 갱신
- 사용하지 않는 `public/web/`의 폰트 파일과 CSS 선언 제거
- 이전 경로·중복 선언 잔존 여부, 개발 및 프로덕션 로딩 검증

### 제외

- 새 글꼴 도입, 라이선스 구매, 글꼴 패밀리나 타이포그래피 체계 변경
- 폰트와 무관한 정적 자산 구조 변경
- 사용자용 또는 기여자용 제품 문서 작성

## 설계 방향

- `next/font/local`로 번들되는 활성 변수 폰트 파일은 `src/app/fonts/PretendardVariable.woff2`에 둔다. `src/app/layout.tsx`에서 `./fonts/PretendardVariable.woff2`를 참조해 폰트 정의와 자산의 결합도를 명확히 한다.
- `weight: "45 920"`, `display: "swap"`, CSS 변수 `--font-pretendard` 등 현재 UI 동작을 결정하는 옵션은 유지한다. 가이드 검토에서 호환성·권장 사항이 달라진 경우에만 최소 범위로 조정한다.
- `public/web/`의 CSS 및 개별·서브셋 폰트는 애플리케이션과 정적 참조가 없음을 재확인한 뒤 함께 제거한다. 공개 URL을 외부 계약으로 유지하지 않는다.
- 구현 단계에서 확정할 변경만 다루며, 산출물 외 제품 문서는 만들지 않는다.

## 문서 위치 판단

이번 task는 제품·사용자·기여자·외부 통합·API·아키텍처·로드맵 문서를 생성하거나 변경하지 않는다. 아래 문서는 이슈별 작업 기억 산출물이므로 `mydocs/`에 둔다.

| 파일 | 분류 | 대상 독자 | 선택 위치 | 대안 위치 | 선택 이유 |
|---|---|---|---|---|---|
| `mydocs/plans/task_33.md` 등 | 작업 산출물 | 내부 작업자·에이전트 | `mydocs/` | 공식 문서 루트 | 이슈의 승인·진행·검증 근거를 보존하는 내부 타스크 문서다. |
| 해당 없음 | 공식 제품 문서 | 해당 없음 | 해당 없음 | `docs/` 등 | 공개 문서화 범위가 아니다. |

## 예상 변경 파일

신규:

- `src/app/fonts/PretendardVariable.woff2`

수정:

- `src/app/layout.tsx`
- `mydocs/orders/20260716.md`
- `mydocs/plans/task_33.md`
- `mydocs/plans/task_33_impl.md`
- `mydocs/working/task_33_stage{N}.md`
- `mydocs/report/task_33_report.md`

삭제 후보:

- `public/web/` 아래의 미사용 Pretendard CSS·WOFF·WOFF2 자산

이번 task 산출물:

- `mydocs/orders/20260716.md`
- `mydocs/plans/task_33.md`
- `mydocs/plans/task_33_impl.md`
- `mydocs/working/task_33_stage{N}.md`
- `mydocs/report/task_33_report.md`

## 잠정 단계

- **Stage 1 — 공식 방식과 정리 대상 확정**
  - 설치된 Next.js 로컬 폰트 가이드, 현재 참조 및 자산 목록을 확인하고 구현계획서에 확정 경로·삭제 대상을 기록한다.
  - 이전 공개 경로를 외부에서 사용한다는 근거가 없는지 재확인한다.
- **Stage 2 — 활성 폰트 이전과 참조 정리**
  - 활성 변수 폰트를 `src/app/fonts/`로 이전하고 `next/font/local` 참조를 갱신한다.
  - 미사용 `public/web/` 폰트 묶음과 CSS 선언을 제거한다.
- **Stage 3 — 빌드와 브라우저 로딩 검증**
  - 이전 경로·중복 선언 검색, 정적 검사와 프로덕션 빌드를 실행한다.
  - 개발 및 프로덕션에서 직접 접근·새로고침 시 폰트가 적용되는지 확인한다.

## 검증 계획

### 단계별 검증

- Stage 1
  - `node_modules/next/dist/docs/`의 로컬 폰트 관련 안내와 경고를 확인한다.
  - `rg -n "next/font|Pretendard|public/web|\.woff2?|\.ttf|\.otf" src public`로 참조와 정리 대상을 재검증한다.
- Stage 2
  - `rg -n "public/web|pretendardvariable\.css|pretendard-subset\.css" src public` 결과에 이전 참조가 없는지 확인한다.
  - `git diff --check`가 경고 없이 통과한다.
- Stage 3
  - `pnpm lint`와 `pnpm build`를 실행한다.
  - 개발 서버와 프로덕션 서버에서 페이지 직접 접근·새로고침 후 네트워크 요청과 계산된 글꼴을 확인한다.

### 통합 검증

- 활성 폰트 파일이 선정 근거가 명확한 `src/app/fonts/`에 존재한다.
- 이전 경로나 사용하지 않는 폰트 선언이 남지 않는다.
- 개발과 프로덕션 빌드에서 동일하게 폰트가 적용된다.
- `git status --short`가 PR 준비 전 빈 출력이다.
- `git diff --check`가 경고 없이 통과한다.

## 리스크

- **공개 URL 호환성**: 외부에서 `/web/...` 경로를 직접 사용했을 가능성은 저장소 내 검색만으로 확정할 수 없다. 기존 공개 계약 여부를 확인한 뒤 제거하며, 근거가 있으면 호환 경로 보존 여부를 작업지시자에게 다시 확인한다.
- **로컬 가이드 부재**: 현재 `node_modules/`가 없어 코드 변경 전 확인해야 하는 Next.js 설치 문서가 없다. 구현 Stage 1에서 잠금 파일 기준으로 의존성을 준비하고, 실제 설치본의 안내를 확인한 후에만 경로·옵션을 확정한다.
- **글꼴 렌더링 회귀**: 파일 형식이나 상대 경로가 바뀌면 빌드 성공만으로는 폰트 적용을 보장할 수 없다. 개발·프로덕션 브라우저 검증을 별도 Stage로 둔다.

## 승인 요청 사항

- 활성 변수 폰트를 `src/app/fonts/`로 이전하고, 사용되지 않는 `public/web/` 폰트·CSS 묶음을 제거하는 범위를 승인해 주십시오.
- 구현 전에 현재 설치본의 Next.js 로컬 폰트 가이드를 확인하고, 그 결과에 따라 필요한 최소 옵션 조정을 허용해 주십시오.
- 승인되면 `task_33_impl.md`에서 단계별 산출물, 검증 명령, 커밋 메시지를 구체화하겠습니다.
