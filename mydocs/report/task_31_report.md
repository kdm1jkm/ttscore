# 최종 결과보고서 — Task #31 UI 폰트 일관성 보정

GitHub Issue: [#31](https://github.com/kdm1jkm/ttscore/issues/31)

## 작업 요약

- 대상 이슈: #31
- 단계 수: 3
- 작업 목적: 기기별 시스템 모노스페이스 글꼴에 의존하던 UI를 프로젝트 기본 Pretendard로 통일한다.

## 변경 파일 목록과 영향 범위

| 경로 | 변경 요약 | 영향 범위 |
|---|---|---|
| `src/app/globals.css` | 시스템 모노스페이스 변수 `--font-geist-mono`를 제거하고 `--font-mono`를 `--font-sans-body` Pretendard 묶음에 매핑했다. | Hero·공통 메타·선택 설명·공유·점수·번호를 포함한 기존 `font-mono` 사용처 전체 |
| `mydocs/plans/task_31.md` | 조사 결과와 전체 Pretendard 적용 범위를 수행계획서에 보정했다. | 내부 작업 계획 |
| `mydocs/plans/task_31_impl.md` | 전역 토큰 한 곳만 수정하는 구현 단계와 검증 기준을 확정했다. | 내부 작업 계획 |
| `mydocs/working/task_31_stage1.md` | Next.js 로컬 폰트 구성과 42개 `font-mono` 인스턴스의 단일 토큰 연결을 기록했다. | Stage 1 근거 |
| `mydocs/working/task_31_stage2.md` | 전역 Pretendard 매핑과 정적 검증 결과를 기록했다. | Stage 2 근거 |
| `mydocs/working/task_31_stage3.md` | 자동·홈 수동 검증과 승인된 룸·경기 수동 검증 한계를 기록했다. | Stage 3 근거 |
| `mydocs/orders/20260716.md`, `mydocs/orders/20260717.md` | task 시작·완료 상태를 기록했다. | 당일 작업 현황 |

## 문서 위치 검증

제품·사용자·기여자·외부 통합·API·아키텍처·로드맵 문서는 변경하지 않았다. 이슈별 계획·단계 보고·최종 보고와 오늘할일은 수행계획서에서 선택한 내부 산출물 표준 위치에 있다.

| 파일 | 계획된 위치 | 실제 위치 | 결과 | 근거 |
|---|---|---|---|---|
| 해당 없음 | 해당 없음 | 해당 없음 | OK | 공식 제품 문서 변경이 없다. |
| 수행·구현계획서 | `mydocs/plans/` | `mydocs/plans/task_31.md`, `mydocs/plans/task_31_impl.md` | OK | 이슈 기반 파일명 규칙 준수 |
| 단계 보고서 | `mydocs/working/` | `mydocs/working/task_31_stage{1,2,3}.md` | OK | Stage별 결과 기록 |
| 최종 보고서 | `mydocs/report/` | `mydocs/report/task_31_report.md` | OK | 최종 결과 보관 규칙 준수 |
| 오늘할일 | `mydocs/orders/` | `mydocs/orders/20260716.md`, `mydocs/orders/20260717.md` | OK | 날짜 기반 작업 보드 규칙 준수 |

## 변경 전·후 정량 비교

| 지표 | 변경 전 | 변경 후 |
|---|---|---|
| 별도 시스템 모노스페이스 글꼴 토큰 | `--font-geist-mono` 1개 | 0개 |
| `font-mono`의 글꼴 묶음 | SFMono/Consolas/Liberation Mono/일반 monospace | Pretendard/Arial/Helvetica/sans-serif |
| 영향받는 `font-mono` 인스턴스 | 19개 컴포넌트, 42개 | 동일한 42개 인스턴스가 Pretendard 묶음을 상속 |
| 제품 소스 수정 파일 | 해당 없음 | `src/app/globals.css` 1개 |

## 검증 결과

| 수용 기준 | 결과 |
|---|---|
| Hero에서 확인된 기기별 글꼴 이상이 제거된다. | OK — 데스크톱 1440×900·모바일 390×844에서 Hero의 계산된 `font-family`가 Pretendard 기반 묶음임을 확인했다. |
| 기존 자체 글꼴 계열 UI가 프로젝트 지정 글꼴을 일관되게 사용한다. | OK — 42개 `font-mono` 인스턴스가 단일 `--font-mono: var(--font-sans-body)` 토큰을 상속한다. |
| 새로고침·직접 접근에서도 로컬 폰트가 요청·적용된다. | OK — 홈 화면 새로고침 후 Next.js가 제공한 Pretendard WOFF2 자산 요청을 확인했다. |
| 폰트 변경으로 레이아웃이 깨지지 않는다. | OK — 홈 Hero에서 두 화면 폭 모두 제목의 `scrollWidth`와 `clientWidth`가 같아 가로 오버플로가 없었다. |
| 린트·테스트·빌드가 통과한다. | OK — lint, 160개 테스트, Next.js 운영 빌드를 통과했다. |
| 룸·경기 화면의 수동 확인 | LIMIT — 로컬 Supabase 환경 문제로 실행하지 못했으며, 작업지시자가 이 한계를 기록한 상태의 완료를 승인했다. |

### 단계별 검증 결과

- Stage 1: [원인 확인 보고서](../working/task_31_stage1.md) — Next.js 16.2.10의 `next/font/local` 방식과 단일 전역 토큰 연결을 확인했다.
- Stage 2: [전역 매핑 보고서](../working/task_31_stage2.md) — `pnpm lint`와 `git diff --check`를 통과했다.
- Stage 3: [회귀 검증 보고서](../working/task_31_stage3.md) — 홈 수동 검증, 160개 테스트, 운영 빌드를 통과했고 수동 검증 한계를 기록했다.

## 잔여 위험과 후속 작업

### 잔여 위험

- 룸 설정·현황·경기 입력·읽기 전용 화면의 실제 숫자 폭과 계산된 글꼴은 정상 로컬 Supabase 환경에서 별도 수동 확인이 필요하다.
- `font-mono` 클래스명은 데이터·식별자 유틸리티 이름으로 남아 있으나, 별도 모노스페이스 글꼴을 요청하지 않는다.

### 후속 작업 후보

- 로컬 Supabase 검증 환경의 DB 포트 충돌과 서비스 역할 초기화 불안정을 별도 task로 조사·재발 방지한다.

## 작업지시자 승인 요청

- 최종 보고서와 수용 기준 검증 결과를 바탕으로 게시된 PR의 리뷰·merge 승인을 요청한다.
