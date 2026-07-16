# Task #33 최종 결과보고서 — 폰트 파일을 Next.js 권장 위치와 로딩 방식으로 정리

GitHub Issue: [#33](https://github.com/kdm1jkm/ttscore/issues/33)

## 작업 요약

- 대상 이슈: #33
- 단계 수: 3
- 작업 목적: 활성 Pretendard 변수 폰트를 Next.js App Router의 `next/font/local`에 맞는 앱 소스 위치로 이전하고, 중복된 공개 폰트 자산과 선언을 제거한다.

## 변경 파일 목록과 영향 범위

| 경로 | 변경 요약 | 영향 범위 |
|---|---|---|
| `src/app/fonts/PretendardVariable.woff2` | 기존 활성 변수 폰트를 바이트 변경 없이 앱 소스로 이전했다. | Next.js 폰트 번들 입력 |
| `src/app/layout.tsx` | `localFont` 경로를 `./fonts/PretendardVariable.woff2`로 갱신했다. | 모든 App Router 경로의 Root Layout |
| `public/web/` | 미사용 Pretendard CSS·WOFF·WOFF2 자산을 제거했다. | 배포 정적 자산 크기·유지보수 범위 |
| `biome.json` | 제거된 CSS 전용 제외 규칙을 삭제하고 형식을 정리했다. | 정적 검사 설정 |
| `mydocs/plans/`, `mydocs/working/`, `mydocs/report/`, `mydocs/orders/` | 계획, 단계 검증, 최종 결과와 완료 상태를 기록했다. | 내부 작업 추적 |

## 문서 위치 검증

제품·사용자·기여자·외부 통합·API·아키텍처·로드맵 문서는 생성하거나 변경하지 않았다. 수행계획서의 문서 위치 판단대로 이슈별 작업 산출물만 `mydocs/` 표준 폴더에 기록했다.

| 파일 | 계획된 위치 | 실제 위치 | 결과 | 근거 |
|---|---|---|---|---|
| 수행·구현계획서 | `mydocs/plans/` | `mydocs/plans/task_33.md`, `mydocs/plans/task_33_impl.md` | OK | 수행계획서의 문서 위치 판단과 일치 |
| 단계 보고서 | `mydocs/working/` | `mydocs/working/task_33_stage1.md` ~ `task_33_stage3.md` | OK | 각 Stage 커밋에 함께 기록 |
| 최종 보고서 | `mydocs/report/` | `mydocs/report/task_33_report.md` | OK | 중앙 최종 보고서 템플릿 준수 |
| 제품 공식 문서 | 해당 없음 | 해당 없음 | OK | 공개 문서화 범위가 아님 |

## 변경 전·후 정량 비교

| 지표 | 변경 전 | 변경 후 |
|---|---|---|
| `public/web/` Pretendard 자산 | 40개, 24,576,911바이트 | 0개, 0바이트 |
| 활성 변수 폰트 위치 | `public/web/variable/woff2/` | `src/app/fonts/` |
| 활성 변수 폰트 SHA-256 | `9599F12FD42FC0BCE1CD50B47A0C022E108D7AA64DD0D1BB0ED44F3282D900B4` | 동일 |
| Biome의 `public/web` CSS 제외 규칙 | 1개 | 0개 |
| 직접 접근·새로고침 폰트 확인 | 미검증 | 개발·프로덕션 각각 2회, 총 4회 OK |

## 검증 결과

| 수용 기준 | 결과 |
|---|---|
| 활성 폰트 파일이 근거 있는 위치에 존재 | OK — Next.js 16.2.10 설치 문서가 `app` 내부 폰트와 호출 파일 기준 상대 경로를 지원하며, `src/app/fonts/PretendardVariable.woff2`를 `layout.tsx`에서 참조한다. |
| 직접 접근과 새로고침에서도 폰트가 정상 로드 | OK — 개발·프로덕션 서버에서 홈 화면 직접 접근과 새로고침 후 계산된 글꼴, 번들 폰트 요청, 콘솔 오류 없음을 확인했다. |
| 깨진 참조·중복 선언이 남지 않음 | OK — `src`, `public`, `biome.json` 대상 검색이 `NO_LIVE_OLD_PATH_REFERENCES`를 반환했고 `public/web/`과 전용 제외 규칙을 제거했다. |
| 개발·프로덕션 빌드에서 동일하게 동작 | OK — `pnpm lint`와 `pnpm build`가 통과했으며 개발·프로덕션 모두 같은 Pretendard 번들 경로를 요청했다. |
| 공백·작업 트리 정합성 | OK — 최종 산출물 작성 전 `git diff --check`를 통과했고, 커밋 후 작업 트리 청결을 확인한다. |

### 단계별 검증 결과

- Stage 1: [공식 방식과 정리 대상 확정](../working/task_33_stage1.md) — 설치된 Next.js 로컬 폰트 문서, 활성 참조, 40개 공개 자산과 Biome 설정을 확인했다.
- Stage 2: [활성 변수 폰트 이전과 참조 갱신](../working/task_33_stage2.md) — SHA-256 동일성을 확인하고 앱 소스 기준 상대 경로로 갱신했으며 린트를 통과했다.
- Stage 3: [미사용 자산 제거와 통합 검증](../working/task_33_stage3.md) — 미사용 자산 39개와 제외 규칙을 제거하고 lint·build·개발·프로덕션 브라우저 검증을 통과했다.

## 잔여 위험과 후속 작업

### 잔여 위험

- 저장소 밖에서 삭제된 `/web/` 정적 URL을 직접 사용했다면 해당 요청은 더 이상 제공되지 않는다. 저장소 안의 코드·문서·설정에서는 그런 계약 근거를 찾지 못했다.
- 수동 브라우저 검증은 홈 화면을 대상으로 했다. 모든 경기방 경로는 같은 Root Layout을 공유하지만, 실제 방 데이터를 요구하는 상호작용은 이번 폰트 작업 범위에 포함하지 않았다.

### 후속 작업 후보

- 없음

## 작업지시자 승인 요청

- 작업지시자가 Stage 3 승인으로 최종 결과보고서와 PR 게시 절차를 승인했다. Open PR 생성 후에는 PR 리뷰와 merge 승인을 요청한다.
