# 수행계획서

GitHub Issue: [#120](https://github.com/kdm1jkm/ttscore/issues/120)

## 목적

경기방을 만들기 전 설정하는 /create 화면의 반응형 레이아웃과 정보 위계를 정돈한다. 경기 설정, 참가자 관리, 대진 설정, 경기 시작 액션이 같은 화면 안에서 일관된 간격·테두리·제목 수준으로 읽히도록 UI를 보완한다.

현재 대진 설정의 안내 문구가 실제 선택지 생성 조건과 다르므로, 사용자에게 표시되는 설명과 대진 선택 UI의 상태를 실제 동작에 맞게 정합화한다. 기존 설정 상태 관리와 경기 시작 시 서버 제출 계약은 유지한다.

## 배경

Issue #83에서 메인 화면의 방 이름 제출 이후를 미생성 설정 화면으로 분리했지만, 현재 /create 화면에는 레이아웃 수준과 반응형 배치가 영역별로 다르게 보이는 문제가 남아 있다. 관련 구현은 src/app/create/page.tsx와 src/app/create/create-room-setup.tsx에 집중되어 있으며, 기존 경기방 전용 입력·대진 선택 컴포넌트도 일부 재사용한다.

현재 화면은 참가자 수가 3명 이상이면 경기 순서를 선택할 수 있다고 안내하지만, 대진 변형 생성 결과상 3~4명은 선택지가 하나이고 5명부터 복수 선택지가 제공된다. 이 작업은 대진 알고리즘 자체를 바꾸지 않고 화면의 설명과 노출 상태를 실제 결과에 맞춘다.

이전 핵심 UI 정돈 작업인 Issue #50, 프런트엔드 구조·반응형 감사인 Issue #62, 미생성 설정 흐름인 Issue #83을 참고한다. 열린 중복 이슈는 확인되지 않았다.

## 범위

### 포함

- /create 화면의 반응형 레이아웃, 섹션 계층, 간격, 테두리, 입력·버튼 폭 정돈
- 경기 설정·참가자 관리·대진 설정·경기 시작 액션의 공통 시각 규칙 정리
- 320px, 375px, 768px, 1280px 폭에서의 overflow·겹침·잘림 보완
- 긴 참가자 이름, 참가자 수 증가, 핸디 활성화 상태의 참가자 표와 관리 버튼 배치
- 참가자 수에 따른 대진 선택지와 안내 문구의 정합성
- 관련 UI 계약·대진 상태 테스트의 추가 또는 보정
- 키보드 포커스, accessible name, disabled 상태 등 기존 접근성 계약 유지

### 제외

- 경기 시작 Server Action, 데이터 모델, 저장 구조, 방 코드 생성 로직
- 실제 대진 알고리즘의 경기 순서 생성 의미 변경
- 이미 생성된 /r/[roomCode] 경기방 운영·점수·공유 화면의 전면 개편
- 새 색상 체계, 외부 UI 라이브러리, 전역 디자인 시스템의 대규모 변경
- 토너먼트·예선 대진 같은 신규 경기 기능
- 제품 공식 문서의 생성·이동·수정

## 설계 방향

- 기존 TTScore 토큰과 공통 UI 컴포넌트인 Panel, SectionHeading, ChoiceGroup, Label, Input, Button을 우선 재사용하고, 전역 스타일 변경은 필요한 경우로 제한한다.
- 화면의 구조적 계층은 상위 섹션, 하위 입력 그룹, 보조 설명, 실행 액션 순서로 통일한다. 데스크톱의 다열 배치는 유지하되 모바일에서는 시각 순서와 DOM 순서가 일치하는 단일 흐름으로 접는다.
- 레이아웃 수정과 동작 수정의 경계를 분리한다. 참가자 상태, 설정 draft 구조, 경기 시작 form action은 유지하고 표시·배치·조건부 설명만 조정한다.
- 대진 알고리즘은 변경하지 않는다. 화면은 현재 scheduleOptions의 실제 결과를 기준으로 선택 가능 여부와 안내를 표현하며, 필요하면 그 조건을 검증하는 순수 테스트를 추가한다.
- 구현 전 현재 저장소의 Next.js 16 문서와 관련 컴포넌트 계약을 확인하고, Client Component 경계와 기존 import 경로를 보존한다.

## 문서 위치 판단

이번 task는 제품 공식 문서를 변경하지 않고 /create 화면 소스와 테스트, Hyper-Waterfall 작업 산출물만 다룬다. 따라서 공식 문서 루트에는 산출물을 만들지 않으며, 수행계획·구현계획·단계 보고·최종 보고는 기존 작업 산출물 위치를 사용한다.

| 파일 | 분류 | 대상 독자 | 선택 위치 | 대안 위치 | 선택 이유 |
|---|---|---|---|---|---|
| mydocs/plans/task_120.md | 작업 산출물 | 내부 작업자 | mydocs/plans/ | docs/ | 수행계획서 중앙 규칙에 따른 위치 |
| mydocs/plans/task_120_impl.md | 작업 산출물 | 내부 작업자 | mydocs/plans/ | docs/ | 구현계획서 중앙 규칙에 따른 위치 |
| mydocs/working/task_120_stage{N}.md | 작업 산출물 | 내부 작업자·리뷰어 | mydocs/working/ | docs/ | 단계별 완료 보고 위치 |
| mydocs/report/task_120_report.md | 작업 산출물 | 내부 작업자·리뷰어 | mydocs/report/ | docs/ | 최종 결과 보고 위치 |

## 예상 변경 파일

신규:

- mydocs/plans/task_120.md
- mydocs/plans/task_120_impl.md
- mydocs/working/task_120_stage{N}.md
- mydocs/report/task_120_report.md
- 대진 안내·설정 화면 검증에 필요한 tests 파일

수정:

- src/app/create/page.tsx
- src/app/create/create-room-setup.tsx
- 필요할 때 src/app/r/[roomCode]/_controls/room-schedule-picker.tsx
- 필요할 때 src/app/r/[roomCode]/_controls/use-room-schedule-variant.ts

이번 task 산출물:

- mydocs/plans/task_120.md
- mydocs/plans/task_120_impl.md
- mydocs/working/task_120_stage{N}.md
- mydocs/report/task_120_report.md

## 잠정 단계

- **Stage 1 — 현재 UI 구조와 대진 안내 계약 고정**
  - Next.js 문서, 현재 /create 컴포넌트, 공통 UI 토큰, 관련 테스트를 확인하고 레이아웃 문제와 scheduleOptions 조건을 구체화한다.
  - 참가자 수별 대진 선택지와 안내 문구의 테스트 기준, 목표 viewport별 수동 확인 항목을 고정한다.
- **Stage 2 — 설정 화면의 반응형 구조와 시각 계층 정돈**
  - /create 페이지와 설정 컴포넌트의 섹션 구조, grid collapse, spacing, border, width, action row를 수용 기준에 맞게 조정한다.
  - 긴 이름·핸디·참가자 표·모바일 폭에서 overflow와 조작 영역을 검증한다.
- **Stage 3 — 대진 안내 정합성과 UI 회귀 검증**
  - 실제 scheduleOptions 결과에 맞춰 안내 문구와 선택 UI를 조정하고 관련 자동 테스트를 보강한다.
  - 설정 draft, 참가자 관리, 경기 시작 제출, 접근성 상태가 회귀하지 않는지 확인한다.
- **Stage 4 — 통합 검증과 최종 정리**
  - 전체 lint·test·production build, diff 검증과 지정 viewport 수동 검증을 수행한다.
  - 단계 보고와 최종 보고에 수용 기준별 근거·검증 한계를 기록하고 PR 전 clean 상태를 확인한다.

## 검증 계획

### 단계별 검증

- Stage 1
  - Next.js 16 관련 로컬 문서와 기존 컴포넌트 계약 확인
  - 대진 변형 생성 결과 및 참가자 수별 선택지 테스트
  - git diff --check
- Stage 2
  - create 화면 관련 자동 테스트
  - 320px·375px·768px·1280px viewport 수동 확인
  - 긴 참가자 이름, 핸디 on/off, 참가자 0~6명 상태 확인
- Stage 3
  - 대진 안내·선택 UI와 create-room-flow 관련 테스트
  - 참가자 추가·삭제·이동·부수 변경·경기 시작 제출 회귀 확인
  - pnpm lint
- Stage 4
  - pnpm test
  - pnpm lint
  - pnpm build
  - git diff --check
  - git status --short

타스크 검증 서버를 실행할 경우 Issue #120의 계산 포트인 10120을 사용한다.

- pnpm dev -p 10120
- pnpm start -p 10120

개발·운영 서버를 사용한 뒤에는 해당 프로세스를 종료하고 종료 결과를 단계 보고서에 기록한다. 포트 10120이 점유되어 있으면 임의의 다른 포트로 바꾸지 않고 충돌을 확인한다.

### 통합 검증

- 지정 viewport에서 문서 전체 가로 overflow, 겹침, 잘린 주요 조작부가 없다.
- 대진 안내와 실제 선택지 노출 조건이 일치한다.
- 설정 상태와 제출 계약이 유지된다.
- 전체 자동 검증과 production build가 통과한다.
- PR 준비 전 git status --short가 빈 출력이고 git diff --check가 통과한다.

## 리스크

- **공통 컴포넌트 영향**: 대진 선택기나 입력 컴포넌트는 기존 /r/[roomCode] 화면에서도 사용될 수 있으므로, create 화면 전용 조정과 공통 조정의 범위를 분리하고 기존 경기방 테스트를 함께 확인한다.
- **반응형 조합 증가**: 참가자 수·핸디·긴 이름·viewport 조합이 많으므로 대표 상태를 고정해 수동 검증하고 자동 테스트로 핵심 계약을 보완한다.
- **안내 조건의 재발산**: 대진 알고리즘과 설명의 기준이 따로 유지되면 다시 어긋날 수 있으므로 실제 scheduleOptions 결과 또는 공유 가능한 순수 조건을 단일 검증 기준으로 삼는다.

## 승인 요청 사항

- Issue #120의 /create 화면 레이아웃·시각 계층·대진 안내 정합성 범위
- 대진 알고리즘과 경기방 운영 화면은 변경하지 않는 제외 범위
- 4단계 진행과 Issue #120 전용 검증 포트 10120
- 본 수행계획서 승인 후 구현계획서 작성과 Stage 1 진입

수행계획서 승인 후 mydocs/plans/task_120_impl.md에서 단계별 산출물, 검증 명령, 커밋 메시지를 구체화한다.
