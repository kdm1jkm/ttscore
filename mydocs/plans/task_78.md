# Task #78 수행계획서 — 공유 링크의 현재 접속 origin 적용

GitHub Issue: [#78](https://github.com/kdm1jkm/ttscore/issues/78)

## 목적

경기방의 편집용·읽기 전용 공유 링크가 서버 실행 환경에서 추정한 origin이 아니라 사용자가 실제로 접속한 브라우저의 `window.location.origin`을 사용하도록 변경한다. HTTP로 접속한 사용자는 HTTP 공유 링크를, HTTPS로 접속한 사용자는 HTTPS 공유 링크를 복사하거나 QR 코드로 표시할 수 있어야 한다.

복사와 QR 표시가 같은 URL 조립 규칙을 사용하게 하되, 브라우저 전용 전역 객체는 사용자 동작 시점에만 읽어 서버 렌더링과 hydration의 안전성을 유지한다.

## 배경

현재 `src/server/request-origin.ts`는 신뢰하는 프록시의 전달 프로토콜이 없으면 production 환경의 요청 origin을 `https`로 결정한다. `src/server/room-application-service.ts`는 이 origin으로 편집용·읽기 전용 공유 URL을 만들고, `RoomShare`는 전달받은 절대 URL을 그대로 복사하거나 `RoomShareQrModal`에 전달한다. QR 이미지는 서버가 아니라 클라이언트의 `QRCode.toDataURL`이 전달받은 URL을 인코딩한다.

따라서 HTTP origin으로 현재 접속했어도 서버가 생성한 URL이 HTTPS이면 복사 링크와 QR 코드가 모두 실제 접속 주소와 달라진다. Issue #78에서 공유 동작은 현재 브라우저 origin을 기준으로 해야 한다고 확정했다.

## 범위

### 포함

- 서버가 전달한 공유 URL의 경로·쿼리·해시와 접근 코드는 보존하면서 origin만 현재 브라우저 origin으로 교체하는 순수 URL 조립 규칙
- 편집용·읽기 전용 URL 복사 시 사용자 동작 시점의 `window.location.origin` 적용
- QR 모달을 열 때 같은 규칙으로 만든 현재 접속 origin URL 전달
- HTTP, HTTPS, 포트 포함 origin과 URL 구성요소 보존에 대한 자동 테스트
- 서버 렌더 중 `window`에 접근하지 않는 클라이언트 경계 검증

### 제외

- 서버의 canonical·Open Graph metadata용 URL 정책 변경
- `requestOriginFromHeaders`와 신뢰 프록시 정책 변경
- 경기방 접근 코드와 권한 구조 변경
- 공유 버튼·메뉴·QR 모달의 시각 디자인 변경
- QR 코드 라이브러리 교체
- TLS 인증서와 리버스 프록시 인프라 구성 변경

## 설계 방향

- URL 조립을 브라우저 전역 객체와 분리된 작은 순수 함수로 두고, 서버가 전달한 URL과 현재 origin을 입력받아 현재 origin 아래의 공유 URL을 반환한다.
- 서버 URL에서는 `/r/{code}` 경로와 필요한 query·hash만 보존하고 프로토콜·호스트·포트는 현재 origin 값으로 교체한다. 문자열 치환 대신 표준 `URL` API를 사용한다.
- `window.location.origin`은 React 렌더 과정이나 state 초기화에서 읽지 않는다. URL 복사 버튼과 QR 표시 버튼의 사용자 이벤트 처리 시점에 읽어 SSR과 첫 hydration 결과를 동일하게 유지한다.
- URL 복사와 QR 표시는 동일한 순수 함수를 호출한다. QR 모달은 현재처럼 완성된 `shareUrl` prop만 받아 인코딩하며 QR 생성 책임은 변경하지 않는다.
- 서버가 생성하는 공유 URL과 요청 origin 계산은 metadata 등 서버 측 소비자를 위해 유지한다. 이번 task는 브라우저에서 수행하는 공유 동작의 origin만 교정한다.
- 구현 전 현재 저장소의 Next.js 16 관련 클라이언트·서버 경계 문서를 `node_modules/next/dist/docs/`에서 확인하고 적용한다.

## 문서 위치 판단

이번 변경은 기존 공유 기능의 결함 수정이며 사용자 조작법, 외부 API, 아키텍처 계약을 새로 만들지 않는다. 공식 제품 문서는 수정하지 않고 Hyper-Waterfall 작업 산출물만 `mydocs/`의 기존 위치에 기록한다.

| 파일 | 분류 | 대상 독자 | 선택 위치 | 대안 위치 | 선택 이유 |
|---|---|---|---|---|---|
| 해당 없음 | 공식 제품 문서 | 사용자·기여자 | 해당 없음 | `docs/` 또는 `README.md` | 공유 UI의 사용법은 바뀌지 않고 현재 접속 origin을 반영하도록 내부 동작만 수정하므로 공식 문서 변경이 필요하지 않다. |

## 예상 변경 파일

신규:

- `src/lib/room-share-url.ts`
- `tests/room-share-url.test.ts`

수정:

- `src/app/r/[roomCode]/_room/room-share.tsx`
- `tests/room-access-ui.test.ts`

이번 task 산출물:

- `mydocs/orders/20260718.md`
- `mydocs/plans/task_78.md`
- `mydocs/plans/task_78_impl.md`
- `mydocs/working/task_78_stage1.md`
- `mydocs/working/task_78_stage2.md`
- `mydocs/working/task_78_stage3.md`
- `mydocs/report/task_78_report.md`

## 잠정 단계

- **Stage 1 — 현재 origin 공유 URL 규칙 확정**
  - 현재 origin으로 프로토콜·호스트·포트를 교체하고 공유 경로·query·hash를 보존하는 순수 함수 추가
  - HTTP, HTTPS, 포트 포함 origin과 편집용·읽기 전용 URL 단위 테스트 추가
- **Stage 2 — 복사·QR 공유 동작 통합**
  - 복사 및 QR 표시 이벤트에서 현재 `window.location.origin`을 읽어 동일한 URL 조립 규칙 적용
  - 렌더 시점의 브라우저 전역 접근 부재와 QR 모달 전달값 일치 검증
- **Stage 3 — 회귀 및 통합 검증**
  - 공유 접근 UI 테스트와 전체 lint·test·build 실행
  - HTTP·HTTPS 접속 시나리오와 SSR/hydration 안전성 최종 검토

## 검증 계획

### 단계별 검증

- Stage 1
  - `node --test tests/room-share-url.test.ts`
  - HTTP·HTTPS·포트 포함 origin에서 경로·query·hash와 접근 코드 보존 확인
- Stage 2
  - `node --test tests/room-share-url.test.ts tests/room-access-ui.test.ts`
  - 복사와 QR 표시가 같은 URL 조립 함수를 사용하고 `window.location.origin`을 이벤트 처리 시점에 읽는지 확인
  - QR 모달이 전달받은 완성 URL만 `QRCode.toDataURL`에 입력하는 기존 계약 유지 확인
- Stage 3
  - `pnpm lint`
  - `pnpm test`
  - `pnpm build`

### 통합 검증

- `http://host` 또는 `http://host:port`로 접속하면 편집용·읽기 전용 복사 URL과 QR 입력값이 같은 HTTP origin을 사용한다.
- `https://host`로 접속하면 복사 URL과 QR 입력값이 같은 HTTPS origin을 사용한다.
- 서버가 전달한 URL의 `/r/{code}` 경로와 query·hash가 현재 origin 적용 후에도 보존된다.
- React 렌더와 state 초기화 과정에서 `window`를 읽지 않아 SSR 및 hydration 오류가 발생하지 않는다.
- 서버의 요청 origin·metadata 정책과 QR 생성 라이브러리는 변경하지 않는다.
- `pnpm lint`, `pnpm test`, `pnpm build`가 통과한다.
- 검증 중 시작한 로컬 개발 서버를 실행 상태로 남기지 않는다.
- `git status --short`가 PR 준비 전 빈 출력이다.
- `git diff --check`가 경고 없이 통과한다.

## 리스크

- **SSR·hydration 불일치**: 렌더 중 `window.location.origin`으로 값을 계산하면 서버와 브라우저의 첫 출력이 달라질 수 있다. 브라우저 origin은 복사·QR 버튼 이벤트에서만 읽는다.
- **URL 구성요소 손실**: origin 교체 과정에서 접근 코드 경로나 query·hash가 사라지면 잘못된 방으로 연결될 수 있다. 표준 `URL` API와 단위 테스트로 모든 구성요소 보존을 검증한다.
- **복사와 QR의 규칙 분기**: 두 동작이 별도 URL을 만들면 다시 불일치할 수 있다. 하나의 순수 함수로 URL 조립을 통일하고 UI 계약 테스트로 두 호출 경로를 확인한다.
- **서버 URL 소비자 영향**: 서버의 `room.shareUrl`은 metadata에도 사용된다. 서버 생성 정책은 건드리지 않고 브라우저 공유 UI에서만 현재 origin을 적용해 영향을 제한한다.

## 승인 요청 사항

- 브라우저의 현재 origin은 렌더 시점이 아니라 복사·QR 표시 이벤트 시점에 읽는 설계
- 서버 공유 URL의 경로·query·hash를 보존하고 origin만 표준 `URL` API로 교체하는 순수 함수 추가
- 서버 요청 origin·metadata 정책과 QR 생성 모달은 유지하고 브라우저 공유 UI만 수정하는 범위
- 순수 URL 규칙, 복사·QR 통합, 전체 회귀 검증으로 나눈 3개 Stage와 예상 변경 파일

승인되면 `task_78_impl.md`에서 단계별 산출물, 검증 명령, 커밋 메시지를 구체화한다.
