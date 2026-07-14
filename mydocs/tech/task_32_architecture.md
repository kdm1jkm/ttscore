# Task #32 Next.js 아키텍처 구조 조사

## 조사 배경

TTScore의 화면, 도메인 규칙, 서버 애플리케이션 처리와 데이터 접근 책임을 현재 Next.js 버전에 맞게 구분해야 한다. 기존 구조에는 `src/app`, `src/components`, `src/lib`, `src/server` 경계가 있으므로 새 아키텍처를 전면 도입하기보다 실제 import 관계를 기준으로 유지할 경계와 보정할 경계를 결정한다.

## 조사 질문

- Next.js 16.2.10이 강제하거나 권장하는 코드 배치와 서버·클라이언트 경계는 무엇인가?
- 참고 저장소의 패턴 중 TTScore 규모와 현재 구조에 맞는 부분은 무엇인가?
- 현재 코드의 역방향 의존, 클라이언트의 서버 코드 접근과 순환 참조는 어디에 있는가?
- 최소 이동으로 화면, 도메인과 데이터 접근 책임을 코드 구조에 어떻게 반영할 수 있는가?

## 조사 대상

| 대상 | 이유 | 위치 |
|---|---|---|
| Next.js 16.2.10 Project Structure | App Router 파일 배치와 공존 배치 규칙 확인 | `node_modules/next/dist/docs/01-app/01-getting-started/02-project-structure.md` |
| Next.js 16.2.10 Server and Client Components | `use client` 모듈 그래프와 서버 전용 코드 경계 확인 | `node_modules/next/dist/docs/01-app/01-getting-started/05-server-and-client-components.md` |
| Next.js 16.2.10 Data Security | DAL, 최소 DTO와 `server-only` 권장 확인 | `node_modules/next/dist/docs/01-app/02-guides/data-security.md` |
| Next.js 16.2.10 Server Actions | Server Action을 외부 입력 경계로 다루는 기준 확인 | `node_modules/next/dist/docs/01-app/02-guides/server-actions.md` |
| 아키텍처 패턴 참고 저장소 | Colocated, Feature-Based, Layered, Clean Architecture와 Modular Monolith 비교 | [기준 커밋 `3899cefb`](https://github.com/AmiirRahimi/architecture-patterns-collection/tree/3899cefb08e65d5a0a70bfa9da95ce7d5b7bbb19) |
| TTScore 소스와 테스트 | 실제 책임, import 방향과 순환 참조 분석 | `src/**`, `tests/**` |

## 발견 내용

### Next.js가 정하는 경계

- Next.js는 `app` 내부 또는 외부 중 특정 프로젝트 구조를 강제하지 않는다. 한 전략을 선택해 일관되게 적용하는 것이 핵심이다.
- 라우트 세그먼트 안의 일반 파일은 `page` 또는 `route`가 아니면 공개 라우트가 되지 않으므로, 현재처럼 화면 전용 파일을 `src/app/r/[roomCode]`에 공존 배치해도 안전하다.
- `use client`는 파일 하나가 아니라 해당 파일이 값으로 import하는 전체 모듈 그래프의 클라이언트 경계다. 따라서 클라이언트가 사용하는 순수 규칙은 서버 전용 폴더에 두지 않는 편이 책임과 번들 경계를 함께 설명하기 쉽다.
- 서버 전용 데이터 접근 모듈은 `server-only`로 보호하고, Server Action은 입력 검증 후 DAL과 애플리케이션 처리를 호출하는 얇은 경계로 유지하는 것이 권장된다.
- TTScore의 `db.ts`, `realtime.ts`는 이미 `server-only`를 사용하고 `RoomDocumentStore` 인터페이스를 통해 저장 구현을 주입한다. 이 구조는 유지할 가치가 있다.

### 참고 패턴의 적용성

참고 저장소는 실행 가능한 단일 앱이 아니라 학습용 예제 모음이라고 명시한다. 패턴별 폴더를 복사하지 않고 다음처럼 필요한 원칙만 선택한다.

| 후보 | 적용 판단 | 이유 |
|---|---|---|
| Colocated Structure | 부분 채택 | `src/app`의 라우트 전용 화면 파일 공존 배치가 현재 Next.js 규칙과 코드 지역성에 맞음 |
| Layered Architecture | 핵심 채택 | 화면, 순수 도메인, 서버 처리와 데이터 접근의 책임을 가장 적은 새 경계로 설명 가능 |
| Clean Architecture | 기존 부분만 유지 | 이미 존재하는 `RoomDocumentStore` 포트와 주입은 유지하지만 추가 repository/interface/factory는 현재 규모에 불필요 |
| Feature-Based | 보류 | 핵심 제품 도메인이 경기방 하나에 집중되어 있어 `features/**`로 전면 이동하면 중복 계층과 import churn만 증가 |
| Modular Monolith | 제외 | 독립 배포나 여러 팀 소유 모듈이 없고 이벤트 버스·모듈 공개 API가 필요하지 않음 |

### 현재 의존 그래프

TypeScript AST로 `src`의 133개 `.ts`·`.tsx` 파일과 로컬 import/export를 분석했다.

- 영역 간 import 수에는 type-only import가 포함된다.
  - `app -> app`: 157
  - `app -> components`: 33
  - `app -> lib`: 38
  - `app -> server`: 73
  - `components -> lib`: 9
  - `server -> lib`: 9
  - `server -> app/components`: 0
  - `lib -> app/components/server`: 0
- 값 import/export만 계산하면 실행 시 순환 참조는 0건이다.
- type-only까지 포함하면 다음 2개 순환이 있다.
  - `room-types.ts -> room-handicap.ts -> room-types.ts`
  - `room-application-service.ts -> room-snapshot-projector.ts -> room-application-service.ts`
- `use server` 모듈을 컴파일러 경계로 멈추고 7개 `use client` 진입점의 값 의존을 추적하면 다음 6개 `src/server` 모듈이 클라이언트 그래프에 포함된다.
  - `room-handicap.ts`
  - `room-scoring.ts`
  - `room-standings.ts`
  - `tournament-rules.ts`
  - `tournament-scoring.ts`
  - `tournament.ts`
- 이 6개는 서버 I/O가 없는 순수 경기 규칙이다. 실행 위험보다 `server`라는 위치와 실제 사용 환경이 불일치하는 구조 문제가 핵심이다.
- Supabase 접근은 `db.ts`, `rate-limit.ts`, `realtime.ts`에 나뉘어 있지만 모두 `src/server` 루트에 있어 애플리케이션 처리와 데이터 접근 경계가 폴더 구조에 드러나지 않는다.

## 결정

### 선정 패턴

TTScore에는 **Next.js 공존 배치형 실용 계층 구조**를 적용한다. 참고 저장소의 Colocated와 Layered 원칙을 조합하고, 기존 포트 외의 Clean Architecture 추상화는 만들지 않는다.

| 위치 | 책임 |
|---|---|
| `src/app/**` | App Router 예약 파일, Server Action, 라우트 전용 화면·상태·어댑터 공존 배치 |
| `src/components/**` | 여러 라우트가 공유하는 UI 구성 요소 |
| `src/domain/**` | React, Next.js, Supabase와 Node 서버 API에 의존하지 않는 경기방·대회 순수 규칙과 공유 계약 |
| `src/lib/**` | 도메인에 한정되지 않는 클라이언트 안전 공용 유틸리티 |
| `src/server/**` | 서버 애플리케이션 서비스, 포트, 조합과 요청 전용 처리 |
| `src/server/data/**` | Supabase 저장, Realtime과 요청 제한 데이터 접근 구현 |

### 의존 방향

- `domain -> lib`만 허용하며 `app`, `components`, `server`를 참조하지 않는다.
- `lib`는 `app`, `components`, `domain`, `server`를 참조하지 않는다.
- `components`는 `domain`, `lib`, 다른 `components`만 참조한다.
- `server`는 `domain`, `lib`와 서버 내부 포트를 사용한다. `app`, `components`를 참조하지 않는다.
- `server/data`는 기존 서버 포트와 `domain` 계약을 구현하며 Supabase와 `next/headers` 같은 서버 API를 캡슐화한다.
- Server Component와 `use server` 모듈은 `server`를 호출할 수 있다. `use client` 모듈의 값 그래프는 `use server` 경계를 제외하고 `server`에 진입하지 않는다.
- 로컬 import/export 순환은 type-only를 포함해 허용하지 않는다.

### 기존 순환 제거

- `HandicapFormula`, `HandicapSettings` 소유권을 `room-types.ts`로 옮기고 `room-handicap.ts`가 이를 import하게 해 첫 type-only 순환을 제거한다.
- `LoadedRoom` 타입을 `room-snapshot-projector.ts`가 소유하게 하고 `room-application-service.ts`가 함께 import하게 해 두 번째 type-only 순환을 제거한다.

### Realtime 계약 분리

클라이언트가 `src/server/data/realtime.ts`에서 타입을 가져오지 않도록 `RoomScoreChangedEvent`, `RoomDocumentChangedEvent`를 새 `src/domain/room-events.ts`에 둔다. Supabase Realtime 구현과 브라우저 구독 어댑터가 이 공유 계약을 각각 사용한다.

## Stage 2 정확한 변경 목록

### 이동: 순수 도메인

다음 파일은 내용과 공개 함수 계약을 유지하며 `src/domain/`의 같은 파일명으로 이동한다.

```text
src/lib/room-rules.ts
src/server/room-document.ts
src/server/room-handicap.ts
src/server/room-match-draft-decision.ts
src/server/room-match-draft-snapshot.ts
src/server/room-member-order.ts
src/server/room-messages.ts
src/server/room-model.ts
src/server/room-scoring.ts
src/server/room-standings.ts
src/server/room-types.ts
src/server/tournament.ts
src/server/tournament-result-validation.ts
src/server/tournament-round-robin-order.ts
src/server/tournament-round-robin.ts
src/server/tournament-rules.ts
src/server/tournament-scoring.ts
src/server/tournament-set-window.ts
src/server/tournament-standings.ts
src/server/tournament-types.ts
```

### 이동: 데이터 접근

```text
src/server/db.ts -> src/server/data/supabase.ts
src/server/rate-limit.ts -> src/server/data/rate-limit.ts
src/server/rate-limit-key.ts -> src/server/data/rate-limit-key.ts
src/server/realtime.ts -> src/server/data/realtime.ts
```

- 이동한 `rate-limit.ts`에는 `import "server-only"`를 추가한다.
- 이동한 데이터 접근 모듈의 내부 import를 새 경로에 맞춘다.

### 신규

```text
src/domain/room-events.ts
tests/architecture-boundaries.test.ts
mydocs/working/task_32_stage2.md
```

### 수정: 이동 대상 밖 직접 소비자

아래 70개 파일은 공개 함수 호출이나 동작을 바꾸지 않고 import 경로, 공유 타입 소유권 또는 기존 두 type-only 순환만 정리한다.

```text
src/app/actions/room-action-mutators.ts
src/app/actions/room-form.ts
src/app/actions/room-match-input.ts
src/app/actions/room-rate-limits.ts
src/app/actions/rooms.ts
src/app/handicap-formula-picker.tsx
src/app/r/[roomCode]/m/[matchIndex]/match-display-side.ts
src/app/r/[roomCode]/m/[matchIndex]/match-input-client.tsx
src/app/r/[roomCode]/m/[matchIndex]/match-input-draft.ts
src/app/r/[roomCode]/m/[matchIndex]/match-input-sets-model.ts
src/app/r/[roomCode]/m/[matchIndex]/match-input-validation.ts
src/app/r/[roomCode]/m/[matchIndex]/match-read-only-screen.tsx
src/app/r/[roomCode]/m/[matchIndex]/match-score-port.ts
src/app/r/[roomCode]/m/[matchIndex]/use-match-input-sets.ts
src/app/r/[roomCode]/m/[matchIndex]/winner-only-match-input.tsx
src/app/r/[roomCode]/match-set-editing.ts
src/app/r/[roomCode]/room-add-member-form.tsx
src/app/r/[roomCode]/room-aggregate-ranking.ts
src/app/r/[roomCode]/room-client.tsx
src/app/r/[roomCode]/room-controls.tsx
src/app/r/[roomCode]/room-live-model.ts
src/app/r/[roomCode]/room-live-store.ts
src/app/r/[roomCode]/room-match-display.ts
src/app/r/[roomCode]/room-match-format-control.tsx
src/app/r/[roomCode]/room-match-row.tsx
src/app/r/[roomCode]/room-match-set-editor.tsx
src/app/r/[roomCode]/room-match-set-mini-cards.tsx
src/app/r/[roomCode]/room-match-summary.ts
src/app/r/[roomCode]/room-match-table.tsx
src/app/r/[roomCode]/room-match-utils.ts
src/app/r/[roomCode]/room-matches.tsx
src/app/r/[roomCode]/room-matrix-aggregates.ts
src/app/r/[roomCode]/room-matrix-cell-display.ts
src/app/r/[roomCode]/room-matrix-cell.tsx
src/app/r/[roomCode]/room-matrix-summary.tsx
src/app/r/[roomCode]/room-matrix-view-data.ts
src/app/r/[roomCode]/room-matrix.tsx
src/app/r/[roomCode]/room-participants-control.tsx
src/app/r/[roomCode]/room-realtime-port.ts
src/app/r/[roomCode]/room-run-controls.tsx
src/app/r/[roomCode]/room-schedule-picker.tsx
src/app/r/[roomCode]/room-view-sections.tsx
src/app/r/[roomCode]/supabase-room-realtime.ts
src/app/r/[roomCode]/use-match-set-editor.ts
src/app/r/[roomCode]/use-room-schedule-variant.ts
src/server/room-application-service.ts
src/server/room-mutation-publisher.ts
src/server/room-snapshot-projector.ts
src/server/rooms.ts
tests/match-input-draft.test.ts
tests/match-input-sets-model.test.ts
tests/match-set-editing.test.ts
tests/rate-limit.test.ts
tests/room-application-service.test.ts
tests/room-handicap.test.ts
tests/room-match-display.test.ts
tests/room-match-draft-decision.test.ts
tests/room-match-draft-snapshot.test.ts
tests/room-match-input.test.ts
tests/room-matrix-aggregates.test.ts
tests/room-matrix-cell-display.test.ts
tests/room-matrix-view-data.test.ts
tests/room-member-order.test.ts
tests/room-messages.test.ts
tests/room-model.test.ts
tests/room-rules.test.ts
tests/room-scoring.test.ts
tests/room-standings.test.ts
tests/tournament.test.ts
tests/winner-only-sets.test.ts
```

### 경계 테스트

기존 devDependency인 TypeScript의 AST와 Node.js 표준 라이브러리만 사용한다.

- type-only를 포함한 로컬 import/export 순환이 없는지 검사한다.
- `domain`, `lib`, `components`, `server`의 금지 방향을 검사한다.
- `use server`를 컴파일러 경계로 취급하고 `use client` 값 그래프가 `server`에 진입하지 않는지 검사한다.
- Supabase 또는 `next/headers`를 import하는 `server/data` 모듈이 `server-only`로 표시되는지 검사한다.

## 비결정 / 보류

- `features/**`, `modules/**`, repository 구현별 인터페이스, event bus와 barrel export는 만들지 않는다.
- route group이나 private folder는 현재 URL·layout 요구가 없으므로 도입하지 않는다.
- UI 컴포넌트를 `src/app` 밖으로 일괄 이동하지 않는다. 라우트 전용 코드는 현재 공존 배치를 유지한다.
- Supabase 스키마, 저장 문서 계약, 공개 함수 이름과 사용자 동작은 변경하지 않는다.
- 새 패키지를 추가하지 않는다.

## 적용 영향

- Stage 2는 위 이동·신규·수정 목록으로만 제한한다. 목록 밖 제품 파일이 필요하면 구현계획서를 갱신하고 승인받는다.
- 대량 변경의 대부분은 import 경로 치환이며, 함수 본문 변경은 두 type-only 순환 제거와 `server-only` 표시에 한정한다.
- Stage 3 공식 문서는 이 문서의 결정만 압축해 새 파일 배치 기준과 실제 경로 예시를 제공한다.

## 참고 링크

- [Next.js Project Structure](https://nextjs.org/docs/app/getting-started/project-structure)
- [Next.js Server and Client Components](https://nextjs.org/docs/app/getting-started/server-and-client-components)
- [Next.js Data Security](https://nextjs.org/docs/app/guides/data-security)
- [참고 저장소 README](https://github.com/AmiirRahimi/architecture-patterns-collection/blob/3899cefb08e65d5a0a70bfa9da95ce7d5b7bbb19/README.md)
- [Colocated Structure](https://github.com/AmiirRahimi/architecture-patterns-collection/blob/3899cefb08e65d5a0a70bfa9da95ce7d5b7bbb19/colocated-structure/README.md)
- [Layered Architecture](https://github.com/AmiirRahimi/architecture-patterns-collection/blob/3899cefb08e65d5a0a70bfa9da95ce7d5b7bbb19/layered-architecture/README.md)
- [Clean Architecture](https://github.com/AmiirRahimi/architecture-patterns-collection/blob/3899cefb08e65d5a0a70bfa9da95ce7d5b7bbb19/clean-architecture/README.md)
