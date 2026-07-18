# Task #78 단계 보고서 — 복사·QR 공유 동작 통합

GitHub Issue: [#78](https://github.com/kdm1jkm/ttscore/issues/78)
구현계획서: [`task_78_impl.md`](../plans/task_78_impl.md)
Stage: 2

## 단계 목적

Stage 1의 순수 URL 조립 함수를 경기방 공유 UI의 복사·QR 표시 경로에 연결한다. 현재 브라우저 origin은 사용자 이벤트 시점에만 읽고, 두 공유 방식이 동일한 현재 origin URL을 사용하도록 통합했다.

## 산출물

| 파일 | 변경 요약 |
|---|---|
| `src/app/r/[roomCode]/_room/room-share.tsx` | 복사와 QR 표시 이벤트에서 `window.location.origin`을 읽어 `roomShareUrlAtOrigin`으로 최종 URL을 만들고, QR 모달에 저장된 완성 URL 전달 |
| `tests/room-access-ui.test.ts` | 공통 URL 함수 사용, 복사·QR 전달 경로, 이벤트 시점 origin 접근과 렌더 시점 전역 객체 미접근 계약 추가 |

## 본문 변경 정도 / 본문 무손실 여부

코드 변경이므로 문서 본문 무손실 여부는 해당 없음이다. 기존 공유 권한 선택, 복사 상태 표시와 QR 모달 UI·생성 라이브러리는 유지했으며 URL을 만드는 시점과 입력값만 변경했다.

## 검증 결과

실행 명령:

```powershell
node --test tests/room-share-url.test.ts tests/room-access-ui.test.ts
pnpm lint
git diff --check
```

결과:

- `node --test tests/room-share-url.test.ts tests/room-access-ui.test.ts`: OK — 6개 테스트 통과, 실패 0개
- `pnpm lint`: OK — 202개 파일 검사, 오류 0개
- `git diff --check`: OK — 공백 오류 없음

## 잔여 위험

- UI 계약 테스트는 소스 구조를 확인하는 방식이므로 실제 브라우저에서 HTTP·HTTPS origin으로 버튼을 누르는 시나리오는 Stage 3 build 및 최종 검토에서 보완한다.
- 서버가 전달하는 URL이 유효하지 않은 경우는 기존 계약 밖이다. 현재 함수는 버튼 이벤트에서 유효한 공유 URL과 브라우저 origin을 입력받는 구조다.

## 다음 단계 영향

- Stage 3에서 전체 `pnpm test`와 production build를 실행해 Client Component 번들·SSR 경계, 기존 서버 metadata와 다른 경기방 기능의 회귀를 확인한다.
- 검증 시 `RoomShareQrModal`이 현재 origin으로 조립된 URL을 그대로 QR 인코더에 전달하는 기존 계약과, 서버 origin 계산 코드가 변경되지 않았는지 확인한다.

## 승인 요청

- Stage 2 산출물과 검증 결과를 승인하면 Stage 3의 전체 회귀 및 production build 검증으로 진행한다.
