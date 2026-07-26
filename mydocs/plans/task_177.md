# Task #177 수행계획서 — 데스크톱 현황 테이블 주변 여백 개선

GitHub Issue: [#177](https://github.com/kdm1jkm/ttscore/issues/177)

## 목적

데스크톱 경기방 현황 화면에서 테이블 주변에 넓고 단조롭게 남는 흰 여백을 의도적인 화면 구성으로 바꾼다. 현황 테이블의 정보 밀도와 읽기 흐름은 유지하면서, 컨테이너 폭·내부 여백·배경 또는 보조 표면을 조정해 큰 화면에서도 테이블이 화면에 놓인 이유가 분명하게 보이도록 한다.

기존 테이블의 가독성, 내부 가로 스크롤, sticky 선수 열, 정렬과 결과 진입 기능은 보존하고 태블릿·모바일 레이아웃을 회귀시키지 않는다.

## 배경

Task #174에서 현황 matrix와 모바일 집계표에 radius·border·surface를 적용하고 sticky 경계를 정돈했지만, 일반 데스크톱 폭에서는 표 자체의 너비보다 상위 화면 폭이 더 커 테이블 바깥이 단조로운 페이지 배경으로 남는다. 이번 task는 이미 정돈된 표 내부를 다시 설계하지 않고 상위 현황 영역의 공간 배분과 표면 관계를 보완한다.

참고 기준은 GitHub Issue #177, `mydocs/working/task_174_stage3.md`, 현재 `RoomTabContent`·`RoundRobinMatrix`·`RoundRobinSummary` 구성, 프로젝트의 기존 semantic design token과 `ui-styling` 스킬의 mobile-first·접근성 원칙이다.

## 범위

### 포함

- 데스크톱 현황 영역의 컨테이너 폭, 여백, 배경 또는 보조 표면 구성 개선
- 960px 집계 열 전환 경계와 주요 태블릿·데스크톱 폭에 맞춘 반응형 경계 조정
- 기존 design token을 사용한 light·dark·blue·mono theme 호환성 유지
- 대표 데스크톱·태블릿·모바일 뷰포트에서 현황 화면의 시각 밀도, 내부 스크롤, page overflow 검증
- 관련 UI 회귀 테스트와 전체 lint·test·build 검증

### 제외

- 모바일 테이블 최소 너비, 열 너비 또는 가로 스크롤 결함 수정
- 테이블 셀, 헤더, sticky 열, 집계 열과 순위 표현의 재설계
- 경기 데이터, 순위 계산, 정렬, 점수 입력, Realtime 동작 변경
- 세부 점수 입력 화면과 점수판 재설계
- 새 설명 문구, 범례, 장식용 정보 카드 추가

## 설계 방향

- mobile-first 구조를 유지하고 데스크톱 강화는 현재 집계 열 전환점인 960px 이상에 제한한다. 960px 미만의 matrix·요약표 구성과 모바일 내부 스크롤 계약은 기본적으로 보존한다.
- 현재 `Shell`의 최대 폭과 matrix의 참가자 수 기반 comfort/minimum 폭 계산을 유지한다. 표를 억지로 늘리는 대신 상위 현황 영역의 padding·보조 표면·경계·배경 대비로 남는 공간을 의도적으로 구성한다.
- 페이지 배경, card, muted, border 등 기존 semantic token만 사용해 모든 기존 theme에서 대비가 유지되도록 한다. 새 전역 색상 token은 추가하지 않는다.
- table semantic, DOM 정보 순서, 결과 링크 hit area와 focus-visible, sticky 열, 내부 `overflow-x-auto`를 보존한다. 장식 요소가 필요하면 상호작용과 스크린 리더 흐름을 방해하지 않는 CSS 표현으로 제한한다.
- Task #174에서 정돈한 표 자체의 radius·border·shadow는 기준선으로 유지하고, 중복 테두리나 과도한 card 중첩이 생기지 않도록 상위 surface와 역할을 분리한다.

## 문서 위치 판단

제품·사용자·기여자·외부 통합·API·아키텍처·로드맵 공식 문서는 변경하지 않는다. 이번 변경은 기존 UI 구현의 시각 구성 보완이며, 계획·단계 결과·최종 결과만 Hyper-Waterfall 작업 산출물 위치에 기록한다.

| 파일 | 분류 | 대상 독자 | 선택 위치 | 대안 위치 | 선택 이유 |
|---|---|---|---|---|---|
| Task #177 계획·단계·결과 문서 | 작업 산출물 | 작업지시자·내부 작업자 | `mydocs/plans/`, `mydocs/working/`, `mydocs/report/` | 공식 문서 루트 | 제품 사용 계약이 아니라 이번 UI 변경의 승인·검증 기록이다. |
| 공식 제품 문서 | 해당 없음 | 해당 없음 | 변경 없음 | `docs/` | 사용자 동작이나 외부 계약이 바뀌지 않는다. |

## 예상 변경 파일

신규:

- 필요 시 `tests/ui/room-status-layout.test.ts`

수정:

- `src/app/r/[roomCode]/_room/room-view-sections.tsx`
- 필요 시 `src/app/r/[roomCode]/_matrix/room-matrix.tsx`
- 필요 시 `src/app/r/[roomCode]/_matrix/room-matrix-summary.tsx`
- 필요 시 `src/app/globals.css`
- 기존 테스트에 계약을 추가하는 경우 `tests/ui/room-access-ui.test.ts`

이번 task 산출물:

- `mydocs/plans/task_177.md`
- `mydocs/plans/task_177_impl.md`
- `mydocs/working/task_177_stage1.md`
- `mydocs/working/task_177_stage2.md`
- `mydocs/working/task_177_stage3.md`
- `mydocs/report/task_177_report.md`

## 잠정 단계

- **Stage 1 — 현황 레이아웃 계약과 기준선 고정**
  - 현재 참가자 수별 table 폭, 960px 반응형 경계, 내부 scroll·page overflow·theme 대비의 보존 계약을 구체화한다.
  - 관련 UI 테스트를 보강하고 구현 전 targeted 기준선을 확인한다.
- **Stage 2 — 데스크톱 현황 surface와 여백 구현**
  - 상위 현황 영역의 컨테이너·padding·배경 또는 보조 표면을 구현하고 필요한 최소 범위에서 matrix wrapper를 조정한다.
  - 태블릿·모바일 기본 구조와 table semantic·상호작용 계약을 보존한다.
- **Stage 3 — 반응형 시각 검증과 통합 회귀 확인**
  - 실제 브라우저에서 768px, 959px, 960px, 1024px, 1280px, 1440px 및 모바일 대표 폭을 비교한다.
  - light 기준 시각 밀도와 기존 theme token 계약, 내부 스크롤·sticky·page overflow를 확인하고 전체 자동 검증을 완료한다.

## 검증 계획

### 단계별 검증

- Stage 1
  - `node --env-file-if-exists=.env --test tests/ui/room-access-ui.test.ts tests/domain/room/room-matrix-view-data.test.ts`
  - 참가자 수별 matrix comfort/minimum 폭과 960px 전환 계약 수동 검토
- Stage 2
  - Task #177 관련 UI targeted test
  - `pnpm lint`
  - `git diff --check`
- Stage 3
  - `pnpm test`
  - `pnpm build`
  - Task 포트 `10177`에서 대표 뷰포트 브라우저 검증
  - 개발 서버 사용 시 `pnpm dev -p 10177`, 운영 서버 사용 시 `pnpm start -p 10177`로 실행하고 검증 후 서버와 로컬 자원을 종료한다.

### 통합 검증

- 1024px·1280px·1440px에서 표 주변이 방치된 흰 공간처럼 보이지 않고 상위 surface와 표의 위계가 명확하다.
- 768px, 959px, 960px 경계에서 레이아웃이 갑자기 좁아지거나 중복 surface·과도한 padding이 생기지 않는다.
- 대표 모바일 폭에서 현재 matrix·요약표의 내부 가로 스크롤과 page overflow 계약이 유지된다.
- table semantic, sticky 선수 열, 정렬, 결과 링크와 읽기 전용 상태가 유지된다.
- 기존 theme semantic token과 focus-visible 대비를 유지한다.
- `pnpm lint`, `pnpm test`, `pnpm build`, `git diff --check`가 모두 통과한다.
- `git status --short`가 PR 준비 전 빈 출력이다.

## 리스크

- **중첩 surface 과잉**: 이미 card surface인 matrix에 상위 card를 추가하면 테두리와 그림자가 중복될 수 있다. 상위 영역은 보조 표면, 내부 표는 데이터 surface라는 역할 차이를 두고 시각 강도를 낮춘다.
- **960px 경계 회귀**: 같은 지점에서 집계 열과 데스크톱 surface가 함께 전환되면 폭이 급변할 수 있다. 959px·960px·1024px을 연속 검증하고 필요하면 surface 전환점만 분리한다.
- **내부 스크롤과 page overflow 혼동**: 참가자가 많을 때 table 내부 스크롤은 정상 동작이다. 문서 전체 가로 overflow와 matrix wrapper 내부 overflow를 별도로 측정한다.
- **theme 대비 저하**: 반투명 muted 배경이나 border가 dark·mono theme에서 약해질 수 있다. 새 색상값 없이 semantic token 조합을 사용하고 theme별 source·시각 계약을 확인한다.

## 승인 요청 사항

- 960px 이상에서 상위 현황 surface와 의도적인 여백을 강화하고, 표 자체 폭 계산과 960px 미만 구조는 보존하는 설계 방향
- 데이터·순위·정렬·점수 입력과 모바일 너비 결함을 범위에서 제외하는 판단
- 3단계 진행과 예상 변경 파일·검증 계획

승인되면 `task_177_impl.md`에서 단계별 산출물, 검증 명령, 브라우저 fixture와 커밋 메시지를 구체화한다.
