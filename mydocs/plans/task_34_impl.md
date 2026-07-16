# Task #34 구현계획서 — 점수 입력기의 빈 값을 기본값처럼 표시하는 문제 수정

수행계획서: [task_34.md](task_34.md)
GitHub Issue: [#34](https://github.com/kdm1jkm/ttscore/issues/34)

## 단계 개요

| Stage | 제목 | 주요 산출 | 검증 |
|---|---|---|---|
| 1 | 빈 점수 드래프트 모델과 저장 결정 정비 | 드래프트 전용 선택적 점수 타입·스키마·서버 저장 흐름 | 빈 값·0·전체 삭제·기존 드래프트 호환 도메인 테스트 |
| 2 | 공통 키패드와 점수 입력·동기화 적용 | 공통 키패드·표시·입력 상태·실시간 이벤트 연결 | 최초 진입·부분 입력·0 입력·삭제 UI 모델 테스트 |
| 3 | 통합 회귀 검증 | Stage 3 보고서와 검증 결과 | 전체 테스트·린트·빌드·수동 시나리오 |

## 문서 위치 확인

수행계획서의 "문서 위치 판단"을 그대로 따른다. 제품·사용자·기여자·외부 API 문서는 생성하거나 수정하지 않으며, 이슈별 계획과 Stage 보고서만 표준 mydocs 경로에 둔다.

| 파일 | 수행계획서상 선택 위치 | Stage 산출물 경로 | 일치 여부 | 비고 |
|---|---|---|---|---|
| 공식 문서 | 해당 없음 | 해당 없음 | OK | 제품 공개 계약과 사용 흐름을 변경하지 않는다. |
| 구현계획서 | mydocs/plans | mydocs/plans/task_34_impl.md | OK | 승인된 수행계획의 Stage 단위 구체화 문서다. |
| Stage 보고서 | mydocs/working | mydocs/working/task_34_stage{1,2,3}.md | OK | 해당 Stage 코드·검증 결과와 함께 커밋한다. |
| 최종 보고서 | mydocs/report | mydocs/report/task_34_report.md | OK | Stage 3 승인 뒤 최종 절차에서 작성한다. |

## Stage 1 — 빈 점수 드래프트 모델과 저장 결정 정비

### 산출물

신규:

- mydocs/working/task_34_stage1.md

수정:

- src/domain/room-document.ts
- src/domain/room-types.ts
- src/domain/room-scoring.ts
- src/domain/room-match-draft-decision.ts
- src/domain/room-match-draft-snapshot.ts
- src/server/room-application-service.ts
- src/server/room-snapshot-projector.ts
- tests/room-scoring.test.ts
- tests/room-match-draft-decision.test.ts
- tests/room-match-draft-snapshot.test.ts
- tests/room-application-service.test.ts

### 변경 내용

- 최종 결과의 필수 숫자 SetScore와 구분되는 드래프트 전용 선택적 점수 타입을 정의한다. 드래프트에서는 각 선수 점수가 없을 수 있으나, 확정 결과·집계·승패 검증에는 기존 필수 숫자 타입만 전달한다.
- 문서 스키마, 스냅샷 타입·생성·투영과 드래프트 정규화가 선택적 점수를 보존하게 한다. 기존 드래프트의 숫자 0은 실제 입력값으로 그대로 읽어 호환하며, 마이그레이션은 추가하지 않는다.
- 직접 입력 변경은 숫자 또는 명시적 삭제를 구별하는 입력 계약으로 정리한다. 증감 버튼은 기존 delta 경로를 유지하고, 점수 삭제는 해당 선수의 드래프트 점수를 제거한다.
- 모든 드래프트 세트가 빈 상태이면 저장 결정을 clear로 만들어 문서의 드래프트·실시간 이벤트·경기 상태를 함께 초기화한다. 부분 입력은 드래프트로 유지하고, 양쪽 숫자가 갖춰진 유효한 세트만 기존 확정 결과 검증으로 넘긴다.
- 빈 값·0·부분 입력·전체 삭제·기존 숫자 드래프트·완료 결과 전환·CAS 저장 결과를 도메인과 서버 테스트로 고정한다.

### 검증

~~~powershell
node --env-file-if-exists=.env --test tests/room-scoring.test.ts tests/room-match-draft-decision.test.ts tests/room-match-draft-snapshot.test.ts tests/room-application-service.test.ts
pnpm lint
git diff --check
~~~

### 커밋

~~~text
Task #34 Stage 1: 빈 점수 드래프트 저장 모델 정비
~~~

## Stage 2 — 공통 키패드와 점수 입력·동기화 적용

### 산출물

신규:

- mydocs/working/task_34_stage2.md
- src/components/ui/number-keypad.tsx

수정:

- src/lib/score-keypad.ts
- src/app/r/[roomCode]/number-keypad-field.tsx
- src/app/r/[roomCode]/room-match-set-editor.tsx
- src/app/r/[roomCode]/room-match-utils.ts
- src/app/r/[roomCode]/m/[matchIndex]/match-display-side.ts
- src/app/r/[roomCode]/m/[matchIndex]/match-input-sets-model.ts
- src/app/r/[roomCode]/m/[matchIndex]/use-match-input-sets.ts
- src/app/r/[roomCode]/m/[matchIndex]/match-input-draft.ts
- src/app/r/[roomCode]/m/[matchIndex]/match-score-controls.tsx
- src/app/r/[roomCode]/m/[matchIndex]/use-match-score-sync.ts
- tests/score-keypad.test.ts
- tests/match-input-sets-model.test.ts
- tests/match-input-draft.test.ts
- tests/match-score-sync-model.test.ts

삭제:

- src/app/r/[roomCode]/score-keypad-grid.tsx

필요 시 수정:

- src/app/r/[roomCode]/m/[matchIndex]/match-score-port.ts
- src/app/r/[roomCode]/m/[matchIndex]/match-score-adapter.ts
- tests/room-match-input.test.ts

### 변경 내용

- 공통 NumberKeypad는 숫자 격자와 백스페이스·0·전체 지우기 조작을 제공하고, NumberKeypadDialog는 접근 가능한 다이얼로그·입력값 표시·취소·적용 레이아웃을 제공한다. 세트 수정처럼 바깥 다이얼로그 안에 있어야 하는 사용처는 같은 공통 격자를 사용한다.
- 기존 NumberKeypadField, 상세 점수 ScoreSide, 세트 수정 화면의 로컬 키패드 마크업을 제거한다. 각 사용처는 값의 교체·범위 제한·빈 값 허용·저장 시점 콜백만 유지한다.
- 입력 화면의 점수 표시와 세트 카드가 undefined인 드래프트 점수를 숫자와 다른 빈 표기로 보여 주되, 숫자 0은 그대로 0으로 렌더링한다.
- 상세 점수 키패드는 빈 점수에서 빈 편집값으로 시작한다. 0 버튼은 실제 0을 입력하며, 백스페이스와 C는 마지막 숫자를 지운 뒤 빈 상태를 적용할 수 있게 한다.
- 입력 세트 초기화, 표시 측면 변환, 저장 포트와 실시간 수신 상태가 Stage 1의 선택적 드래프트 타입을 일관되게 전달하도록 조정한다. 구독한 clear 이벤트는 양쪽 점수를 빈 상태로 복원해야 한다.
- 최초 진입, 부분 입력, 입력한 0, 값 삭제, 선수 좌우 교환과 원격 드래프트 교체를 관련 단위 테스트로 보장한다.

### 검증

~~~powershell
node --env-file-if-exists=.env --test tests/score-keypad.test.ts tests/match-input-sets-model.test.ts tests/match-input-draft.test.ts tests/match-score-sync-model.test.ts tests/room-match-input.test.ts
pnpm lint
rg -n "ScoreKeypadGrid|NumberKeypadModal|function ScoreKeypad|function MatchSetKeypad" src
git diff --check
~~~

rg 명령은 기존 라우트 전용 키패드 구현이 남지 않아 결과 없음(exit 1)을 기대한다.

### 커밋

~~~text
Task #34 Stage 2: 공통 키패드와 빈 점수 표시 적용
~~~

## Stage 3 — 통합 회귀 검증

### 산출물

신규:

- mydocs/working/task_34_stage3.md

수정:

- Stage 1·2 검증에서 발견되어 수용 기준 충족에 직접 필요한 테스트 또는 소스 파일만 최소 보정

### 변경 내용

- Stage 1·2의 변경을 전체 테스트·린트·빌드로 통합 검증하고, 발견된 직접 회귀만 현재 승인 범위에서 최소 수정한다.
- 로컬 Supabase 환경이 준비된 경우 상세 점수 입력 화면에서 최초 진입, 숫자 입력, 0 입력, 백스페이스·C 삭제, 새로고침·재접속, 키보드와 모바일 입력을 수동 확인한다. 로컬 서버는 확인 뒤 종료한다.
- 수동 환경을 준비할 수 없으면 자동 검증 결과와 미실행 사유를 Stage 보고서에 분리해 기록하고, 수동 검증 통과로 간주하지 않는다.

### 검증

~~~powershell
pnpm lint
pnpm test
pnpm build
git diff --check
git status --short
~~~

### 커밋

~~~text
Task #34 Stage 3: 점수 입력 통합 회귀 검증
~~~

## 검증

- 각 Stage 검증 명령은 단계 보고서 작성 전에 실행하고, 실패하면 같은 Stage에서 원인을 해결한다.
- 새 코드 작성 전 Stage 1에서는 설치된 Next.js 16의 node_modules/next/dist/docs에서 클라이언트 컴포넌트·서버 액션 관련 가이드를 확인한다.
- git diff --check는 모든 Stage에서 경고 없이 통과해야 한다.
- Stage 3 보고서 승인 뒤에만 task-final-report 절차로 최종 보고서, 오늘할일 완료 처리, 게시 브랜치와 PR을 진행한다.

## 커밋

- Stage 1: 드래프트 타입·스키마·저장 결정과 task_34_stage1.md
- Stage 2: 공통 키패드·화면·동기화와 task_34_stage2.md
- Stage 3: 통합 검증·직접 회귀 보정과 task_34_stage3.md
- 모든 Stage 커밋은 Task #34 Stage {N}: ... 형식을 사용한다.

## 단계 의존성

- Stage 2는 Stage 1의 선택적 드래프트 타입, 문서 호환성과 저장·삭제 정책이 검증·승인된 뒤에만 진행한다.
- Stage 3은 Stage 2의 UI·동기화 동작이 검증·승인된 뒤에만 진행한다.
- 최종 보고서와 PR은 Stage 3의 검증 및 단계 보고서가 승인된 뒤에만 진행한다.

## 위험과 대응

- **기존 드래프트 손실**: 숫자 0을 빈 값으로 해석하면 과거 드래프트 의미가 바뀔 수 있다. 기존 숫자 필드는 명시 입력으로 읽고, 새 빈 값만 속성 부재로 표현한다.
- **선택적 값의 확정 경로 유입**: 빈 값이 세트 검증·순위에 전달되면 런타임 오류 또는 집계 오류가 날 수 있다. 드래프트와 확정 결과의 타입·정규화 경계를 분리하고 완료 전 숫자 쌍을 요구한다.
- **삭제 이벤트의 경쟁 상태**: 오래된 실시간 이벤트가 삭제 뒤 UI를 복원할 수 있다. 기존 revision 비교를 유지하고 clear·드래프트 이벤트 순서를 테스트한다.
- **수동 검증 환경 부재**: Docker 또는 로컬 Supabase가 준비되지 않으면 실기기·브라우저 검증을 실행할 수 없다. 이 경우 자동 검증과 한계를 분리해 보고하고, 임의로 환경을 변경하지 않는다.
- **공통 키패드 영향 범위**: 참가자 수준과 세트 수정 화면도 같은 컴포넌트를 사용한다. 각 사용처의 최소·최대값, 점수 교체, 저장 정책은 공통 컴포넌트로 옮기지 않고 관련 테스트로 회귀를 막는다.

## 승인 요청 사항

- Stage 1에서 드래프트 전용 선택적 점수 타입, 명시적 삭제 입력, 빈 드래프트 clear 저장 정책을 적용하는 범위
- Stage 2에서 공통 NumberKeypad와 NumberKeypadDialog로 세 사용처의 중복 키패드를 통합하고, 빈 표기와 키패드 삭제 동작을 추가하되 입력 UI 전면 개편은 하지 않는 범위
- 기존 숫자 드래프트를 마이그레이션하지 않고 호환 파싱으로 유지하는 방식
- Stage별 검증 명령·커밋 메시지와 Stage 보고서를 같은 커밋에 포함하는 방식
- Stage 3 승인 전에는 최종 보고서·PR을 진행하지 않는 순서
