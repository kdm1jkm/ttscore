# Task #50 최종 보고서 — 핵심 화면의 단순하고 일관된 UI 개선

GitHub Issue: [#50](https://github.com/kdm1jkm/ttscore/issues/50)

## 작업 요약

- 대상 이슈: #50
- 단계 수: 3
- 작업 목적: 홈 생성, 경기방 운영, 점수 입력의 핵심 흐름을 장식보다 정보 위계와 배치 중심으로 단순하고 일관되게 정돈한다.

## 변경 파일 목록과 영향 범위

| 경로 | 변경 요약 | 영향 범위 |
|---|---|---|
| `src/app/page.tsx`, `src/app/new-room-form.tsx` | 홈을 최대 720px 단일 열의 제목·설명·생성 순서로 정돈하고 폼 상태 표현을 일관되게 했다. | 홈과 경기방 생성 흐름 |
| `src/components/ui/button.tsx`, `src/components/ui/input.tsx`, `src/components/ui/choice-group.tsx` | 그림자와 눌림 이동을 줄이고 테두리·색·포커스 중심의 평면 상태 표현을 적용했다. | 공통 버튼·입력·선택 UI |
| `src/app/r/[roomCode]/room-controls.tsx`, `room-participants-control.tsx`, `room-schedule-picker.tsx` | 준비 화면을 데스크톱 `경기 설정 | 참가자 관리` 2영역과 모바일 순서형 단일 열로 재배치했다. | 경기 전 설정·참가자·대진·시작 흐름 |
| `src/app/r/[roomCode]/room-page-header.tsx`, `room-status-view.tsx`, `room-share.tsx` | 방 정보·운영과 보기·정렬·공유·전체화면을 두 줄의 반응형 제어 묶음으로 분리했다. | 진행·읽기 전용 경기방 헤더 |
| `src/app/r/[roomCode]/room-match-table.tsx`, `room-matrix.tsx`, `room-matrix-summary.tsx`, `room-view-sections.tsx` | 경기표 폭을 넓히고 모바일의 넓은 표가 페이지가 아닌 표 내부에서만 스크롤하도록 경계를 고정했다. | 현황표·집계표·경기표 반응형 배치 |
| `src/app/r/[roomCode]/m/[matchIndex]/match-input-client.tsx`, `match-input-layout.tsx`, `match-score-controls.tsx` | 각 선수의 이름·점수·증감 버튼을 하나의 세로 묶음으로 배치하고 세트·보조 도구를 상단에 정돈했다. | 점수 입력과 세트 선택 |
| `src/app/r/[roomCode]/m/[matchIndex]/match-read-only-screen.tsx` | 바깥 카드와 음영을 제거하고 좌우 결과 패널만 남겼다. | 읽기 전용 경기 결과 |
| `mydocs/plans/task_50.md`, `mydocs/plans/task_50_impl.md`, `mydocs/working/task_50_stage{1,2,3}.md`, `mydocs/report/task_50_report.md` | 승인 범위, 단계별 구현·검증, 최종 결과를 기록했다. | 내부 하이퍼-워터폴 작업 기록 |

## 문서 위치 검증

제품·사용자·기여자·외부 통합·API·아키텍처·로드맵 문서는 생성하거나 수정하지 않았다. 내부 작업 산출물만 수행계획서에서 승인된 위치에 기록했다.

| 파일 | 계획된 위치 | 실제 위치 | 결과 | 근거 |
|---|---|---|---|---|
| 수행·구현계획서 | `mydocs/plans/` | `mydocs/plans/task_50.md`, `mydocs/plans/task_50_impl.md` | OK | 승인 범위와 3개 Stage를 내부 계획 문서로 보관했다. |
| 단계 보고서 | `mydocs/working/` | `mydocs/working/task_50_stage1.md`~`task_50_stage3.md` | OK | 각 Stage의 변경·검증·잔여 위험을 단계별로 기록했다. |
| 최종 보고서 | `mydocs/report/` | `mydocs/report/task_50_report.md` | OK | 전체 수용 기준과 후속 작업을 장기 보관용 보고서로 통합했다. |
| 제품 공식 문서 | 해당 없음 | 해당 없음 | OK | 기능·API·운영 방식이 아닌 UI 배치 변경이므로 공개 문서를 변경하지 않았다. |

## 변경 전·후 정량 비교

| 지표 | 변경 전 | 변경 후 |
|---|---|---|
| 홈 콘텐츠 배치 | 태블릿 이상에서 넓게 분리된 흐름 | 최대 720px 단일 열의 제목 → 설명 → 생성 흐름 |
| 데스크톱 경기표 최대 폭 | 768px | 1024px |
| 320px 현황 화면 문서 폭 | 표 최소 폭의 영향으로 viewport를 넘길 수 있음 | 문서 320px 유지, 332px·380px 표 콘텐츠만 내부 스크롤 |
| 320×800 점수와 증감 버튼 간격 | 화면 하단 분리로 약 250px 공백 | 점수 바로 아래 8px 간격, 48px 증감 버튼 유지 |
| 320px 세트 선택 배치 | 세 번째 세트가 둘째 줄로 줄바꿈 | 세 세트가 상단 보조 도구와 한 줄 유지 |
| 자동 회귀 검증 | Stage별 부분 검증 | 전체 181개 테스트와 대상 26개 테스트 통과 |
| 변경 범위 | 해당 없음 | 최종 보고서를 포함한 26개 파일(소스·계획·단계 보고서·오늘할일) |

## 검증 결과

| 수용 기준 | 결과 |
|---|---|
| 홈에서 경기방 생성 흐름의 정보 위계와 기존 제출 계약을 유지한다. | OK — 홈을 320×800, 768×900, 1280×900에서 확인했고 `room-form`·클라이언트 경계 테스트가 통과했다. |
| 준비 화면의 설정·참가자·대진·시작 순서가 모바일과 데스크톱에서 명확하다. | OK — 데스크톱 2영역과 모바일 단일 열의 시각·DOM 순서를 실제 4명 경기방에서 확인했다. |
| 진행·읽기 전용 화면의 헤더와 권한별 동작이 혼동되지 않는다. | OK — 편집·읽기 전용 링크에서 운영·공유·입력 노출 차이와 두 줄 제어 배치를 확인했고 권한 UI 테스트가 통과했다. |
| 현황표·집계표·경기표가 작은 화면에서 페이지 전체 가로 넘침을 만들지 않는다. | OK — 320px 문서 폭을 유지하면서 넓은 표만 내부 스크롤했고 1280px 현황표·경기표 폭도 확인했다. |
| 점수 입력에서 선수명·점수·세트·증감 동작이 겹치지 않고 우선순위가 명확하다. | OK — 320×800, 740×420, 1280×720에서 좌우 대응·overflow·48px 증감 버튼을 확인하고 실제 득점 저장과 키패드 열기·취소를 검증했다. |
| 장식 효과를 줄여도 포커스·선택·오류·disabled 상태를 식별할 수 있다. | OK — 그림자를 제거하고 테두리·텍스트·얇은 코트 그린 기준선·포커스 링으로 상태를 유지했다. |
| 기존 기능·데이터·권한 구조에 회귀가 없다. | OK — 전체 181개 테스트가 실패·skip 없이 통과했고 도메인·서버·실시간 모듈은 변경하지 않았다. |
| 프로덕션 빌드와 변경 무결성이 통과한다. | OK — Next.js 16.2.10 컴파일, TypeScript, 페이지 데이터 수집·정적 생성을 통과했고 `git diff --check`가 경고 없이 완료됐다. |

### 단계별 검증 결과

- Stage 1: [`task_50_stage1.md`](../working/task_50_stage1.md) — 공통 버튼·입력과 홈을 정돈하고 관련 테스트 5개, lint, 3개 viewport 수동 검증을 통과했다.
- Stage 2: [`task_50_stage2.md`](../working/task_50_stage2.md) — 경기방 준비·진행·읽기 전용 화면을 재배치하고 관련 테스트 10개, lint, 표 overflow 수동 검증을 통과했다.
- Stage 3: [`task_50_stage3.md`](../working/task_50_stage3.md) — 점수 입력·읽기 전용 경기 화면을 정돈하고 대상 테스트 26개, 전체 테스트 181개, lint, 프로덕션 빌드와 3개 viewport 수동 검증을 통과했다.

## 잔여 위험과 후속 작업

### 잔여 위험

- 검증 브라우저의 Fullscreen API 지원 상태가 viewport마다 달라 실제 전체화면 전환을 모든 화면 크기에서 반복하지 못했다. 기존 전체화면 훅과 버튼 경계는 유지했다.
- 4명 경기방을 중심으로 수동 검증했으므로 더 많은 참가자와 FT3·FT4 세트 수에서 스크롤 거리와 32px 상단 보조 도구의 터치 편의는 추가 관찰이 필요하다.
- 수동 검증 스크린샷은 비교 근거로 사용했지만 저장소 산출물로 커밋하지 않았다.

### 후속 작업 후보

- [Issue #58](https://github.com/kdm1jkm/ttscore/issues/58) — Windows 예약 포트와 기존 볼륨 자격 증명 충돌을 피하도록 로컬 Supabase 포트 자동 선택 및 초기화를 안정화한다.

## 작업지시자 승인 요청

- Stage 1~3과 최종 검증 결과를 승인받았으며, 본 최종 보고서를 포함해 `publish/task50` 브랜치와 `main` 대상 PR을 게시한다.
