# Task #178 수행계획서 — 입력에서 여는 점수판에 실물 탁구 경기판 배열 재현

GitHub Issue: [#178](https://github.com/kdm1jkm/ttscore/issues/178)

## 목적

세부 점수 입력 화면에서 `점수판으로 전환`을 눌러 들어가는 전용 점수판에 실제 레퍼런스 제품의 점수 표시 디자인과 배치를 직접 재현한다. JOOLA Result·Butterfly Mini·STIGA Court 이미지처럼 큰 포인트 카드가 좌우 바깥을 차지하고, 작은 세트 승수 카드 두 장이 중앙에 모이는 `포인트 A | 세트 A | 세트 B | 포인트 B` 순서를 화면의 중심 구조로 사용한다.

선수명과 서브 표시는 각 선수의 카드 묶음 위에, 현재 세트·세트별 결과·경기 규칙은 카드 아래의 낮은 보조 정보 영역에 둔다. 포인트 카드 사이에 별도의 중앙 dashboard 열을 만들지 않으며 경기 중 멀리서도 포인트와 세트 승수를 즉시 구분하게 한다. 회전축·고리·경첩·받침대처럼 점수판을 물리적으로 성립시키는 구조는 화면에 표현하지 않는다.

점수를 입력하는 원래 화면의 선수별 입력 카드, 숫자 keypad, ±1, 좌우·서브 교체, 다음 세트 조작은 변경하지 않는다. 점수판 화면에서는 이미 계산 가능한 경기 정보만 추가하고, 입력 화면 복귀·전체화면·나가기 동작과 실시간 갱신을 유지한다.

## 배경

Task #174에서 입력과 점수판을 서로 다른 작업 면으로 분리하고, `MatchReadOnlyScreen`에 하나의 통합 보드, 큰 좌우 포인트, 중앙 세트 축, 하단 세트별 결과를 구성했다. 그러나 현재 점수판은 중앙을 넓은 정보 column과 콜론으로 처리한 일반적인 3열 dashboard surface다. 실제로 확인한 레퍼런스 이미지는 좌우 바깥에 큰 포인트 카드, 정중앙에 작은 세트 승수 카드 두 장을 밀착 배치한다. 현재 화면은 중앙이 실제 세트 카드가 아니라 추상적인 정보 축이어서 원형과 충분히 닮지 않았다.

시각 참고는 실제 제품 이미지를 확인한 [JOOLA Result Compact Scoreboard](https://joola.com/products/result-compact-scoreboard), [Butterfly Mini Scoreboard III](https://shop.butterflyonline.com/Mini-Scoreboard-III), [STIGA Court Scoreboard](https://www.stigasports.com/en/product/scorer-court)의 점수 카드 구성만 따른다. 세 제품에서 공통으로 확인되는 큰 좌우 포인트판과 작은 중앙 세트판을 기준으로 `포인트 A | 세트 A | 세트 B | 포인트 B` 순서를 고정한다. [GEWO Prime 교체 카드 규격](https://www.gewo-tt.de/en/Replacement-numbers-for-GEWO-Scoreboard-Prime/109910000)의 대형 9×15cm, 소형 5.5×10cm 차이도 비율 근거로 사용한다. 세트판을 포인트 바깥에 두는 Cornilleau 유형은 이번 디자인 기준으로 사용하지 않는다. 제품의 외장·축·받침 구조와 점수 범위는 가져오지 않으며, 기존 `ScoringRule`, `setWinsForDisplay`, `matchServeDisplay`와 세트 카드가 제공하는 정보만 표시한다.

`ui-styling`의 mobile-first, focus-visible, semantic control, WCAG AA 대비 지침과 `frontend-design`의 주제 고유 시각 언어·단일 signature 원칙을 적용한다. 일반 dashboard 카드, gradient, 장식 badge를 늘리는 방향은 배제한다.

## 범위

### 포함

- 입력 화면의 `점수판으로 전환`으로 진입하는 `scoreboardActive` 화면의 시각 디자인과 정보 위계 재설계
- `MatchReadOnlyScreen`의 통합 보드를 `포인트 A | 세트 A | 세트 B | 포인트 B` 순서의 레퍼런스 경기판 카드 배열로 재구성
- 큰 포인트 카드와 작은 세트 승수 카드의 실제 비율·순서만 재현하고 색상은 기존 TTScore 화면 체계를 유지
- 현재 포인트를 최상위, 선수명·누적 세트 스코어·현재 세트·서브를 보조 계층으로 배치
- 기존 데이터로 표현 가능한 세트별 결과, 경기 방식, 목표 점수·승리 점수 차 등 부가 정보의 최소 표시
- 입력 복귀, 전체화면 진입·해제, 뒤로가기와 실시간 점수·서브 갱신 유지
- 좌우 교체 후 선수명·포인트·세트 스코어·서브가 같은 표시 방향을 유지하는지 검증
- 점수 미입력, 진행 중, 듀스·연장, 세트 전환, 경기 완료·보기 접근 상태 검증
- 320×568, 375×667, 568×320, 768px, 1024px, 1280px과 200% 확대에서 반응형·overflow 검증
- light·dark·blue·mono 테마, keyboard, focus-visible, accessible name, reduced-motion 검증
- 관련 UI·도메인 회귀 테스트 보강

### 제외

- 원래 점수 입력 화면의 `ScoreSide`, 숫자 keypad, ±1, 좌우·서브 교체, 다음 세트 control 및 배치 변경
- 탁구 점수·세트 승리 규칙, `ScoringRule`, 저장 구조, Server Action, Realtime protocol 변경
- 읽기 전용 점수판의 진행 중 포인트 표시 결함 #137 수정
- 일반 현황표, 경기 목록, 세트 선택 rail의 레이아웃 개선
- 타임아웃, 코트 교대, 심판 정보처럼 현재 모델에 없는 경기 데이터 추가
- 회전축, 고리, 경첩, 접이식 받침대, 외장 케이스 등 점수판의 물리 구조 표현
- 새 전역 색상·서체 체계, 새 UI 라이브러리, 장식 animation 도입

## 설계 방향

- **대상과 단일 작업**: 경기 현장에서 관중·선수·진행자가 화면을 점수판으로 세워 두고 현재 경기 상태를 멀리서 읽는 데 집중한다. 편집 control을 보드 안에 넣지 않는다.
- **레퍼런스 배열 고정**: 화면 중앙의 카드 순서를 `포인트 A | 세트 A | 세트 B | 포인트 B`로 고정한다. 큰 포인트 카드는 좌우 끝에, 작은 세트 승수 카드는 중앙에 서로 맞닿게 둔다. 중앙에는 두 세트 숫자 카드 외에 콜론·badge·설명 column을 끼워 넣지 않는다.
- **표시판만 재현**: 실제 경기판에서 점수 정보를 전달하는 카드 면만 사용한다. 회전축·고리·경첩·받침대·케이스를 그리거나 입체적인 장비 외형을 만들지 않는다. 입력 복귀·전체화면·나가기 utility는 점수 카드 영역 밖 toolbar에 유지한다.
- **카드 비율**: GEWO의 실제 대형 9×15cm와 소형 5.5×10cm 규격을 참고해 각 세트 카드는 포인트 카드 대비 폭 약 55~62%, 높이 약 60~70%로 제한한다. 세트 숫자도 포인트 숫자의 약 45~60% 크기로 낮춘다. 네 카드의 상단선은 맞추되 작은 중앙 세트 카드의 하단은 포인트 카드보다 위에서 끝나게 하여 면적 차이가 즉시 보이게 한다.
- **카드 내용**: 실제 경기판처럼 카드 면에는 숫자만 크게 표시한다. `포인트`, `세트` 같은 종류 label은 카드 안에 반복하지 않고 screen reader용 설명이나 카드 밖의 최소 보조 정보로 제공한다.
- **선수 정보 위치**: 선수명과 서브는 각 선수의 `세트+포인트` 카드 묶음 바로 위에 정렬한다. 선수명 때문에 카드 배열이 밀리거나 중앙이 갈라지지 않게 하고, 긴 이름은 시각적으로 truncate하되 accessible name은 보존한다.
- **정보 위계**: 현재 포인트 > 세트 승수 > 선수명·서브 > 현재 세트·세트별 결과·경기 방식 순으로 크기·대비를 낮춘다. 세트 승수와 포인트는 위치·크기·label로 함께 구분한다.
- **대표 요소**: `큰 포인트 카드–작은 세트 카드–작은 세트 카드–큰 포인트 카드`의 순서와 좌우 대칭 자체를 signature로 사용한다. 접힘선·나사·광택·gradient·flip animation처럼 실물 장비를 연상시키는 장식은 추가하지 않는다.
- **진행 정보**: 현재 세트, 세트별 결과, 목표 점수·승리 점수 차는 카드 사이가 아니라 카드 아래의 낮은 정보 rail에 둔다. 주 점수보다 작게 유지하되 한 단계 높은 글자 크기·대비·여백으로 보조 정보를 식별할 수 있게 한다.
- **서브 표현**: 현재 서브는 색상만 바꾸지 않고 공 또는 라켓을 연상시키는 단순 표식과 `현재 서브` visible text·accessible text를 함께 제공한다. 점수판 전체를 live region으로 만들지 않아 실시간 갱신 때 중복 낭독을 피한다.
- **공유 렌더러 경계**: 입력에서 여는 점수판과 보기 접근·완료 경기가 `MatchReadOnlyScreen`을 공유하므로 새 보드의 시각 구조는 공통 적용할 수 있다. 다만 #137의 진행 중 point 선택 로직, access 분기와 완료 fallback은 변경하지 않고 회귀 검증 대상으로만 둔다.
- **반응형**: mobile portrait에서도 네 카드 순서와 좌우 한 줄 배열을 바꾸지 않는다. 카드 비율·gap·보조 정보만 축소하며 세로 stack이나 일반 2×2 grid로 전환하지 않는다. 낮은 landscape에서는 toolbar·보조 정보 rail을 압축하고 포인트 카드가 가용 높이를 우선 사용한다. desktop에서는 불필요한 `max-height`로 보드를 작게 가두지 않고 시야 거리에 맞춰 확장한다.
- **점수판 고정 비율**: 선수명·네 카드·하단 정보 rail을 포함한 점수판 surface는 화면 비율과 무관하게 `3:2`를 유지한다. 가용 너비, 가용 높이에서 환산한 너비, `72rem` 상한 중 가장 작은 크기로 맞추고 남는 영역은 주변 여백으로 둔다. 세로·가로·정사각형 viewport가 점수판 자체를 늘이거나 납작하게 만들지 않는다.
- **접근성**: toolbar button은 최소 44×44px, visible focus와 명확한 accessible name을 유지한다. 점수판 section의 accessible label은 두 선수와 현재 점수를 포함하고, 서브·세트 진행은 semantic text 구조로 읽히게 한다.
- **색상 토큰**: 레퍼런스에서는 배치와 비율만 가져오고, 카드 색감은 Task #178 이전 TTScore의 `card`·`muted`·`foreground`·`border` semantic token을 유지한다. raw 색상과 실물 점수판의 검정·노랑 조합을 추가하지 않아 light·dark·blue·mono 변형을 보존한다.
- **타이포그래피**: 새 font를 추가하지 않는다. 선수명·utility는 Pretendard body, 포인트·세트 숫자는 기존 `font-mono` data role을 사용하되 현재 프로젝트에서 같은 Pretendard variable font에 매핑된 계약을 유지한다.
- **자기 검토 결과**: 이미지 확인 없이 세트 카드를 포인트 바깥에 둔 이전 배열을 폐기한다. 이번 작업은 레퍼런스 이미지에서 직접 확인한 좌우 대형 포인트판과 중앙 소형 세트판의 배치를 따른다. 중앙에는 추상적인 정보 column이 아니라 실제 세트 숫자 두 개만 두고 기계 구조는 사용하지 않는다.

예상 구조:

```text
[점수 입력으로 돌아가기]                                  [전체화면]

              선수 A · ● 현재 서브                   선수 B
         ┌────────────────┐┌─────┐┌─────┐┌────────────────┐
         │       8        ││  1  ││  2  ││       6        │
         ├────────────────┤└─────┘└─────┘├────────────────┤
         │                │             │                │
         └────────────────┘             └────────────────┘
          S1 11:7 · S2 8:6 · S3 –:– · 2세트 · 11점/2점 차

             포인트 A  |  세트 A  |  세트 B  |  포인트 B
```

## 문서 위치 판단

제품·사용자·기여자·외부 통합·API·아키텍처·로드맵 공식 문서는 변경하지 않는다. 이번 작업의 문서는 특정 Issue의 계획·단계 결과·최종 보고를 복원하기 위한 내부 작업 산출물이므로 `mydocs/` 표준 위치를 사용한다.

| 파일 | 분류 | 대상 독자 | 선택 위치 | 대안 위치 | 선택 이유 |
|---|---|---|---|---|---|
| `mydocs/plans/task_178.md` 등 Task #178 산출물 | 작업 산출물 | 작업지시자·내부 작업자 | `mydocs/plans`, `mydocs/working`, `mydocs/report` | 공식 문서 루트 | 공개 제품 계약이 아니라 Issue별 계획·검증 기록이므로 `mydocs/`가 적합하다. |
| 제품 공식 문서 | 해당 없음 | 해당 없음 | 해당 없음 | `README.md` 또는 별도 공식 문서 루트 | 사용자 기능·API 계약이 바뀌지 않아 공식 문서 변경이 필요 없다. |

## 예상 변경 파일

신규:

- `mydocs/plans/task_178.md`
- `mydocs/plans/task_178_impl.md`
- `mydocs/working/task_178_stage1.md`
- `mydocs/working/task_178_stage2.md`
- `mydocs/working/task_178_stage3.md`
- `mydocs/report/task_178_report.md`

수정:

- `src/app/r/[roomCode]/m/[matchIndex]/match-read-only-screen.tsx`
- `tests/ui/detailed-score-ux.test.ts`

수정 후보:

- `src/app/r/[roomCode]/m/[matchIndex]/match-input-client.tsx`
- `src/app/r/[roomCode]/m/[matchIndex]/match-input-layout.tsx`
- `src/app/r/[roomCode]/m/[matchIndex]/match-read-only-model.ts`
- `tests/ui/room-access-ui.test.ts`
- `tests/ui/scoreboard-fullscreen.test.ts`
- `tests/domain/match/match-read-only-model.test.ts`
- `tests/match-serve-display.test.ts`

명시적 무변경:

- `src/app/r/[roomCode]/m/[matchIndex]/match-score-controls.tsx`

이번 task 산출물:

- `mydocs/plans/task_178.md`
- `mydocs/plans/task_178_impl.md`
- `mydocs/working/task_178_stage{N}.md`
- `mydocs/report/task_178_report.md`

## 잠정 단계

- **Stage 1 — 전용 점수판 UI 계약과 회귀 경계 고정**
  - `scoreboardActive` 진입, 공유 `MatchReadOnlyScreen`, 상태별 정보 원천, fullscreen·복귀·보기 접근 불변 계약을 기록한다.
  - 설치된 Next.js 16.2.10의 관련 App Router·Client Component·CSS·접근성 가이드를 확인하고 targeted baseline test를 실행한다.
- **Stage 2 — 통합 플립 점수판 화면 구현**
  - 전용 점수판을 `포인트 A | 세트 A | 세트 B | 포인트 B` 순서와 레퍼런스 카드 비율로 재구성하고 기존 실시간 point·serve·set display를 연결한다.
  - 입력 화면 control 무변경, toolbar 동작, 공통 보기·완료 fallback을 UI 테스트로 고정한다.
- **Stage 3 — 반응형·접근성·상태 통합 검증**
  - 대표 viewport·테마·zoom·keyboard와 점수·세트·좌우 교체·서브·fullscreen·완료 상태를 수동·자동 검증한다.
  - 승인 범위 안에서 발견된 최소 보정만 반영하고 전체 lint·test·build를 완료한다.
- **Stage 4 — 사용자 피드백 시각 보정**
  - 레퍼런스의 카드 배열·비율은 유지하면서 포인트·세트 카드를 기존 TTScore semantic 색감으로 복원한다.
  - 접힘선을 제거하고 현재 세트·경기 규칙·세트 이력의 크기·대비·여백을 높인 뒤 회귀 검증한다.
- **Stage 5 — 점수판 고정 비율과 주변 여백**
  - 가운데 점수판 surface를 `3:2` 고정 비율과 `72rem` 최대 폭으로 제한하고 가용 높이·너비에 맞춰 비례 축소한다.
  - 세로·가로·정사각형 화면에서 점수판 비율과 주변 여백을 시각 검증한다.

## 검증 계획

### 단계별 검증

- Stage 1
  - `node --env-file-if-exists=.env --test tests/domain/match/match-read-only-model.test.ts tests/domain/match/match-score-sync-model.test.ts tests/match-serve-display.test.ts tests/ui/detailed-score-ux.test.ts tests/ui/room-access-ui.test.ts tests/ui/scoreboard-fullscreen.test.ts`
  - `pnpm lint`
  - `git diff --check`
- Stage 2
  - `node --env-file-if-exists=.env --test tests/domain/match/match-read-only-model.test.ts tests/domain/match/match-score-sync-model.test.ts tests/match-serve-display.test.ts tests/ui/detailed-score-ux.test.ts tests/ui/room-access-ui.test.ts tests/ui/scoreboard-fullscreen.test.ts`
  - 점수 미입력·일반 진행·10:10 듀스·연장·세트 전환·좌우 교체·서브 교체·보기 접근·완료 fallback의 DOM 확인
  - `git diff --exit-code origin/main...HEAD -- ':(literal)src/app/r/[roomCode]/m/[matchIndex]/match-score-controls.tsx'`
  - `pnpm lint`
  - `git diff --check`
- Stage 3
  - `pnpm test`
  - `pnpm lint`
  - `pnpm build`
  - `git diff --check`
- Stage 4
  - Stage 2 targeted test 재실행
  - `pnpm test`
  - `pnpm lint`
  - `pnpm build`
  - 입력 점수 control 무변경과 `git diff --check` 확인
- Stage 5
  - Stage 2 targeted test 재실행
  - `pnpm test`
  - `pnpm lint`
  - `pnpm build`
  - 375×667, 568×320, 768×768, 1280×720에서 점수판의 3:2 비율과 주변 여백 확인
  - 입력 점수 control 무변경과 `git diff --check` 확인

### 통합 검증

- `점수판으로 전환` 후 카드가 `포인트 A | 세트 A | 세트 B | 포인트 B` 순서로 한 줄 배치되고, 작은 세트 카드 둘이 중앙에서 맞닿으며 큰 포인트 카드가 좌우 바깥에 놓인다.
- 각 세트 카드는 포인트 카드 폭의 약 55~62%, 높이의 약 60~70%를 넘지 않고, 숫자 크기도 포인트 숫자의 약 45~60%로 제한된다.
- 카드 면에는 숫자만 표시하며 포인트 카드와 세트 카드의 면적·숫자 크기로 역할이 구분된다. 색상은 기존 TTScore semantic 색감을 유지하고 선수명·서브·세트 이력은 원형 배치를 방해하지 않는다.
- 접힘선·회전축·고리·경첩·받침대·외장 케이스를 표현하지 않는다.
- 입력 복귀, fullscreen 진입·해제, 뒤로가기, 실시간 point·serve 갱신이 유지된다.
- 원래 입력 화면의 점수 직접 수정, keypad, ±1, 좌우·서브 교체, 다음 세트 control과 배치가 변경되지 않는다.
- 320×568, 375×667, 568×320, 768px, 1024px, 1280px과 200% 확대에서 핵심 정보와 toolbar가 잘리거나 겹치지 않는다.
- 점수판 surface는 모든 viewport에서 `3:2`를 유지하고, 화면과 비율이 다르면 가로 또는 세로 방향의 남는 공간이 주변 여백이 된다.
- light·dark·blue·mono에서 WCAG AA 대비, visible focus, 44×44px toolbar target과 논리적 tab order를 확인한다.
- 보기 접근·완료 경기의 기존 fallback과 #137 범위의 미수정 계약을 확인한다.
- Task #178 서버 포트는 `10178`로 고정하며 `pnpm dev -p 10178` 또는 `pnpm start -p 10178`로 확인한 뒤 서버 종료 결과를 기록한다. 포트가 점유 중이면 다른 포트로 전환하지 않는다.
- `git status --short`가 PR 준비 전 빈 출력이다.
- `git diff --check`가 경고 없이 통과한다.

## 리스크

- **작은 화면의 과밀화**: 현재 세트·누적 세트·세트별 결과의 반복을 줄이고 낮은 landscape에서는 경기 방식 같은 보조 계층을 축약한다.
- **레퍼런스 배열과 반응형 충돌**: 네 카드의 한 줄 순서와 비율은 유지하되 320px에서는 gap·padding·보조 rail을 축소하고, 실제 viewport에서 좌우 포인트와 중앙 세트 승수를 구분할 수 있는지 검증한다.
- **viewport에 따른 점수판 왜곡**: 크기 container의 너비·높이를 함께 기준으로 `3:2` surface를 산출하고 세로·가로·정사각형 screenshot에서 실제 bounding box 비율을 확인한다.
- **중앙 세트판 과대 표현**: 각 세트 카드의 폭·높이·숫자 비율 상한을 테스트와 수동 시각 검증에서 확인하고, 중앙 세트 영역이 포인트판과 동급 면적으로 커지지 않게 한다.
- **제품별 배열 차이**: JOOLA Result·Butterfly Mini·STIGA Court의 중앙 세트형 배열을 명시적 기준으로 삼고, 세트판이 바깥에 있는 다른 제품 유형을 혼합하지 않는다.
- **불필요한 실물 구조 혼입**: 접힘선·회전축·고리·경첩·받침대·케이스가 diff에 추가되지 않았는지 시각 검토한다.
- **공유 컴포넌트 파급**: `MatchReadOnlyScreen`의 입력 점수판·보기 접근·완료 경기 호출을 모두 테스트하고 access 분기와 score fallback은 변경하지 않는다.
- **#137 범위 혼입**: 진행 중 읽기 전용 point 선택 결함을 이번 task에서 수정하지 않고 현 상태를 회귀 기준으로 기록한다.
- **입력 화면 오수정**: `match-score-controls.tsx`를 명시적 무변경 파일로 두고 Stage 2 diff 검증에 포함한다.
- **상태 낭독 과잉**: 점수판 전체를 live region으로 만들지 않고 section label과 semantic text만 제공한다.
- **테마별 대비 저하**: raw 색상 대신 semantic token을 사용하고 light·dark·blue·mono 각각에서 숫자·서브·focus 대비를 확인한다.

## 승인 요청 사항

- 대상 화면을 원래 입력 화면이 아니라 `점수판으로 전환` 후 표시되는 전용 점수판으로 정정하는 범위
- 전용 점수판의 핵심 배치를 레퍼런스 이미지와 같은 `포인트 A | 세트 A | 세트 B | 포인트 B`로 고정하는 방향
- 각 세트 카드를 포인트 카드 폭의 약 55~62%, 높이의 약 60~70%, 숫자 크기의 약 45~60%로 제한하는 비율
- 실제 경기판의 카드 순서·비율만 재현하고 색상은 기존 TTScore 체계를 유지하며 접힘선·회전축·고리·경첩·받침대·케이스는 제외하는 경계
- 현재 포인트 > 세트 승수 > 선수명·서브 > 현재 세트·세트별 결과·경기 방식의 정보 위계
- 입력 화면의 `ScoreSide`, keypad, ±1, 좌우·서브 교체, 다음 세트 control을 변경하지 않는 경계
- 공유 `MatchReadOnlyScreen`의 시각 정합성은 유지하되 #137 결함, 도메인 규칙, 저장·Realtime 계약과 공식 문서를 제외하는 범위
- Stage 1~5의 산출물·검증 범위와 Task #178 고정 포트 `10178`

승인되면 `task_178_impl.md`에서 단계별 산출물, 검증 명령, 커밋 메시지를 구체화한다.
