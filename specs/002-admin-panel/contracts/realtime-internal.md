# Contract: realtime 내부 관리 엔드포인트와 close code

api → realtime 내부 통신이다. Docker 내부망 주소(`REALTIME_INTERNAL_URL`)로만 호출하고 `Authorization: Bearer ${INTERNAL_TOKEN}`을 요구한다. 공개 프록시(Caddy)는 `/internal*`을 404로 막는다. 응답 스키마는 `packages/protocol/src/http/internal.ts`에 더한다.

## `GET /internal/stats`

응답 `200`:

```json
{ "openRooms": 0, "connections": 0 }
```

- `openRooms`: 접속(member)이 하나 이상인 방 actor 수.
- `connections`: 모든 방 actor의 접속 수 합계.
- 인증 실패는 `401`이다.

## `POST /internal/rooms/:roomId/evict`

- `roomId`는 uuid여야 한다. 아니면 `400`이다.
- 동작은 다음과 같다.
  1. 그 방 actor가 있으면 대기 중 durable 작업을 버린다(`abortPending`).
  2. 모든 접속을 close code `4004`, reason `"room deleted"`로 닫는다.
  3. actor를 내린다(`dispose`, registry에서 제거).
  4. actor가 없으면 아무것도 하지 않는다.
- 응답은 항상 `200 { "evicted": number }`(닫은 접속 수)이다.
- 인증 실패는 `401`이다.

## WebSocket close code `4004`

- 의미: 방이 영구 삭제되었다.
- 클라이언트(`apps/web/app/lib/realtime-socket.ts`)는 `4000`, `4001`, `4003`과 같이 재연결하지 않는 종료로 다룬다.
- 방 화면은 이 종료를 받으면 기존 '찾을 수 없음' 화면을 보인다.
