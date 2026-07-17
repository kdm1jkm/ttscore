# Task #34 최종 보고서 — 점수 입력기의 빈 값을 기본값처럼 표시하는 문제 수정

GitHub Issue: [#34](https://github.com/kdm1jkm/ttscore/issues/34)

## 작업 요약

- 대상 이슈: #34
- 단계 수: 4
- 작업 목적: 상세 점수의 미입력과 실제 `0`을 구분하고, 값 삭제·실시간 동기화·재접속에서도 같은 빈 상태를 유지한다.

## 변경 파일 목록과 영향 범위

| 경로 | 변경 요약 | 영향 범위 |
|---|---|---|
| `src/domain/room-scoring.ts` 및 드래프트 문서·스냅샷·저장 결정 모듈 | 진행 중 드래프트에 선택적 점수 타입을 도입하고, 명시적 삭제와 전체 빈 드래프트 `clear` 결정을 구현했다. | 상세 점수 저장, 실시간 이벤트, 재접속 상태 |
| `src/app/actions/room-match-input.ts`, `src/server/room-application-service.ts` | 숫자 변경과 `null` 삭제를 구분하며 기존 입력 검증·변경 빈도 제한을 유지했다. | 서버 액션, 드래프트 저장 |
| `src/components/ui/number-keypad.tsx`, `src/components/ui/number-keypad-dialog.tsx` | 상태 없는 숫자 키패드 Core와 범용 다이얼로그 Variation을 추가했다. | 공통 UI, 접근성 레이블 |
| `src/app/r/[roomCode]/number-keypad-field.tsx` | 참가자 수준·설정 숫자 입력을 공통 다이얼로그로 전환하고 기존 범위·교체 정책을 유지했다. | 참가자·방 설정 입력 |
| `src/app/r/[roomCode]/m/[matchIndex]/*` | 상세 점수 화면이 선택적 점수를 직접 표시하고 빈 적용을 명시적 삭제로 변환하도록 정리했다. | 상세 점수 입력, 세트 카드, 읽기 전용 결과 |
| `src/app/r/[roomCode]/room-match-set-editor.tsx` | 세트 수정 모달의 키패드를 공통 Core로 전환하고 확정 점수의 필수 숫자 정책을 유지했다. | 경기 결과 수정 |
| `src/app/r/[roomCode]/score-keypad-grid.tsx` | 모든 사용처 전환 후 라우트 전용 중복 격자 구현을 제거했다. | 중복 UI 제거 |
| `tests/*.test.ts` 관련 10개 파일 | 빈 값·`0`·부분 입력·전체 삭제·드래프트 호환·키패드 Variation·통합 회귀를 고정했다. | 자동 회귀 방지 |
| `mydocs/plans/task_34*.md`, `mydocs/working/task_34_stage*.md`, `mydocs/report/task_34_report.md` | 승인된 계획, 4개 Stage 결과와 최종 검증을 기록했다. | 내부 작업 이력 |

## 문서 위치 검증

공식 제품·사용자·기여자·외부 통합·API·아키텍처·로드맵 문서는 변경하지 않았다. 작업 산출물만 수행계획서의 내부 문서 위치에 기록했다.

| 파일 | 계획된 위치 | 실제 위치 | 결과 | 근거 |
|---|---|---|---|---|
| 수행·구현 계획서 | `mydocs/plans/` | `mydocs/plans/task_34.md`, `task_34_impl.md` | OK | 수행계획서의 문서 위치 판단 |
| Stage 보고서 | `mydocs/working/` | `mydocs/working/task_34_stage1.md` ~ `stage4.md` | OK | 구현계획서의 Stage 산출물 |
| 최종 보고서 | `mydocs/report/` | `mydocs/report/task_34_report.md` | OK | 구현계획서의 최종 산출물 |
| 공식 문서 | 해당 없음 | 해당 없음 | OK | 공개 계약·사용 흐름을 변경하지 않음 |

## 변경 전·후 정량 비교

| 지표 | 변경 전 | 변경 후 |
|---|---|---|
| 상세 점수의 미입력 표시 | 호환 변환으로 `0` 표시 | 빈 상태 유지, 실제 입력 `0`만 숫자로 표시 |
| 라우트 전용 숫자 격자 | `score-keypad-grid.tsx` 1개 | 0개 — 공통 Core로 전환 |
| 공통 키패드 구성 요소 | 0개 | Core 1개, 다이얼로그 Variation 1개 |
| 최종 자동 테스트 | 해당 없음 | 전체 169건 통과 |

## 검증 결과

| 수용 기준 | 결과 |
|---|---|
| 미입력과 실제 `0` 구분 | OK — 선택적 점수 도우미와 상세 입력·표시 모델 테스트가 빈 값과 `0`을 각각 검증한다. |
| 부분 입력·전체 삭제의 저장 상태 | OK — 드래프트 정규화·서버 서비스 테스트가 부분 입력을 유지하고 마지막 값 삭제 시 `clear`로 전환함을 검증한다. |
| 완료 경기·집계 규칙 보존 | OK — 확정 `SetScore` 경계를 유지하고 전체 테스트와 프로덕션 타입 검사를 통과했다. |
| 키패드 공통화와 화면별 정책 분리 | OK — 세 Variation이 공통 Core/Dialog를 사용하며 범위·빈 값·저장 정책은 각 Variation에 남긴 것을 Stage 3 구조 검사로 확인했다. |
| 정적·통합 검증 | OK — `pnpm lint`, `pnpm test` 169건, `pnpm build`, `git diff --check`를 PR 직전에 통과했다. |
| 브라우저·모바일 수동 시나리오 | MISS — 로컬 Supabase 환경 변수 없이 실행할 수 없어 아래 잔여 위험으로 분리했다. |

### 단계별 검증 결과

- Stage 1: [드래프트 모델·저장 결정 보고서](../working/task_34_stage1.md) — 빈 값·`0`·부분 입력·전체 삭제·기존 드래프트 호환 관련 테스트와 빌드 통과.
- Stage 2: [공통 키패드 Core 보고서](../working/task_34_stage2.md) — Core/Dialog 책임 분리, 린트와 빌드 통과.
- Stage 3: [Variation·빈 점수 표시 보고서](../working/task_34_stage3.md) — 지정 단위 테스트 22건, 린트, 중복 키패드 제거 검사 통과.
- Stage 4: [통합 회귀 보고서](../working/task_34_stage4.md) — 전체 테스트 169건, 린트, 프로덕션 빌드 통과.

## 잔여 위험과 후속 작업

### 잔여 위험

- `.env`/`.env.local`과 로컬 Supabase 키가 없어 실제 브라우저에서 최초 진입, 실제 `0`, 부분 입력, C/백스페이스 삭제, 새로고침·재접속, 키보드·모바일 터치를 수동 확인하지 못했다.

### 후속 작업 후보

- 로컬 Supabase 환경이 준비되면 상세 점수 입력의 수동 시나리오를 별도 점검한다.

## 작업지시자 승인 요청

- 작업지시자 승인에 따라 최종 보고서, 오늘할일 완료 처리와 PR 게시 절차를 수행한다.
