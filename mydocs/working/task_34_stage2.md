# Task #34 Stage 2 완료 보고서 — 숫자 키패드 Core 구축

GitHub Issue: [#34](https://github.com/kdm1jkm/ttscore/issues/34)
구현계획서: [task_34_impl.md](../plans/task_34_impl.md)
Stage: 2

## 단계 목적

참가자 수준, 상세 점수, 세트 수정 화면이 공통으로 사용할 숫자 키패드의 표현·조작 책임을 고정한다. 값의 정규화·범위 제한·빈 값·저장 정책을 Core에서 분리해, 다음 Stage의 화면별 Variation이 각 정책을 유지할 수 있게 한다.

## 산출물

| 파일 | 변경 요약 |
|---|---|
| `src/components/ui/number-keypad.tsx` | 무상태 `NumberKeypadCore`를 추가했다. 숫자·지우기·전체 지우기 배열, 버튼 접근성 레이블, 비활성 상태와 콜백만 제공한다. |
| `src/components/ui/number-keypad-dialog.tsx` | Core를 감싼 `NumberKeypadDialog`를 추가했다. 표시 레이블·값·취소·적용·비활성 상태를 props로 받고 값 변환·저장은 호출자에게 남긴다. |
| `mydocs/plans/task_34_impl.md` | Core가 상태를 가지지 않아 단위 테스트 파일을 수정하지 않는 실제 Stage 2 산출물에 맞춰 목록을 보정했다. |

## 본문 변경 정도 / 본문 무손실 여부

코드 작업이다. 기존 라우트 전용 키패드와 모든 화면 Variation은 아직 수정하지 않았다. Core는 하드코딩된 숫자 버튼만 콜백으로 전달하고, 사용자 입력을 저장하거나 범위를 판정하지 않는다. 다이얼로그로 전달되는 문자열은 React 텍스트 렌더링만 사용하며 HTML 삽입 경로를 만들지 않는다.

## 검증 결과

실행 명령:

```powershell
pnpm lint
rg -n "export function NumberKeypadCore|export function NumberKeypadDialog" src/components/ui
git diff --check
```

결과:

- OK — `pnpm lint`가 195개 파일을 경고 없이 통과했다. 시맨틱 요소 검사에 따라 키패드 그룹을 `fieldset`·화면 낭독용 `legend`로 구현했다.
- OK — 구조 검색에서 `NumberKeypadCore`, `NumberKeypadDialog` export가 각각 한 번 확인됐다.
- OK — `git diff --check`가 경고 없이 통과했다.
- 추가 확인 OK — `pnpm build`가 Next.js 16.2.10 TypeScript 검사와 프로덕션 빌드를 통과했다.

## 잔여 위험

- Core와 다이얼로그는 아직 기존 화면에서 사용되지 않는다. Stage 3에서 세 Variation을 연결하기 전에는 사용자에게 보이는 동작이 바뀌지 않는다.
- Core 콜백은 숫자 문자와 조작 신호만 전달한다. 값 범위·빈 값·저장 실패 처리는 반드시 각 Variation과 기존 서버 검증이 계속 담당해야 한다.

## 다음 단계 영향

- Stage 3에서 `NumberKeypadField`는 기존 최소·최대 범위와 다음 숫자 교체 정책을 유지하며 다이얼로그 Variation을 사용한다.
- 상세 점수 `ScoreSide`는 선택적 드래프트와 명시적 삭제를 전달하고, 세트 수정 화면은 기존 모달 안에서 Core를 사용한다.
- 기존 `score-keypad-grid.tsx`와 로컬 키패드 마크업은 모든 Variation 전환이 검증된 뒤에만 제거한다.

## 승인 요청

- Stage 2 산출물과 검증 결과를 승인하면 Stage 3의 화면별 키패드 Variation과 빈 점수·실시간 동기화 적용으로 진행한다.
