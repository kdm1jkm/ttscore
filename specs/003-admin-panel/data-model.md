# Data Model: 운영자 관리 패널

## 영속 데이터 (SQLite, `apps/api`)

### 신규 테이블 `admin_credentials`

운영자 한 명의 인증 설정이다. 행은 최대 하나(`id = 1`)이고 첫 설정 전에는 없다.

| 열 | 타입 | 제약 | 설명 |
| --- | --- | --- | --- |
| `id` | integer | PK, `CHECK (id = 1)` | 단일 행 |
| `password_hash` | text | not null | `scrypt$<log2 N>$<r>$<p>$<salt>$<hash>` (R14) |
| `totp_secret` | text | not null | `v1.<iv>.<tag>.<ciphertext>` AES-256-GCM 암호문 (R16) |
| `totp_last_step` | integer | not null, ≥ 0 | 마지막으로 성공에 쓴 TOTP 구간 번호 |
| `token_fingerprint` | text | not null | 설정을 연 `ADMIN_TOKEN`의 `scrypt$…` 지문 (R17) |
| `updated_at` | integer | not null | 마지막 변경 시각(ms) |

- **상태 전이**: 없음 → 첫 설정 완료로 생성. 비밀번호 변경은 `password_hash`, 재등록은 `totp_secret`·`totp_last_step`을 바꾼다. 로그인 성공은 `totp_last_step`만 올린다. api 시작 때 토큰 지문이 다르면 행 삭제 → 없음.

### 신규 테이블 `admin_audit_log`

영구 삭제와 관리자 자격 정보 변경 한 건씩을 기록한다. 지운 대상과 외래 키로 연결하지 않으므로 대상이 사라져도 남는다(FR-019, FR-010).

| 열 | 타입 | 제약 | 설명 |
| --- | --- | --- | --- |
| `id` | integer | PK, autoincrement | 기록 순번 |
| `occurred_at` | integer | not null | 발생 시각(ms, UTC epoch) |
| `action` | text | not null | `resource.delete`, `admin.setup`, `admin.password-change`, `admin.totp-reenroll`, `admin.reset` |
| `resource_kind` | text | null, `IN ('room')` | 삭제 대상 종류. 대회·행사 추가 시 CHECK를 넓힌다 |
| `resource_id` | text | null | 삭제 대상 식별자 |
| `resource_name` | text | null, 길이 1–120 | 삭제 시점의 대상 이름 |
| `client_key` | text | not null, 길이 1–256 | 요청 출처 키(`RateLimiter.clientKey`). 시작 시 초기화는 `system` |

- CHECK: `action = 'resource.delete'`이면 대상 세 열이 모두 있고, 아니면 모두 null이다.
- 인덱스: `admin_audit_log_occurred(occurred_at)`.

### 기존 테이블 `rooms` 변경

- 인덱스 `rooms_admin_created(created_at, id)`를 추가한다. 목록 키셋 페이지 넘김과 기간 집계에 쓴다.
- 열 변경은 없다.

### 삭제 범위

`rooms` 행을 지우면 기존 `ON DELETE CASCADE`로 아래가 함께 지워진다. 마이그레이션 변경은 없다.

- `room_access_codes`, `room_members`, `room_bracket_entries`, `room_bracket_slots`, `room_command_log`
- `matches` → `match_sets`, `match_live` → `match_live_cells`

삭제 대상은 `owner_competition_id IS NULL`인 방(대회에 속하지 않은 방)만이다(FR-021).

## 프로세스 메모리 데이터 (`apps/api`)

### 관리 세션 `AdminSession`

| 필드 | 설명 |
| --- | --- |
| key | `sha256(세션 ID)` hex. 세션 ID 원문은 저장하지 않는다 |
| `createdAt` | 발급 시각(ms) |
| `lastSeenAt` | 마지막 유효 요청 시각(ms). 유효 요청마다 갱신 |

- **유효 조건**: `now - lastSeenAt < 1시간`이고 `now - createdAt < 12시간`.
- **상태 전이**: 로그인 성공 → 활성. 유효 요청 → 활성(lastSeenAt 갱신). 시간 초과, 로그아웃, 프로세스 재시작, 상한 초과로 밀려남 → 소멸.
- **상한**: 최대 16개. 넘치면 `lastSeenAt`이 가장 오래된 세션을 버린다.

### 로그인 실패 기록 `LoginThrottleEntry`

| 필드 | 설명 |
| --- | --- |
| key | 요청 출처 키 |
| `failures` | 최근 15분 안의 실패 시각 목록 |
| `lockedUntil` | 잠금 해제 시각(ms) 또는 없음 |

- 5번째 실패에서 `lockedUntil = now + 15분`이 된다.
- 잠금 중 시도는 검증 없이 거부하고 실패로 세지 않는다.
- 성공하면 항목을 지운다.
- 1분마다 만료 항목을 정리한다.
- 항목은 최대 10,000개다. 넘치면 가장 먼저 들어온 항목을 버린다.

### 등록 대기 `EnrollmentTicket`

| 필드 | 설명 |
| --- | --- |
| key | 32바이트 무작위 티켓(base64url) |
| `purpose` | `setup` 또는 `reenroll` |
| `secret` | 새 TOTP 비밀 값(20바이트) |
| `sessionKey` | 재등록이면 발급한 세션의 sha256, 첫 설정이면 없음 |
| `expiresAt` | 발급 후 10분 |

- 확인에 성공하면 지운다. 최대 8개이며 넘치면 가장 오래된 티켓을 버린다.

### 비밀번호 검증 대기열

- 동시에 계산하는 scrypt는 2개, 대기는 8개까지다. 넘치는 요청은 429로 거부한다.

## 계약 엔티티 (`packages/protocol/src/http/admin.ts`)

### `AdminResourceKind`

`"room"` 하나. 대회·행사가 완성되면 `"competition"`, `"event"`를 더한다.

### `AdminResourceItem`

| 필드 | 타입 | 설명 |
| --- | --- | --- |
| `kind` | `AdminResourceKind` | 대상 종류 |
| `id` | uuid | 대상 식별자 |
| `name` | string(1–120) | 이름 |
| `createdAt` | integer ms | 생성 시각 |
| `editCode` | access code \| null | 편집 접근 코드 |
| `viewCode` | access code \| null | 보기 접근 코드 |
| `used` | boolean | 경기 결과가 한 건 이상 확정되었는지 |

### `AdminUsageBucket`

| 필드 | 타입 | 설명 |
| --- | --- | --- |
| `start` | `YYYY-MM-DD` (KST) | 구간 시작 날짜(일별은 그 날, 주별은 그 주 월요일) |
| `created` | integer ≥ 0 | 구간 안에 만들어진 대상 수 |
| `used` | integer ≥ 0, ≤ created | 그중 쓰인 대상 수 |

### `AdminSessionState`

| 상태 | 필드 | 뜻 |
| --- | --- | --- |
| `authenticated` | `expiresAt` | 유효한 세션이 있다 |
| `setup` | 없음 | 자격 정보가 없고 `ADMIN_TOKEN`이 있다. 첫 설정을 할 수 있다 |
| `login` | 없음 | 자격 정보가 있고 `ADMIN_TOKEN`이 있다 |
| `disabled` | 없음 | `ADMIN_TOKEN`이 없다 |

### `AdminEnrollment`

| 필드 | 타입 | 설명 |
| --- | --- | --- |
| `ticket` | string | 등록 티켓 |
| `secret` | base32 | 직접 입력용 TOTP 비밀 값 |
| `otpauthUri` | string | QR로 그릴 등록 URI |

### `AdminRealtimeSnapshot`

| 필드 | 타입 | 설명 |
| --- | --- | --- |
| `openRooms` | integer ≥ 0 | 접속이 하나 이상 있는 방 수 |
| `connections` | integer ≥ 0 | 방 접속 연결 수 합계 |

## 실시간 서버 메모리 (`apps/realtime`)

새 저장 데이터는 없다. 기존 `RoomActorRegistry`의 actor와 각 actor의 `members`에서 `AdminRealtimeSnapshot`을 계산한다. 방 강제 종료는 기존 actor의 `abortPending`, `closeAll`, `dispose`를 조합한다.
