# Task #78 구현계획서 — 공유 링크의 현재 접속 origin 적용

수행계획서: [`task_78.md`](task_78.md)
GitHub Issue: [#78](https://github.com/kdm1jkm/ttscore/issues/78)

## 단계 개요

| Stage | 제목 | 주요 산출 | 검증 |
|---|---|---|---|
| 1 | 현재 origin URL 조립 규칙 구현 | `src/lib/room-share-url.ts`, `tests/room-share-url.test.ts` | HTTP·HTTPS·포트와 path·query·hash 보존 단위 테스트 |
| 2 | 복사·QR 공유 동작 통합 | `room-share.tsx`, `tests/room-access-ui.test.ts` | 이벤트 시점 origin 적용과 복사·QR 동일 URL 계약 |
| 3 | 전체 회귀 및 빌드 검증 | `task_78_stage3.md` | lint, 전체 test, production build |

## 문서 위치 확인

수행계획서에서 승인된 대로 공식 제품 문서는 변경하지 않는다. 구현·검증 근거는 코드, 자동 테스트와 `mydocs/working/`의 단계 보고서에 기록한다.

| 파일 | 수행계획서상 선택 위치 | Stage 산출물 경로 | 일치 여부 | 비고 |
|---|---|---|---|---|
| 공식 제품 문서 | 해당 없음 | 해당 없음 | OK | 사용자 조작법과 외부 계약은 바뀌지 않고 공유 URL 내부 조립 동작만 교정 |
| 단계 완료 보고 | `mydocs/working/` | `mydocs/working/task_78_stage{N}.md` | OK | 각 Stage 산출물과 같은 커밋에 포함 |
| 최종 결과 보고 | `mydocs/report/` | `mydocs/report/task_78_report.md` | OK | Stage 3 승인 후 최종 절차에서 작성 |

## Stage 1 — 현재 origin URL 조립 규칙 구현

### 산출물

신규:

- `src/lib/room-share-url.ts`
- `tests/room-share-url.test.ts`
- `mydocs/working/task_78_stage1.md`

### 변경 내용

- `src/lib/room-share-url.ts`에 서버가 전달한 공유 URL과 현재 브라우저 origin을 입력받는 순수 함수를 추가한다.
- 표준 `URL` API로 서버 URL을 파싱하고 `/r/{code}` path, query, hash를 유지한 채 프로토콜·호스트·포트만 현재 origin 값으로 교체한다.
- 서버 URL이 절대 URL 또는 origin 기준 상대 URL이어도 동일한 결과를 내도록 한다.
- 현재 origin은 브라우저의 `window.location.origin`에서 전달되는 유효한 origin을 전제로 하며, 함수 내부에서 브라우저 전역 객체를 읽지 않는다.
- `tests/room-share-url.test.ts`에서 HTTP, HTTPS, 명시적 포트, 절대·상대 서버 URL, query·hash 보존을 검증한다.
- 구현 전 `node_modules/next/dist/docs/`의 관련 클라이언트·서버 컴포넌트 경계 문서를 확인하고 Stage 1 보고서에 적용 판단을 기록한다.

### 검증

```powershell
node --test tests/room-share-url.test.ts
pnpm lint
git diff --check
```

- 결과 URL의 origin은 전달한 현재 origin과 정확히 같아야 한다.
- 접근 코드가 포함된 path와 query·hash가 손실되거나 변형되지 않아야 한다.
- 신규 함수는 `window`, React, Next.js에 의존하지 않아야 한다.

### 커밋

```text
Task #78 Stage 1: 현재 origin 공유 URL 규칙 구현
```

## Stage 2 — 복사·QR 공유 동작 통합

### 산출물

신규:

- `mydocs/working/task_78_stage2.md`

수정:

- `src/app/r/[roomCode]/_room/room-share.tsx`
- `tests/room-access-ui.test.ts`

### 변경 내용

- `RoomShare`가 Stage 1의 순수 URL 조립 함수를 사용하도록 연결한다.
- URL 복사 버튼의 이벤트 처리 함수에서 선택된 편집용·읽기 전용 서버 URL과 `window.location.origin`으로 최종 공유 URL을 만든 뒤 `copyText`에 전달한다.
- QR 표시 버튼의 이벤트 처리 함수에서도 같은 입력과 함수를 사용해 최종 URL을 만들고, 해당 값을 state에 보관한 뒤 `RoomShareQrModal`에 전달한다.
- QR 닫기 시 저장한 QR URL을 초기화하고, 다시 열면 그 시점의 현재 origin과 선택된 접근 종류를 새로 반영한다.
- React 렌더 본문과 state 초기화에서는 `window`를 읽지 않는다. 브라우저 origin 접근은 복사와 QR 표시 사용자 이벤트 내부로 제한한다.
- `RoomShareQrModal`은 전달받은 완성 URL을 `QRCode.toDataURL`에 입력하는 기존 책임을 유지하며 수정하지 않는다.
- `tests/room-access-ui.test.ts`에 편집용·읽기 전용 선택, 공통 URL 함수 사용, 이벤트 시점 origin 접근, 복사·QR 전달 경로 계약을 추가한다.

### 검증

```powershell
node --test tests/room-share-url.test.ts tests/room-access-ui.test.ts
pnpm lint
git diff --check
```

- 복사와 QR 표시가 동일한 순수 URL 조립 함수를 사용해야 한다.
- `window.location.origin`은 이벤트 처리 경로에서만 읽혀야 한다.
- QR 모달에는 현재 접속 origin으로 조립된 URL이 전달되어야 한다.
- 편집용·읽기 전용 접근 코드 선택과 기존 공유 UI 동작이 유지되어야 한다.

### 커밋

```text
Task #78 Stage 2: 복사와 QR에 현재 접속 origin 적용
```

## Stage 3 — 전체 회귀 및 빌드 검증

### 산출물

신규:

- `mydocs/working/task_78_stage3.md`

### 변경 내용

- 전체 lint와 자동 테스트를 실행해 공유 URL 변경이 다른 경기방 접근·Realtime·metadata 동작에 회귀를 만들지 않았는지 확인한다.
- production build를 실행해 Next.js의 서버·클라이언트 번들 경계와 SSR 사전 렌더가 성공하는지 확인한다.
- 코드 검색과 diff 검토로 서버 origin·metadata 정책, QR 라이브러리, 공유 UI 디자인이 승인된 제외 범위대로 변경되지 않았는지 확인한다.
- HTTP·HTTPS·포트 포함 시나리오의 테스트 결과와 SSR/hydration 안전성 근거를 단계 보고서에 정리한다.

### 검증

```powershell
pnpm lint
pnpm test
pnpm build
git diff --check
git status --short
```

- lint, 전체 test, production build가 모두 통과해야 한다.
- `requestOriginFromHeaders`, 서버 metadata 조립, QR 라이브러리와 UI 스타일에 승인되지 않은 변경이 없어야 한다.
- 단계 보고서 외 Stage 3의 추가 소스 변경이 없어야 한다. 검증 실패로 소스 수정이 필요하면 Stage 2 범위로 돌아가 계획과 승인 상태를 확인한다.
- 실행 중인 로컬 개발 서버가 남지 않아야 한다.

### 커밋

```text
Task #78 Stage 3: 공유 링크 전체 회귀와 빌드 검증
```

## 검증

- 각 Stage 검증 명령은 해당 단계 보고서 작성 전에 실행한다.
- 실패한 검증은 단계 완료로 처리하거나 커밋하지 않는다.
- 단계 보고서는 해당 Stage의 소스·테스트 또는 검증 결과와 같은 커밋에 포함한다.
- URL 조립 단위 테스트, 공유 UI 연결 테스트, 전체 회귀·build를 서로 다른 Stage에서 검증한다.
- 승인된 파일 밖 변경, 외부 의존성 추가, 서버 origin·metadata 정책 변경이 필요하면 구현계획서를 먼저 갱신하고 작업지시자 승인을 받는다.

## 커밋

- Stage 1: URL 조립 함수·단위 테스트와 `mydocs/working/task_78_stage1.md`
- Stage 2: 공유 UI 연결·UI 계약 테스트와 `mydocs/working/task_78_stage2.md`
- Stage 3: 전체 회귀·build 검증 결과와 `mydocs/working/task_78_stage3.md`
- 커밋 메시지는 각 Stage에 지정한 `Task #78 Stage {N}: ...` 형식을 사용한다.

## 단계 의존성

- Stage 2는 Stage 1의 순수 URL 규칙, 자동 테스트와 단계 보고서가 승인된 뒤 진행한다.
- Stage 3은 Stage 2의 복사·QR 통합, 관련 테스트와 단계 보고서가 승인된 뒤 진행한다.
- 최종 결과보고서와 PR 게시 절차는 Stage 3 보고서 승인 뒤 `task-final-report` 절차로 진행한다.

## 위험과 대응

- **SSR·hydration 불일치**: `window.location.origin` 접근을 사용자 이벤트 처리 함수로 제한하고 렌더 및 state 초기값은 서버와 동일하게 유지한다.
- **접근 코드 또는 URL 구성요소 손실**: 표준 `URL` API로 path·query·hash를 보존하고 절대·상대 입력을 단위 테스트한다.
- **복사·QR URL 불일치**: 두 이벤트가 같은 순수 함수를 호출하게 하고 UI 계약 테스트에서 두 전달 경로를 함께 확인한다.
- **현재 origin 갱신 누락**: QR URL을 열기 이벤트마다 다시 계산하고 닫을 때 초기화하여 선택 종류나 접속 origin의 이전 값을 재사용하지 않는다.
- **서버 소비자 회귀**: 서버의 공유 URL·metadata 코드는 수정하지 않고 Stage 3에서 승인된 변경 파일과 전체 diff를 확인한다.

## 승인 요청 사항

- Stage 1의 순수 URL 조립 함수와 HTTP·HTTPS·포트·URL 구성요소 단위 테스트
- Stage 2의 사용자 이벤트 시점 `window.location.origin` 적용, 복사·QR 공통 규칙과 UI 계약 테스트
- Stage 3의 전체 lint·test·production build 및 제외 범위 확인
- Stage별 산출물, 검증 명령, 커밋 메시지와 각 단계 승인 게이트

승인 후 Stage 1만 구현하고 완료보고서와 함께 커밋한 뒤 다음 Stage 승인을 요청한다.
