# 점수 입력기의 빈 값을 기본값처럼 표시하는 문제 수정 수행계획서

GitHub Issue: [#34](https://github.com/kdm1jkm/ttscore/issues/34)

## 목적

상세 점수 입력 화면에서 값이 아직 없는 점수를 `0`으로 보이게 하는 문제를 해결한다. 사용자는 빈 상태와 실제로 입력한 `0`을 명확히 구분할 수 있어야 하며, 화면·실시간 이벤트·저장된 드래프트가 같은 상태를 나타내야 한다.

입력한 값을 지우면 해당 값은 다시 미입력 상태가 되고, 모든 점수가 미입력이면 드래프트를 제거해 재접속 후에도 빈 화면으로 복원한다. 완료된 경기의 확정 점수 규칙과 기존 정상 결과는 유지한다.

## 배경

현재 `ScoreSide`는 키패드를 열거나 지울 때 문자열 기본값 `"0"`을 사용한다. 또한 상세 점수 드래프트는 `SetScore`를 재사용해 양쪽 점수를 필수 숫자로 정규화하므로, 입력하지 않은 값도 `0`으로 저장·표시될 수 있다.

이 방식은 미입력과 실제 `0`을 같은 값으로 취급한다. 특히 점수를 하나만 입력한 뒤 상대 점수나 다른 세트를 보거나, 값을 지운 뒤 재접속했을 때 저장 상태와 화면의 의미가 달라질 수 있다. 드래프트 전용 표현을 최종 결과의 `SetScore`와 분리해 이 구분을 보존해야 한다.

## 범위

### 포함

- 상세 점수 드래프트에서 미입력과 숫자 `0`을 별도로 표현하는 타입·스키마·정규화 흐름 정비
- 키패드의 최초 열기, 숫자 입력, 백스페이스, 전체 지우기와 적용 동작에서 빈 상태 유지
- 흩어진 숫자 키패드의 격자·다이얼로그·기본 조작을 공통 UI 컴포넌트로 통합
- 드래프트 저장·삭제·실시간 동기화·재접속에서 표시 상태와 저장 데이터 일치
- 빈 값, `0`, 부분 입력, 전체 삭제와 완료 점수의 자동 검증 추가·수정
- 키보드와 모바일 키패드의 주요 흐름 수동 확인

### 제외

- 점수 입력 화면의 전면 재디자인 또는 새로운 입력 방식 추가
- 탁구 세트 승패·집계·순위 규칙 변경
- 완료된 경기 결과 또는 기존 저장 데이터의 마이그레이션
- 승자만 기록하는 점수 입력 방식의 동작 변경

## 설계 방향

- 확정 결과는 기존의 필수 숫자 `SetScore`를 유지하고, 진행 중 상세 점수 드래프트에만 선택적 점수 표현을 도입한다. 값이 없는 속성은 숫자 `0`으로 보정하지 않으며, 실제 `0`은 명시적으로 보존한다.
- 드래프트 문서 스키마와 파서가 선택적 점수를 안전하게 읽고 쓰도록 바꾼다. 기존에 저장된 숫자 점수는 그대로 유효한 입력으로 해석해 데이터 마이그레이션 없이 호환한다.
- 점수 변경과 삭제는 드래프트의 빈 값을 기준으로 저장 결정을 내린다. 세트 전체가 미입력이면 경기 드래프트를 `clear`로 전환해 저장 문서와 실시간 상태에서 제거한다.
- 화면은 선택적 점수를 숫자와 다른 빈 표기로 렌더링한다. 키패드는 빈 상태에서 시작하고, 사용자가 `0`을 누른 경우에만 `0`을 적용한다. 백스페이스와 `C`는 입력 상태를 되돌리되 완료된 확정 결과의 표시 규칙은 바꾸지 않는다.
- 공통 숫자 키패드는 무상태 Core와 재사용 가능한 다이얼로그 Variation으로 나눈다. Core는 숫자 격자·접근성 레이블·입력 콜백만 제공하고, 각 화면 Variation은 값 정규화·표시·범위 제한·저장 시점을 계속 소유한다.
- Core를 먼저 별도 검증한 뒤 참가자 수준, 상세 점수, 세트 수정 Variation을 차례로 연결한다. 이를 통해 빈 값 허용 여부와 저장 정책이 다른 화면의 동작을 공통 컴포넌트에 섞지 않는다.
- 구현 전 설치된 Next.js 16 로컬 가이드에서 클라이언트 컴포넌트와 서버 액션 관련 제약을 확인한다. 새 패키지는 추가하지 않는다.

## 문서 위치 판단

이번 task는 제품 기능의 결함을 코드와 자동 검증으로 수정하며, 사용자·기여자·외부 API·아키텍처 문서를 새로 만들거나 수정하지 않는다. 수행계획서·단계 보고서·최종 보고서만 내부 작업 산출물로 `mydocs/`에 둔다.

| 파일 | 분류 | 대상 독자 | 선택 위치 | 대안 위치 | 선택 이유 |
|---|---|---|---|---|---|
| 해당 없음 | 공식 문서 | 사용자·기여자 | 해당 없음 | `README.md` | 기존 사용 흐름과 공개 계약을 바꾸지 않고 결함 수정의 수용 기준을 자동 검증으로 관리한다. |
| `mydocs/plans/task_34.md` 등 | 작업 산출물 | 내부 작업자·에이전트 | `mydocs/` | 공식 문서 루트 | Hyper-Waterfall 작업 이력과 승인 근거는 내부 작업 문서로 분리한다. |

## 예상 변경 파일

신규:

- `src/components/ui/number-keypad.tsx`
- `src/components/ui/number-keypad-dialog.tsx`
- `tests/match-input-empty-score.test.ts` 또는 빈 점수 상태를 검증하는 동등 목적의 단일 테스트 파일

수정:

- `src/domain/room-document.ts`
- `src/domain/room-scoring.ts`
- `src/domain/room-match-draft-decision.ts`
- `src/domain/room-match-draft-snapshot.ts`
- `src/domain/room-types.ts`
- `src/domain/room-standings.ts`
- `src/server/room-application-service.ts`
- `src/app/r/[roomCode]/room-match-utils.ts`
- `src/app/actions/room-match-input.ts`
- `src/app/r/[roomCode]/m/[matchIndex]/match-input-sets-model.ts`
- `src/app/r/[roomCode]/m/[matchIndex]/use-match-input-sets.ts`
- `src/app/r/[roomCode]/m/[matchIndex]/winner-only-match-input.tsx`
- `src/app/r/[roomCode]/m/[matchIndex]/match-display-side.ts`
- `src/app/r/[roomCode]/m/[matchIndex]/match-input-sets-model.ts`
- `src/app/r/[roomCode]/m/[matchIndex]/use-match-input-sets.ts`
- `src/app/r/[roomCode]/m/[matchIndex]/match-input-draft.ts`
- `src/app/r/[roomCode]/m/[matchIndex]/match-score-controls.tsx`
- `src/app/r/[roomCode]/number-keypad-field.tsx`
- `src/app/r/[roomCode]/room-match-set-editor.tsx`
- 직접 영향을 받는 `tests/room-scoring.test.ts`, `tests/room-match-draft-decision.test.ts`, `tests/room-match-draft-snapshot.test.ts`, `tests/room-match-input.test.ts`, `tests/room-match-display.test.ts`, `tests/match-input-sets-model.test.ts`, `tests/match-input-draft.test.ts`, `tests/score-keypad.test.ts`, `tests/room-application-service.test.ts`

삭제:

- `src/app/r/[roomCode]/score-keypad-grid.tsx`

이번 task 산출물:

- `mydocs/orders/20260716.md`
- `mydocs/plans/task_34.md`
- `mydocs/plans/task_34_impl.md`
- `mydocs/working/task_34_stage{N}.md`
- `mydocs/report/task_34_report.md`

## 잠정 단계

- **Stage 1 — 빈 점수 드래프트 모델 확정**
  - 최종 결과와 분리된 선택적 드래프트 점수 타입, 문서 스키마, 파싱·정규화·저장 결정을 구현한다.
  - 기존 화면이 Stage 3까지 숫자형 뷰를 유지하도록 선택적 드래프트를 `SetScore`로 투영하는 호환 어댑터만 추가한다. 빈 값 표시·키패드 Variation은 Stage 3으로 미룬다.
  - 기존 숫자 드래프트 호환, 실제 `0` 보존, 모든 값을 지운 드래프트의 `clear` 전환을 자동 검증한다.
- **Stage 2 — 숫자 키패드 Core 구축**
  - 무상태 숫자 격자 Core와 공통 다이얼로그 Variation을 만들고, 버튼 배열·접근성 레이블·취소·적용 조작을 독립 검증한다.
  - 기존 화면의 값·저장 정책을 아직 옮기지 않아 Core의 책임 경계를 고정한다.
- **Stage 3 — 화면별 키패드 Variation과 점수 동기화 적용**
  - 참가자 수준, 상세 점수, 세트 수정 Variation을 Core에 각각 연결하고 중복된 마크업을 제거한다.
  - 점수 표시, 세트 초기 상태, 키패드 입력·삭제와 서버 액션·실시간 동기화가 선택적 값을 전달하도록 연결하고, 최초 진입, 부분 입력, `0` 입력, 삭제, 재연결을 검증한다.
- **Stage 4 — 회귀 검증과 작업 산출물 정리**
  - 상세 점수·승자 전용·완료 경기 흐름의 관련 회귀 검증과 린트·전체 테스트·빌드를 실행한다.
  - 모바일과 키보드 조작을 수동 확인하고 단계 보고서와 최종 보고서를 작성한다.

## 검증 계획

### 단계별 검증

- Stage 1
  - `node_modules/next/dist/docs/`에서 현재 설치 버전의 클라이언트 컴포넌트·서버 액션 가이드 확인
  - 빈 값, `0`, 숫자 입력, 부분 세트, 전체 삭제, 기존 숫자 드래프트 파싱에 대한 도메인·스키마 테스트 실행
  - `pnpm lint`
- Stage 2
  - 숫자 키패드 Core와 공통 다이얼로그 Variation의 구조·접근성·조작 콜백 검증
  - `pnpm lint`
- Stage 3
  - 참가자 수준, 상세 점수, 세트 수정 Variation과 실시간 저장 모델의 직접 관련 테스트 실행
  - `pnpm lint`
- Stage 4
  - `pnpm test`
  - `pnpm build`
  - 최초 진입, 숫자 입력, `0` 입력, 삭제, 새로고침·재접속, 키보드·모바일 입력을 수동 확인

### 통합 검증

- 미입력 점수는 숫자로 표시되거나 저장되지 않는다.
- 사용자가 입력한 `0`은 미입력과 구분되어 화면·저장 데이터·재접속 후 상태에 일관되게 남는다.
- 모든 점수를 지우면 드래프트와 UI가 모두 미입력 상태가 된다.
- 유효한 세트 결과만 집계·완료 처리되고, 완료된 기존 경기 결과는 유지된다.
- `git diff --check`가 경고 없이 통과한다.
- PR 준비 전 `git status --short`가 빈 출력이다.

## 리스크

- **기존 드래프트 호환성**: 과거 드래프트는 필수 숫자 구조다. 스키마와 파서는 숫자 `0`을 입력값으로 보존해 기존 문서를 읽을 수 있게 하고, 별도 마이그레이션을 하지 않는다.
- **확정 결과 오염**: 선택적 값이 완료 결과 검증이나 순위 계산으로 전달되면 규칙이 깨질 수 있다. 드래프트 전용 타입을 경계로 두고, 확정 전에 필수 `SetScore` 검증을 유지한다.
- **동시 저장 불일치**: 삭제와 실시간 이벤트가 교차하면 오래된 UI가 남을 수 있다. 기존 revision 비교와 `clear` 이벤트 경로를 빈 상태에도 적용하는 테스트를 추가한다.
- **입력 접근성 회귀**: 빈 값의 키패드 동작이 키보드·모바일 사용성을 떨어뜨릴 수 있다. 기존 버튼 레이블과 포커스 동작을 유지하고 수동 확인한다.
- **공통화 회귀**: 용도가 다른 세 키패드 화면의 값 교체·범위 제한·저장 시점이 섞일 수 있다. 공통 컴포넌트는 표현과 조작만 맡기고, 각 사용처가 값 정책과 저장 콜백을 계속 소유하게 한다.
- **Core와 Variation 경계 혼합**: 빈 점수 정책이나 참가자 수준 범위 정책이 Core에 들어가면 다른 사용처가 영향을 받는다. Core를 먼저 독립 검증하고, Variation 연결은 다음 Stage에서 개별 테스트와 함께 진행한다.

## 승인 요청 사항

- 최종 결과와 분리된 선택적 드래프트 점수 표현을 도입해 미입력과 `0`을 구분하는 설계
- 모든 값 삭제 시 드래프트를 제거하고 화면도 빈 상태로 되돌리는 저장 정책
- 기존 드래프트·확정 결과의 데이터 마이그레이션 없이 파서 호환성으로 처리하는 범위
- Core 구축 → 화면별 Variation 연결 → 통합 검증으로 나눈 잠정 4개 Stage와 단계별·통합 검증 계획
- UI 전면 개편, 점수 규칙 변경, 승자 전용 입력 방식 변경을 제외하는 범위
- 숫자 키패드 격자와 다이얼로그를 `src/components/ui/number-keypad.tsx`로 공통화하고 기존 라우트 전용 격자 파일을 제거하는 방향

승인되면 `task_34_impl.md`에서 단계별 산출물, 검증 명령과 커밋 메시지를 구체화한다.
