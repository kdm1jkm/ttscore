# Contract: 관리 HTTP API (`/api/admin/*`)

공개 도메인의 api가 제공한다. 스키마는 `packages/protocol/src/http/admin.ts`에 둔다. 오류 응답은 기존 `apiErrorSchema` 형식이다.

## 공통 규칙

- 모든 응답에 `Cache-Control: no-store`, `X-Robots-Tag: noindex, nofollow`를 붙인다.
- `GET /api/admin/session`, `POST /api/admin/session`, `POST /api/admin/setup/start`, `POST /api/admin/setup/complete`를 뺀 모든 경로는 유효한 세션 쿠키가 필요하다. 없거나 만료면 `401 unauthorized`이고 본문에 관리 데이터가 없다.
- `GET`이 아닌 모든 요청은 `Origin`이 요청의 공개 origin과 같아야 한다. 아니면 `403 forbidden`이다. 세션 확인보다 먼저 검사한다.
- 요청 본문은 기존과 같이 1 MiB로 제한한다.
- 새 오류 코드 `unauthorized`(401), `forbidden`(403)을 `errorCodes`에 더한다.
- "인증 잠금"은 출처 잠금 중일 때 `429 rate_limited` + `Retry-After`(초)다. "검증 혼잡"은 비밀번호 검증 대기열이 찼을 때 `429 rate_limited`다(`Retry-After: 1`).
- 새 비밀번호는 1–256자(길이·조합 규칙 없음), 인증 코드는 숫자 6자리다.

## `GET /api/admin/session` — 상태 확인

항상 `200`. 본문은 `AdminSessionState`다.

```json
{ "state": "authenticated", "expiresAt": 0 }
{ "state": "setup" }
{ "state": "login" }
{ "state": "disabled" }
```

## `POST /api/admin/setup/start` — 첫 설정 시작

요청 `{ "token": "string(1–512)" }`.

| 결과 | 응답 |
| --- | --- |
| 성공 | `200` `{ "ticket": string, "secret": base32, "otpauthUri": string }` |
| 이미 설정됨 | `409 conflict`. 토큰을 비교하지 않는다 |
| 토큰 불일치 또는 `ADMIN_TOKEN` 미설정 | `401 unauthorized` "관리자 토큰이 올바르지 않습니다." 실패로 센다 |
| 인증 잠금 | `429` |
| 본문 형식 오류 | `400 validation` |

## `POST /api/admin/setup/complete` — 첫 설정 완료

요청 `{ "ticket": string, "password": string, "code": "123456" }`.

| 결과 | 응답 |
| --- | --- |
| 성공 | `200` `{ "expiresAt": number }` + 세션 쿠키. 감사 기록 `admin.setup` |
| 티켓 없음·만료 | `400 validation` "설정 시간이 지났습니다. 처음부터 다시 해 주세요." |
| 확인 코드 불일치 | `400 validation` "인증 코드가 맞지 않습니다." 티켓은 유지한다 |
| 이미 설정됨 | `409 conflict` |
| 비밀번호 길이 위반 | `400 validation` |
| 검증 혼잡 | `429` |

## `POST /api/admin/session` — 로그인

요청 `{ "password": string(1–256), "code": string(1–16) }`.

| 결과 | 응답 |
| --- | --- |
| 성공 | `200` `{ "expiresAt": number }`(절대 만료 시각 ms) + `Set-Cookie` 세션 쿠키 |
| 비밀번호·코드 불일치, 재사용 코드, 미설정, `ADMIN_TOKEN` 미설정 | `401 unauthorized` "비밀번호나 인증 코드가 올바르지 않습니다." 실패로 센다 |
| 인증 잠금, 검증 혼잡 | `429` |
| 본문 형식 오류 | `400 validation` |

## `DELETE /api/admin/session` — 로그아웃

항상 `204`. 서버 세션을 지우고 만료된 쿠키를 내려보낸다. 세션이 없어도 같은 결과다. Origin 검사는 적용한다.

## `POST /api/admin/credentials/password` — 비밀번호 변경

세션 필요. 요청 `{ "currentPassword": string(1–256), "newPassword": string(1–256) }`.

| 결과 | 응답 |
| --- | --- |
| 성공 | `200` `{ "expiresAt": number }` + 새 세션 쿠키. 다른 세션은 모두 끝난다. 감사 기록 `admin.password-change` |
| 현재 비밀번호 불일치 | `403 forbidden` "현재 비밀번호가 맞지 않습니다." 실패로 센다 |
| 인증 잠금, 검증 혼잡 | `429` |
| 본문 형식 오류 | `400 validation` |

## `POST /api/admin/credentials/totp/start` — 인증 앱 재등록 시작

세션 필요. 본문 없음. `200` `{ "ticket", "secret", "otpauthUri" }`. 티켓은 이 세션에서만 쓸 수 있다.

## `POST /api/admin/credentials/totp/complete` — 인증 앱 재등록 완료

세션 필요. 요청 `{ "ticket": string, "currentCode": "123456", "newCode": "123456" }`.

| 결과 | 응답 |
| --- | --- |
| 성공 | `204`. 감사 기록 `admin.totp-reenroll` |
| 티켓 없음·만료·다른 세션 | `400 validation` |
| 현재 코드 불일치 | `403 forbidden` "현재 인증 코드가 맞지 않습니다." 실패로 센다 |
| 새 코드 불일치 | `400 validation` "새 인증 코드가 맞지 않습니다." |
| 인증 잠금 | `429` |

## `GET /api/admin/resources/:kind` — 목록

- **경로**: `kind`는 `AdminResourceKind`(`room`). 그 밖의 값이면 `404 not_found`.
- **쿼리** (모두 선택):

| 이름 | 형식 | 설명 |
| --- | --- | --- |
| `q` | 1–80자 | 이름 부분 일치. 앞뒤 공백 제거 후 빈 값이면 무시 |
| `from` | `YYYY-MM-DD` | 생성일 하한(KST, 포함) |
| `to` | `YYYY-MM-DD` | 생성일 상한(KST, 포함) |
| `cursor` | 불투명 문자열(최대 200자) | 이전 응답의 `nextCursor` |
| `limit` | 1–50, 기본 20 | 한 번에 받을 개수 |

- **응답** `200`:

```json
{
  "items": [AdminResourceItem],
  "nextCursor": "string | null"
}
```

- 정렬은 `createdAt` 내림차순, 같으면 `id` 내림차순이다.
- 대회에 속한 방은 포함하지 않는다.
- `from > to`, 잘못된 날짜, 잘못된 커서는 `400 validation`이다.

## `DELETE /api/admin/resources/:kind/:id` — 영구 삭제

| 결과 | 응답 |
| --- | --- |
| 삭제함 | `200` `{ "kind": "room", "id": uuid, "disconnected": boolean }` |
| 없음, 이미 삭제됨, 대회 소속 방 | `404 not_found` "이미 없는 항목입니다." 감사 기록 없음 |
| 잘못된 `kind`·`id` 형식 | `404 not_found` / `400 validation` |

- `disconnected`는 실시간 서버에 연결 종료를 알리는 데 성공했는지를 뜻한다. `false`여도 삭제는 확정이다.
- 삭제 확정 시 `admin_audit_log`에 한 건을 남긴다.

## `GET /api/admin/stats` — 사용 현황

응답 `200`:

```json
{
  "timeZone": "Asia/Seoul",
  "kinds": {
    "room": {
      "daily": [AdminUsageBucket],
      "weekly": [AdminUsageBucket]
    }
  },
  "realtime": { "openRooms": 0, "connections": 0 }
}
```

- `daily`는 오늘 포함 최근 7일, 오래된 날짜부터 7개다.
- `weekly`는 이번 주 포함 최근 8주(월요일 시작), 오래된 주부터 8개다.
- 생성이 없는 구간도 `created: 0`으로 포함한다.
- 실시간 서버 질의가 실패하거나 2초 안에 끝나지 않으면 `realtime`은 `null`이다.
