# Task #78 단계 보고서 — 현재 origin URL 조립 규칙 구현

GitHub Issue: [#78](https://github.com/kdm1jkm/ttscore/issues/78)
구현계획서: [`task_78_impl.md`](../plans/task_78_impl.md)
Stage: 1

## 단계 목적

서버가 전달한 공유 URL의 접근 경로와 URL 구성요소를 보존하면서, 이후 클라이언트가 전달하는 현재 origin으로 안전하게 교체할 수 있는 순수 URL 조립 규칙을 구현한다. Stage 2의 복사·QR 통합이 브라우저 전역 객체와 분리된 결정적 함수를 사용하도록 기반을 마련했다.

## 산출물

| 파일 | 변경 요약 |
|---|---|
| `src/lib/room-share-url.ts` | 절대 또는 상대 공유 URL의 path·query·hash를 보존하고 입력 origin으로 origin을 교체하는 `roomShareUrlAtOrigin` 함수 추가 |
| `tests/room-share-url.test.ts` | HTTP·HTTPS·비표준 포트, 절대·상대 URL과 query·hash 보존을 검증하는 3개 단위 테스트 추가 |

## 본문 변경 정도 / 본문 무손실 여부

코드 변경이므로 문서 본문 무손실 여부는 해당 없음이다. 신규 순수 함수만 추가했으며 기존 서버 origin 계산, 공유 URL 생성, QR 모달과 기존 API·동작은 변경하지 않았다.

## 검증 결과

실행 명령:

```powershell
node --test tests/room-share-url.test.ts
pnpm lint
git diff --check
```

결과:

- `node --test tests/room-share-url.test.ts`: OK — 3개 테스트 통과, 실패 0개
- `pnpm lint`: OK — 202개 파일 검사, 오류 0개
- `git diff --check`: OK — 공백 오류 없음

## 잔여 위험

- 아직 `RoomShare`가 새 함수를 호출하지 않으므로 실제 복사·QR 동작에는 연결되지 않았다. Stage 2에서 이벤트 시점 origin 적용과 함께 검증해야 한다.
- 함수는 브라우저에서 제공되는 유효한 absolute origin을 입력으로 받는 계약이다. 잘못된 origin 입력 처리 필요성은 현재 호출부 구현 시 다시 확인한다.

## 다음 단계 영향

- Stage 2는 `RoomShare`의 복사 및 QR 표시 이벤트에서 `window.location.origin`을 읽고 `roomShareUrlAtOrigin`을 공통 호출해야 한다.
- 렌더 본문이나 state 초기화에서는 브라우저 전역 객체를 읽지 않아야 하며, `RoomShareQrModal`에는 완성된 URL만 전달한다.

## 승인 요청

- Stage 1 산출물과 검증 결과를 승인하면 Stage 2의 복사·QR 공유 동작 통합으로 진행한다.
