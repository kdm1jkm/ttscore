# Task #196 수행계획서

GitHub Issue: [#196](https://github.com/kdm1jkm/ttscore/issues/196)

## 목적

LLM의 도움 없이 한 명의 사람이 저장소를 탐색해도 파일 경로와 이름만으로 소유 리소스, 실행 경계와 변경 책임을 예측할 수 있는 구조를 만든다. 접두사로만 구분된 평면 파일군을 리소스 중심 디렉터리로 재편하고, 서로 다른 변경 이유가 섞인 대형 모듈은 실제 책임 경계가 확인되는 경우에만 분리한다.

마지막 단계에서는 Tailwind CSS와 디자인 토큰을 직접 다루는 표현 계층과, 그 표현 계층의 명시적 API만 사용해 제품 의미·상태·상호작용을 구현하는 실제 UI 계층을 전면 분리한다. 구조와 표현 방식은 바꾸되 제품 기능, 경기 규칙, 저장 계약, 접근성, 반응형 동작과 시각적 결과는 유지한다.

## 배경

현재 `src/app`에는 라우트 예약 파일, 화면 전용 UI, 브라우저 상태, Server Action과 공용 Realtime 코드가 함께 놓여 있고, `src/domain`과 `src/server`에는 `room-*`, `competition-*`, `event-*`, `tournament-*` 접두사 파일군이 평면적으로 누적되어 있다. `src/lib`에도 특정 화면이나 제품 리소스가 소유해야 할 코드가 섞여 있다. 일부 핵심 파일은 500~1,500줄 규모이며 서로 다른 변경 이유를 한 파일에서 다룬다.

기존 공식 아키텍처 문서인 `docs/architecture.md`는 App Router 공존 배치, 계층별 의존 방향, 불필요한 `features/**`·`modules/**` 래퍼와 barrel export 금지를 이미 선택했다. 이 task는 그 원칙을 유지하면서 사람이 탐색하기 쉬운 리소스 계층과 UI 표현 경계를 구체화한다. 구현 전에 사용 중인 Next.js 16.2.10의 관련 가이드를 `node_modules/next/dist/docs/`에서 다시 확인한다.

## 범위

### 포함

- `src/domain`, `src/server`, `src/app/actions`의 접두사 파일군을 `room`, `match`, `competition`, `event` 중심 디렉터리로 재편
- 디렉터리 문맥과 중복되는 파일명 접두사 제거 및 모든 import·테스트 경로 갱신
- `src/lib`의 화면·제품 전용 코드를 실제 소유 계층으로 이동하고 범용 코드만 유지
- Room application service, Competition DSL compiler/application service, Room live model/document codec, Supabase resource store 등 대형 모듈의 책임 경계 검토 및 필요한 최소 분해
- App Router 예약 파일과 라우트 전용 코드의 공존 배치 정리
- 테스트를 소스 책임과 대응하는 위치로 이동하고 구조 경계 검증 갱신
- 공식 아키텍처 문서에 최종 디렉터리 책임, 파일 배치 순서와 UI 두 계층 규칙 반영
- 마지막 Stage 6에서 UI 전면 리팩터링
  - `src/components/ui/**`와 승인된 전역 스타일 위치만 Tailwind CSS utility와 디자인 토큰을 직접 사용
  - `src/components/ttscore/**`와 `src/app/**`의 실제 UI는 표현 primitive와 variant API만 사용
  - 상태·이벤트·도메인 의미·접근성 구조와 시각 표현 책임 분리
  - 직접 Tailwind 문자열, 인라인 스타일과 임의 CSS를 통한 계층 우회 방지
  - 기존 화면의 반응형 레이아웃, 테마, 접근성과 시각적 결과 확인

### 제외

- 신규 제품 기능, 경기 규칙 또는 사용자 흐름 추가
- DB schema, 저장 문서 형식, API·Realtime 프로토콜 변경
- 의도적인 시각 디자인 변경이나 브랜드 개편
- 사용처가 하나뿐인 코드를 예상 재사용만으로 공유 계층에 승격
- 구현이 하나뿐인 새 repository interface, factory, event bus 도입
- 단일 핵심 도메인을 다시 감싸는 포괄적 `features/**` 또는 `modules/**` 계층 도입
- 정리 목적의 barrel export와 새 스타일링 프레임워크·UI 의존성 추가
- 단계별 승인 없이 다음 구조 영역이나 최종 UI 단계로 진행

## 설계 방향

- 최상위 분류는 `app`, `components`, `domain`, `server`, `lib`의 기존 의존 방향을 유지하고, 그 안에서 사람이 먼저 찾는 제품 리소스(`room`, `match`, `competition`, `event`)를 디렉터리 축으로 사용한다.
- 한 라우트만 사용하는 컴포넌트, hook, 화면 모델과 브라우저 어댑터는 해당 라우트 가까이에 둔다. 실제로 여러 라우트가 공유하는 UI만 `src/components`에 둔다.
- `src/components/ui`는 Tailwind CSS를 직접 소유하는 표현 primitive 계층으로, `src/components/ttscore`는 primitive를 조합하는 공유 제품 의미 UI 계층으로 정의한다. 라우트 UI는 이 두 계층의 공개 props와 variant를 사용하고 Tailwind를 직접 작성하지 않는다.
- 정적·동적 UI를 이름뿐인 `static/`, `dynamic/` 폴더로 나누지 않는다. Server Component 조합, `*-client.tsx`, `*-view.tsx`, `use-*.ts`, `*-model.ts`처럼 실제 런타임과 책임이 드러나는 파일 경계를 사용한다.
- 대형 파일은 줄 수만으로 분해하지 않는다. 독립적으로 설명·검증할 수 있는 변경 이유가 둘 이상 확인될 때 기존 함수와 타입을 가장 가까운 소유 모듈로 이동한다. 단순 전달 계층은 만들지 않는다.
- 파일 이동 단계와 논리 분해 단계를 구분해 리뷰에서 동작 변경 여부를 추적할 수 있게 한다. 각 단계는 구조 경계 테스트와 관련 단위 테스트를 먼저 통과해야 한다.
- UI primitive는 실제 반복 사용처에서 필요한 API만 도입한다. 이미 설치된 `class-variance-authority`와 기존 Tailwind 도구를 사용하며 범용 `Box` 계층이나 미래용 variant를 미리 만들지 않는다.
- import/export 순환, client 값 그래프의 server 진입, `server-only` 표시와 UI Tailwind 소유권을 자동 검증한다.

## 문서 위치 판단

| 파일 | 분류 | 대상 독자 | 선택 위치 | 대안 위치 | 선택 이유 |
|---|---|---|---|---|---|
| `docs/architecture.md` | 공식 아키텍처 문서 | 기여자와 유지보수자 | `docs/architecture.md` | `mydocs/tech/task_196_*.md` | 저장소가 이미 공식 문서 루트로 `docs/`를 사용하고 해당 파일을 아키텍처 진실 원천으로 운영하므로 최종 구조 계약은 기존 문서에 반영한다. |
| `docs/testing.md` | 공식 테스트 문서 | 기여자와 유지보수자 | 필요할 때만 `docs/testing.md` 수정 | `mydocs/tech/task_196_*.md` | 테스트 위치나 실행 계약이 실제로 바뀌는 경우 기존 공식 테스트 문서를 함께 갱신한다. 단순 파일 이동만으로 설명이 바뀌지 않으면 수정하지 않는다. |
| `mydocs/plans/task_196.md` 및 후속 task 산출물 | 작업 산출물 | 작업지시자와 내부 작업자 | `mydocs/plans`, `mydocs/working`, `mydocs/report` | `docs/` | 특정 이슈의 계획·단계 결과·최종 보고는 공식 제품 문서가 아니라 Hyper-Waterfall 작업 기억이다. |

## 예상 변경 파일

신규:

- 리소스 계층 아래로 분해되는 `src/domain/**`, `src/server/**`, `src/app/**`, `src/components/ui/**` 모듈
- 소스 책임과 대응하도록 이동·분해되는 `tests/**`
- `mydocs/plans/task_196_impl.md`
- `mydocs/working/task_196_stage1.md` ~ `task_196_stage6.md`
- `mydocs/report/task_196_report.md`

수정:

- `docs/architecture.md`
- 필요 시 `docs/testing.md`
- `src/app/**`
- `src/components/**`
- `src/domain/**`
- `src/server/**`
- `src/lib/**`
- `tests/**`
- `package.json`의 테스트 명령은 파일 이동 후 기존 wrapper를 대체할 필요가 검증된 경우에만 수정

이번 task 산출물:

- `mydocs/plans/task_196.md`
- `mydocs/plans/task_196_impl.md`
- `mydocs/working/task_196_stage{N}.md`
- `mydocs/report/task_196_report.md`

## 잠정 단계

- **Stage 1 — 구조 계약과 이동 지도 확정**
  - 현재 import 그래프, 파일 소유권, 대형 모듈 책임과 테스트 대응 관계를 inventory로 확정
  - 공식 Next.js 가이드 확인, `docs/architecture.md`의 목표 디렉터리와 배치 규칙 갱신
  - 이후 이동을 방어할 아키텍처 테스트를 먼저 보강
- **Stage 2 — 순수 도메인과 범용 라이브러리 재편**
  - `room`, `match`, `competition`, `event` 디렉터리로 도메인 파일 이동
  - `src/lib`의 제품 전용 코드 소유권 이동과 관련 테스트 재배치
  - 경기 규칙과 저장 계약 불변 검증
- **Stage 3 — 서버와 Server Action 재편**
  - 서버 application service, store, projector, composition과 `src/app/actions`를 리소스별로 계층화
  - Supabase Room/Event/Competition store 및 Realtime 데이터 모듈의 책임 분리
  - 서버 전용 경계와 외부 동작 불변 검증
- **Stage 4 — 대형 비-UI 모듈 책임 분해**
  - Room application service, Competition DSL compiler/application service, Room document codec 등에서 독립 변경 이유가 확인된 부분만 최소 분해
  - 공개 계약, CAS 처리, codec 호환성과 DSL 결과 불변 검증
- **Stage 5 — 테스트 구조와 저장소 탐색성 정리**
  - 테스트를 소스 책임과 대응하도록 이동하고 불필요한 호환 wrapper는 실행기 대체가 검증된 경우에만 제거
  - 파일명, import 경로, 문서 예시와 구조 검증을 최종 목표 구조에 맞춤
  - UI 변경 전 비-UI 전체 회귀 검증
- **Stage 6 — Tailwind 표현 계층과 실제 UI 계층 전면 분리**
  - 홈, 생성, 행사, 대회, 경기방과 경기 입력 UI를 라우트 가까이 재배치하고 대형 UI를 상태·의미·표현 책임으로 분해
  - Tailwind CSS 직접 사용을 `src/components/ui/**`와 승인된 전역 스타일 위치로 한정
  - `src/components/ttscore/**`와 `src/app/**`를 primitive API 기반 실제 UI로 전환
  - 아키텍처 검사와 데스크톱·모바일·테마별 시각 검증으로 계층 준수와 결과 보존 확인

## 검증 계획

### 단계별 검증

- Stage 1
  - `node --env-file-if-exists=.env --test tests/architecture/architecture-boundaries.test.ts`
  - 구조 inventory와 `docs/architecture.md`의 경로·책임 대응 수동 검토
- Stage 2
  - 이동한 domain/lib 관련 단위 테스트
  - `node --env-file-if-exists=.env --test tests/architecture/architecture-boundaries.test.ts`
  - `pnpm lint`
- Stage 3
  - Room/Event/Competition application service와 Supabase 관련 단위·통합 경계 테스트
  - `server-only`, client/server 의존 방향과 import 순환 검사
  - `pnpm lint`
- Stage 4
  - 분해 대상별 기존 회귀 테스트
  - codec 이전 버전 호환, CAS mutation, DSL compile 결과의 targeted 검증
  - `pnpm test`
- Stage 5
  - `pnpm test`
  - `pnpm test:coverage`
  - 테스트 검색·실행 명령과 호환 wrapper 필요성 확인
- Stage 6
  - UI 계층 밖 Tailwind utility·직접 스타일 사용 금지 아키텍처 테스트
  - Client Component 진입점과 client 값 그래프 검사
  - `pnpm lint`
  - `pnpm test`
  - 주요 화면의 데스크톱·모바일·테마별 수동 시각 확인
  - Next.js 검증 서버는 Issue #196 전용 포트 `10196`에서 `pnpm dev -p 10196` 또는 `pnpm start -p 10196`로 실행하고 HTTP 응답과 종료를 기록

### 통합 검증

- `pnpm verify`가 통과한다.
- `node --env-file-if-exists=.env --test tests/architecture/architecture-boundaries.test.ts`가 통과한다.
- `src/app/**`와 `src/components/ttscore/**`에 Tailwind utility 문자열, 인라인 스타일과 임의 CSS 우회가 남지 않는다.
- 주요 기능, 라우팅, 접근성, 반응형 레이아웃, 테마와 시각적 결과가 기존과 동등하다.
- 검증 서버 포트 `10196`의 HTTP 응답을 확인하고 서버를 종료해 실행 상태로 남기지 않는다.
- `git status --short`가 PR 준비 전 빈 출력이다.
- `git diff --check`가 경고 없이 통과한다.

## 리스크

- **대규모 이동으로 인한 리뷰 불가**: 기계적 파일 이동과 논리 분해를 다른 Stage로 나누고 단계별 diff와 targeted 테스트로 추적한다.
- **명칭 변경에 따른 도메인 의미 손실**: 기존 제품 용어와 공식 문서를 기준으로 `room`, `match`, `competition`, `event` 소유권을 정하고 애매한 파일은 이동 지도 승인 전 변경하지 않는다.
- **Client/Server 경계 훼손**: 기존 client entry point 목록, import graph와 `server-only` 검사를 단계마다 실행한다.
- **UI primitive 과잉 추상화**: 실제 반복 사용과 시각 variant가 확인된 API만 만들고 단일 사용 wrapper와 범용 container는 만들지 않는다.
- **시각적 회귀**: UI 변환을 마지막 독립 단계로 두고 기존 UI 테스트와 데스크톱·모바일·테마별 수동 비교를 함께 수행한다.
- **Tailwind 문자열 검사의 오탐·누락**: 단순 grep만 진실 원천으로 삼지 않고 TypeScript AST 기반 class/style 검사와 허용 위치 목록을 최소화한다.
- **테스트 경로 변경으로 인한 실행 누락**: 파일 이동 전후 테스트 목록과 실행 개수를 비교하고 wrapper 제거는 대체 실행 명령이 동일 범위를 수집하는지 확인한 뒤 수행한다.

## 승인 요청 사항

- 리소스 중심 디렉터리와 기존 최상위 계층을 함께 사용하는 설계 방향
- 파일 이동과 논리 분해를 분리한 6단계 순서
- UI 전면 리팩터링을 마지막 Stage 6으로 고정하고 Tailwind 직접 사용을 표현 계층으로 한정하는 규칙
- 공식 아키텍처 문서는 기존 `docs/architecture.md`를 갱신하고 task별 판단·결과는 `mydocs/`에 남기는 문서 위치
- 기능·저장 계약·의도적 시각 디자인 변경과 새 스타일링 의존성을 제외하는 범위

승인되면 `task_196_impl.md`에서 단계별 산출물, 검증 명령, 커밋 메시지를 구체화한다.
