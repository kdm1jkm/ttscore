# Task #34 구현계획서 — 점수 입력기의 빈 값을 기본값처럼 표시하는 문제 수정

수행계획서: [task_34.md](task_34.md)
GitHub Issue: [#34](https://github.com/kdm1jkm/ttscore/issues/34)

## 단계 개요

| Stage | 제목 | 주요 산출 | 검증 |
|---|---|---|---|
| 1 | 빈 점수 드래프트 모델과 저장 결정 정비 | 드래프트 전용 선택적 점수 타입·스키마·서버 저장 흐름 | 빈 값·0·전체 삭제·기존 드래프트 호환 도메인 테스트 |
| 2 | 숫자 키패드 Core 구축 | 무상태 격자 Core와 공통 다이얼로그 Variation | Core API·접근성 레이블·표시/조작 책임 분리 확인 |
| 3 | 화면별 키패드 Variation과 점수 동기화 적용 | 참가자 수준·상세 점수·세트 수정 Variation | 최초 진입·부분 입력·0 입력·삭제 UI 모델 테스트 |
| 4 | 통합 회귀 검증 | Stage 4 보고서와 검증 결과 | 전체 테스트·린트·빌드·수동 시나리오 |

## 문서 위치 확인

수행계획서의 "문서 위치 판단"을 그대로 따른다. 제품·사용자·기여자·외부 API 문서는 생성하거나 수정하지 않으며, 이슈별 계획과 Stage 보고서만 표준 mydocs 경로에 둔다.

| 파일 | 수행계획서상 선택 위치 | Stage 산출물 경로 | 일치 여부 | 비고 |
|---|---|---|---|---|
| 공식 문서 | 해당 없음 | 해당 없음 | OK | 제품 공개 계약과 사용 흐름을 변경하지 않는다. |
| 구현계획서 | mydocs/plans | mydocs/plans/task_34_impl.md | OK | 승인된 수행계획의 Stage 단위 구체화 문서다. |
| Stage 보고서 | mydocs/working | mydocs/working/task_34_stage{1,2,3,4}.md | OK | 해당 Stage 코드·검증 결과와 함께 커밋한다. |
| 최종 보고서 | mydocs/report | mydocs/report/task_34_report.md | OK | Stage 4 승인 뒤 최종 절차에서 작성한다. |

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
- src/domain/room-standings.ts
- src/server/room-application-service.ts
- src/server/room-snapshot-projector.ts
- src/app/actions/room-match-input.ts
- src/app/r/[roomCode]/room-match-utils.ts
- src/app/r/[roomCode]/m/[matchIndex]/match-input-sets-model.ts
- src/app/r/[roomCode]/m/[matchIndex]/use-match-input-sets.ts
- src/app/r/[roomCode]/m/[matchIndex]/winner-only-match-input.tsx
- tests/room-scoring.test.ts
- tests/room-match-draft-decision.test.ts
- tests/room-match-draft-snapshot.test.ts
- tests/room-application-service.test.ts
- tests/room-match-input.test.ts
- tests/room-match-display.test.ts

### 변경 내용

- 최종 결과의 필수 숫자 SetScore와 구분되는 드래프트 전용 선택적 점수 타입을 정의한다. 드래프트에서는 각 선수 점수가 없을 수 있으나, 확정 결과·집계·승패 검증에는 기존 필수 숫자 타입만 전달한다.
- 문서 스키마, 스냅샷 타입·생성·투영과 드래프트 정규화가 선택적 점수를 보존하게 한다. 기존 드래프트의 숫자 0은 실제 입력값으로 그대로 읽어 호환하며, 마이그레이션은 추가하지 않는다.
- 직접 입력 변경은 숫자 또는 명시적 삭제를 구별하는 입력 계약으로 정리한다. 증감 버튼은 기존 delta 경로를 유지하고, 점수 삭제는 해당 선수의 드래프트 점수를 제거한다.
- 모든 드래프트 세트가 빈 상태이면 저장 결정을 clear로 만들어 문서의 드래프트·실시간 이벤트·경기 상태를 함께 초기화한다. 부분 입력은 드래프트로 유지하고, 양쪽 숫자가 갖춰진 유효한 세트만 기존 확정 결과 검증으로 넘긴다.
- 기존 화면은 Stage 3 전까지 선택적 드래프트를 필수 숫자 `SetScore`로 투영하는 호환 어댑터를 통해 기존 렌더링을 유지한다. 이 어댑터는 값 표시·키패드·저장 정책을 바꾸지 않으며, 상세 점수의 빈 표기는 Stage 3 Variation에서만 적용한다.
- 빈 값·0·부분 입력·전체 삭제·기존 숫자 드래프트·완료 결과 전환·CAS 저장 결과를 도메인과 서버 테스트로 고정한다.

### 검증

~~~powershell
node --env-file-if-exists=.env --test tests/room-scoring.test.ts tests/room-match-draft-decision.test.ts tests/room-match-draft-snapshot.test.ts tests/room-application-service.test.ts tests/room-match-input.test.ts tests/room-match-display.test.ts
pnpm lint
git diff --check
~~~

### 커밋

~~~text
Task #34 Stage 1: 빈 점수 드래프트 저장 모델 정비
~~~

## Stage 2 — 숫자 키패드 Core 구축

### 산출물

신규:

- mydocs/working/task_34_stage2.md
- src/components/ui/number-keypad.tsx
- src/components/ui/number-keypad-dialog.tsx

수정:

- tests/score-keypad.test.ts

### 변경 내용

- NumberKeypadCore는 숫자 배열, 숫자·백스페이스·0·전체 지우기 콜백, 공통 접근성 레이블과 격자 구조만 제공하는 무상태 Core로 만든다. 점수의 빈 값, 숫자 범위, 다음 숫자 교체, 저장 상태는 알지 못한다.
- NumberKeypadDialog는 Core를 감싸는 재사용 가능한 다이얼로그 Variation으로 만든다. 제목·표시값·취소·적용·버튼 비활성화는 props로 받고, 값 변환·유효성·저장 로직은 호출자에게 남긴다.
- 기존 화면 사용처와 기존 라우트 전용 격자 파일은 Stage 3에서 옮긴다. 이 Stage에서는 Core API와 표현 책임을 먼저 고정해 변경 중인 상세 점수 정책이 공통 컴포넌트에 스며들지 않게 한다.

### 검증

~~~powershell
pnpm lint
rg -n "export function NumberKeypadCore|export function NumberKeypadDialog" src/components/ui
git diff --check
~~~

두 export가 각각 한 번씩 확인되어야 하며, Core와 다이얼로그 파일에 점수 저장·범위 제한·드래프트 상태를 직접 처리하는 코드가 없어야 한다.

### 커밋

~~~text
Task #34 Stage 2: 숫자 키패드 Core와 다이얼로그 구축
~~~

## Stage 3 — 화면별 키패드 Variation과 점수 동기화 적용

### 산출물

신규:

- mydocs/working/task_34_stage3.md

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

- NumberKeypadField Variation은 기존의 필수 숫자·최소/최대 범위·다음 숫자 교체 정책을 유지하며 NumberKeypadDialog를 사용한다.
- ScoreSide Variation은 선택적 점수를 표시하고 빈 편집값·명시적 0·삭제 적용을 전달한다. Core와 다이얼로그에는 이 점수 정책을 넣지 않는다.
- 세트 수정 Variation은 이미 열린 세트 수정 모달 안에서 NumberKeypadCore를 사용한다. 확정 점수의 필수 숫자 정책과 기존 저장 버튼은 유지한다.
- 각 Variation의 로컬 키패드 마크업을 제거하고, 세 화면이 Core의 버튼 순서·접근성 레이블을 함께 사용하게 한다.
- 입력 세트 초기화, 표시 측면 변환, 저장 포트와 실시간 수신 상태가 Stage 1의 선택적 드래프트 타입을 일관되게 전달하도록 조정한다. 구독한 clear 이벤트는 양쪽 점수를 빈 상태로 복원해야 한다.
- 최초 진입, 부분 입력, 입력한 0, 값 삭제, 선수 좌우 교환, 원격 드래프트 교체와 참가자·세트 수정 Variation의 기존 동작을 관련 단위 테스트로 보장한다.

### 검증

~~~powershell
node --env-file-if-exists=.env --test tests/score-keypad.test.ts tests/match-input-sets-model.test.ts tests/match-input-draft.test.ts tests/match-score-sync-model.test.ts tests/room-match-input.test.ts tests/match-set-editing.test.ts
pnpm lint
rg -n "ScoreKeypadGrid|NumberKeypadModal|function ScoreKeypad|function MatchSetKeypad" src
git diff --check
~~~

마지막 rg 명령은 기존 라우트 전용 키패드 구현이 남지 않아 결과 없음(exit 1)을 기대한다.

### 커밋

~~~text
Task #34 Stage 3: 키패드 Variation과 빈 점수 표시 적용
~~~

## Stage 4 — 통합 회귀 검증

### 산출물

신규:

- mydocs/working/task_34_stage4.md

수정:

- Stage 1~3 검증에서 발견되어 수용 기준 충족에 직접 필요한 테스트 또는 소스 파일만 최소 보정

### 변경 내용

- Stage 1~3의 변경을 전체 테스트·린트·빌드로 통합 검증하고, 발견된 직접 회귀만 현재 승인 범위에서 최소 수정한다.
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
Task #34 Stage 4: 점수 입력 통합 회귀 검증
~~~

## 검증

- 각 Stage 검증 명령은 단계 보고서 작성 전에 실행하고, 실패하면 같은 Stage에서 원인을 해결한다.
- 새 코드 작성 전 Stage 1에서는 설치된 Next.js 16의 node_modules/next/dist/docs에서 클라이언트 컴포넌트·서버 액션 관련 가이드를 확인한다.
- git diff --check는 모든 Stage에서 경고 없이 통과해야 한다.
- Stage 4 보고서 승인 뒤에만 task-final-report 절차로 최종 보고서, 오늘할일 완료 처리, 게시 브랜치와 PR을 진행한다.

## 커밋

- Stage 1: 드래프트 타입·스키마·저장 결정과 task_34_stage1.md
- Stage 2: 숫자 키패드 Core와 공통 다이얼로그 Variation, task_34_stage2.md
- Stage 3: 화면별 키패드 Variation·점수 동기화와 task_34_stage3.md
- Stage 4: 통합 검증·직접 회귀 보정과 task_34_stage4.md
- 모든 Stage 커밋은 Task #34 Stage {N}: ... 형식을 사용한다.

## 단계 의존성

- Stage 2는 Stage 1의 선택적 드래프트 타입, 문서 호환성과 저장·삭제 정책이 검증·승인된 뒤에만 진행한다.
- Stage 3은 Stage 2의 Core API와 표현 책임 경계가 검증·승인된 뒤에만 진행한다.
- Stage 4는 Stage 3의 모든 Variation과 실시간 동기화 동작이 검증·승인된 뒤에만 진행한다.
- 최종 보고서와 PR은 Stage 4의 검증 및 단계 보고서가 승인된 뒤에만 진행한다.

## 위험과 대응

- **기존 드래프트 손실**: 숫자 0을 빈 값으로 해석하면 과거 드래프트 의미가 바뀔 수 있다. 기존 숫자 필드는 명시 입력으로 읽고, 새 빈 값만 속성 부재로 표현한다.
- **선택적 값의 확정 경로 유입**: 빈 값이 세트 검증·순위에 전달되면 런타임 오류 또는 집계 오류가 날 수 있다. 드래프트와 확정 결과의 타입·정규화 경계를 분리하고 완료 전 숫자 쌍을 요구한다.
- **삭제 이벤트의 경쟁 상태**: 오래된 실시간 이벤트가 삭제 뒤 UI를 복원할 수 있다. 기존 revision 비교를 유지하고 clear·드래프트 이벤트 순서를 테스트한다.
- **Core와 Variation 경계 혼합**: 점수의 빈 값·참가자 수준 범위·세트 수정 저장 정책이 Core에 들어가면 다른 사용처가 영향을 받는다. Core를 먼저 독립 검증하고, Variation은 다음 Stage에서 개별 테스트와 함께 연결한다.
- **공통 키패드 영향 범위**: 참가자 수준과 세트 수정 화면도 같은 Core를 사용한다. 각 사용처의 최소·최대값, 점수 교체, 저장 정책은 공통 컴포넌트로 옮기지 않고 관련 테스트로 회귀를 막는다.
- **수동 검증 환경 부재**: Docker 또는 로컬 Supabase가 준비되지 않으면 실기기·브라우저 검증을 실행할 수 없다. 이 경우 자동 검증과 한계를 분리해 보고하고, 임의로 환경을 변경하지 않는다.

## 승인 요청 사항

- Stage 1에서 드래프트 전용 선택적 점수 타입, 명시적 삭제 입력, 빈 드래프트 clear 저장 정책을 적용하는 범위
- Stage 2에서 무상태 NumberKeypadCore와 범용 NumberKeypadDialog의 표현·조작 책임만 구축하는 범위
- Stage 3에서 참가자 수준, 상세 점수, 세트 수정 Variation을 각각 Core에 연결하되 각 화면의 값·저장 정책을 보존하는 방식
- 기존 숫자 드래프트를 마이그레이션하지 않고 호환 파싱으로 유지하는 방식
- Stage별 검증 명령·커밋 메시지와 Stage 보고서를 같은 커밋에 포함하는 방식
- Stage 4 승인 전에는 최종 보고서·PR을 진행하지 않는 순서
