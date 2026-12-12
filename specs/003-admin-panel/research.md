# Research: 운영자 관리 패널

명세의 기술 미결 사항을 저장소 현재 구조에 맞춰 정한다. 각 항목은 결정, 근거, 검토한 대안 순서로 적는다.

## R1. 관리자 인증 수단

- **Decision**: 비밀번호와 TOTP 인증 코드 두 가지로 로그인한다. 기존 환경 변수 `ADMIN_TOKEN`은 저장된 자격 정보가 없을 때 첫 설정을 여는 열쇠로만 쓴다. 토큰 비교는 `apps/api/src/middleware/auth.ts`의 `tokensMatch`(sha256 digest 상수 시간 비교)를 재사용한다. `ADMIN_TOKEN`이 비어 있으면 첫 설정과 로그인이 모두 실패한다. 기존 `/internal/admin/*`와 달리 `INTERNAL_TOKEN`으로 대신하지 않는다(FR-002). 세부 결정은 R14–R18에 둔다.
- **Rationale**:
  - `/admin`은 누구나 한 번쯤 시도해 볼 만한 경로다. 경로를 숨겨도 SPA 라우트 목록에 드러나므로 인증 자체를 강하게 한다.
  - 운영 환경 변수 하나만 새면 패널이 열리는 구조를 피한다. 토큰이 새도 첫 설정 이후에는 비밀번호와 인증 앱이 함께 필요하다.
  - 운영자가 이미 TOTP 앱을 쓰고 있어 추가 비용이 작다.
  - 처음 등록을 콘솔이 아닌 관리 화면에서 끝낼 수 있다.
- **Alternatives considered**: 토큰만으로 로그인(환경 변수 유출이 곧 패널 유출), 콘솔에서 TOTP 비밀 값을 찍어 등록(운영자가 원하지 않음), 별도 `ADMIN_PASSWORD` 환경 변수(토큰과 같은 위치에 있어 분리 효과가 없음), OAuth(외부 의존과 계정 체계가 생김), WebAuthn(휴대폰·데스크톱 여러 기기 등록과 복구가 복잡해짐).

## R2. 세션 유지 방식

- **Decision**: 로그인 성공 시 32바이트 무작위 세션 ID를 만들고, api 프로세스 메모리에 `sha256(세션 ID) → { createdAt, lastSeenAt }`로 보관한다. 브라우저에는 세션 ID만 쿠키로 준다. 마지막 사용 후 1시간(idle) 또는 발급 후 12시간(absolute)이 지나면 무효다. 동시 세션은 최대 16개이며 넘치면 가장 오래된 세션을 버린다.
- **Rationale**:
  - 로그아웃 즉시 서버에서 무효화할 수 있다(FR-006). 서명 쿠키 방식은 탈취된 쿠키를 만료 전까지 막지 못한다.
  - `ADMIN_TOKEN`을 바꾸려면 api 컨테이너를 다시 띄워야 하므로 메모리 세션이 자동으로 사라진다(FR-007).
  - 비밀번호를 바꾸면 그 요청의 세션만 새로 발급하고 나머지는 모두 지운다(FR-001e).
  - api는 단일 인스턴스 배포이고 기존 rate limiter도 같은 전제로 메모리에 둔다(`docs/architecture.md` 제약 조건).
  - 재배포 때 운영자가 다시 로그인해야 하는 비용은 혼자 쓰는 도구에서 무시할 수준이다.
- **Alternatives considered**: HMAC 서명 무상태 쿠키(서버 측 즉시 폐기 불가), SQLite 세션 테이블(재시작 후 유지되지만 토큰 교체 시 무효화 로직이 따로 필요하고 쓰기 경로가 늘어남).

## R3. 쿠키 속성

- **Decision**: 이름 `__Host-ttscore-admin`, `HttpOnly; Secure; SameSite=Strict; Path=/; Max-Age=43200`(12시간). `nodeEnv`가 `production`이 아니면 로컬 HTTP 개발을 위해 `Secure`와 `__Host-` 접두사를 빼고 `ttscore-admin`을 쓴다.
- **Rationale**: `__Host-` 접두사는 `Secure`·`Path=/`·`Domain` 없음을 브라우저가 강제한다. 하위 도메인(dev/PR 미리보기 도메인 포함)에서 쿠키를 심거나 덮어쓰지 못한다. `SameSite=Strict`는 다른 사이트에서 시작한 요청에 쿠키를 싣지 않는다(FR-005).
- **Alternatives considered**: `Path=/api/admin`으로 범위 축소(`__Host-` 접두사와 함께 쓸 수 없고, 접두사의 보호가 더 크다).

## R4. CSRF 방어

- **Decision**: `POST`·`DELETE` 등 상태를 바꾸는 `/api/admin/*` 요청은 `Origin` 헤더가 있고 `requestOrigin(request, trustProxy)`와 정확히 같을 때만 처리한다. 없거나 다르면 403 `forbidden`이다. `SameSite=Strict` 쿠키와 함께 이중으로 막는다(FR-008).
- **Rationale**: 브라우저는 GET·HEAD가 아닌 fetch에 항상 `Origin`을 붙인다. 앞단 프록시 뒤에서도 `requestOrigin`이 공개 origin을 계산하므로 같은 기준으로 비교할 수 있다.
- **개발 프록시**: Vite 프록시는 문자열로 지정하면 Host를 대상 주소로 바꾼다(`changeOrigin: true`). 그러면 api가 계산한 origin(`127.0.0.1:8080`)이 브라우저 Origin(`localhost:5173`)과 달라 모든 관리 요청이 403이 된다. 그래서 `scripts/dev.mjs`와 `apps/web/vite.config.ts`의 `/api` 프록시는 운영 Caddy처럼 Host를 유지한다(`changeOrigin: false`). 개발 환경의 공유 링크 주소도 함께 브라우저 주소로 맞춰진다.
- **Alternatives considered**: CSRF 토큰(SPA와 Strict 쿠키 조합에서 추가 이득이 작음), 커스텀 헤더 요구만(헤더 단독은 Origin 검사보다 약함).

## R5. 로그인 시도 제한

- **Decision**: api에 인증 전용 실패 카운터를 둔다. 요청 출처 키(기존 `RateLimiter.clientKey`)마다 최근 15분 실패 시각을 기록한다. 5번째 실패부터 15분 동안 그 출처의 인증 시도를 검증 없이 429 `rate_limited`로 거부한다. 잠금 중에는 올바른 값도 거부한다. 성공하면 그 출처의 실패 기록을 지운다.
  - 세는 실패: 첫 설정의 토큰 불일치, 로그인 실패, 비밀번호 변경의 현재 비밀번호 불일치, 인증 앱 재등록의 현재 코드 불일치.
  - 세지 않는 실패: 첫 설정·재등록에서 새 인증 앱의 확인 코드 불일치. 이 단계는 이미 토큰이나 세션으로 권한을 확인했고, 등록 실수는 흔하다.
  - 기록은 최대 10,000개 출처까지 둔다. 넘치면 가장 먼저 들어온 기록부터 버린다. 출처 키는 256자로 자른다.
  - 성공·실패(이유 포함)·잠금은 값 없이 출처 키와 함께 서버 로그에 남긴다(FR-004, FR-010). 로그인 실패 이유는 `password`와 `code`를 구분해 남긴다. `code`만 틀린 실패가 쌓이면 비밀번호가 샌 신호이기 때문이다. 응답은 어느 쪽이 틀렸는지 구분하지 않는다.
- **Rationale**: 기존 `createRateLimiter`는 모든 요청을 세는 sliding window다. "실패만 센다", "잠금 중 검증 생략" 요구를 맞추려면 별도 카운터가 단순하다. 잠금이 시간으로 풀리므로 공격자가 운영자를 영구히 막지 못한다.
- **출처 키 신뢰성**: 운영 배포에서 출처 키는 `X-Forwarded-For` 첫 값이다. Coolify의 Traefik은 신뢰하지 않는 클라이언트가 보낸 `X-Forwarded-*`를 지우고 실제 접속 주소로 다시 쓰므로 클라이언트가 위조할 수 없다. 앞단 프록시가 바뀌어 이 전제가 깨지면 출처를 바꿔 가며 잠금을 우회할 수 있다. 그래도 비밀번호와 인증 코드를 함께 맞혀야 하므로 잠금은 2차 방어선이다.
- **Alternatives considered**: 전역 잠금(공격자가 운영자를 계속 쫓아낼 수 있음), 기존 limiter scope 추가(성공 시도도 세고 잠금 중 검증 생략이 안 됨).

## R6. 관리 대상 일반화

- **Decision**:
  - protocol에 `adminResourceKindSchema = z.enum(["room"])`을 두고 모든 관리 계약이 `kind`를 가진다.
  - API 경로는 `/api/admin/resources/:kind`로 종류를 경로 변수로 받는다.
  - api 내부에는 `AdminResourceAdapter` 인터페이스(목록, 삭제, 사용 현황 집계)를 두고 종류별 구현을 등록하는 표를 둔다. 이번에는 경기방 어댑터 하나만 등록한다.
  - 감사 기록 테이블은 `resource_kind` 열로 종류를 구분한다.
  - 웹 목록·삭제 UI는 항목의 `kind`로 문구와 링크 형식을 고른다.
- **Rationale**: 대회·행사가 완성되면 enum 값 추가, 어댑터 하나 추가, 웹 문구·링크 표 한 줄 추가로 끝난다. 경로, 인증, 감사 기록, 페이지 넘김 규칙은 그대로 재사용한다(FR-025).
- **Alternatives considered**: 경기방 전용 `/api/admin/rooms`(확장 때 경로·핸들러를 복제해야 함), 범용 리소스 추상화 전면 도입(지금 쓰지 않는 기능까지 설계해야 함).

## R7. 목록 페이지 넘김

- **Decision**: `(created_at DESC, id DESC)` 키셋 페이지 넘김을 쓴다. 커서는 마지막 항목의 `createdAt`과 `id`를 담은 불투명 문자열(base64url JSON)이다. `limit`은 기본 20, 최대 50이다. 검색 조건은 커서와 함께 매 요청에 다시 보낸다. 인덱스 `rooms_admin_created(created_at, id)`를 추가한다.
- **Rationale**: 오프셋 방식은 사이에 방이 생기거나 지워지면 중복·누락이 생긴다(FR-012). 키셋은 이 문제가 없고 인덱스로 바로 찾는다.
- **Alternatives considered**: offset/limit(FR-012 위반), 시각만 쓰는 커서(같은 ms에 만든 방이 갈림).

## R8. 검색 조건

- **Decision**:
  - 이름 검색은 앞뒤 공백을 정리한 1–80자 문자열이다. `LIKE '%…%' ESCAPE '\'`로 부분 일치를 찾고 `%`, `_`, `\`는 이스케이프한다. SQLite `LIKE`는 ASCII 대소문자를 무시하고, 한글은 대소문자가 없다.
  - 날짜 범위는 `from`, `to`를 한국 시간 `YYYY-MM-DD`로 받는다. `[from 00:00 KST, to 다음 날 00:00 KST)` ms 범위로 바꾼다. 한쪽만 줄 수 있고, `from > to`면 400이다.
- **Rationale**: 방 이름 최대 길이(80자)와 맞추고, 사용자 입력이 SQL 패턴으로 해석되지 않게 막는다.
- **Alternatives considered**: FTS 색인(데이터 규모 대비 과함).

## R9. "실제로 쓰인 방" 판정

- **Decision**: 그 방의 `matches` 중 `status IN ('completed','corrected')`가 하나 이상이면 쓰인 방이다. 목록 행과 통계 모두 같은 `EXISTS` 조건을 쓴다.
- **Rationale**: 명세의 "경기 결과가 한 건 이상 기록"과 정확히 맞는다. 진행 중 초안(`in_progress`)은 결과가 확정되지 않았으므로 제외한다.
- **Alternatives considered**: 참가자 등록 여부(만들고 버린 방도 포함됨), 실시간 포인트 기록 여부(경로 A는 손실 가능).

## R10. 사용 현황 집계

- **Decision**:
  - 최근 7일(오늘 포함)은 KST 날짜별, 최근 8주(이번 주 포함, 월요일 시작)는 주별로 생성 수와 쓰인 수를 낸다. 화면은 이를 오늘, 최근 7일 합계, 최근 8주 합계 세 줄로 줄여 보인다. API는 구간 그대로 돌려줘 나중에 화면만 바꿀 수 있게 둔다.
  - api가 기간 시작 이후 대회 소속이 아닌 방의 `created_at`과 쓰인 여부를 한 번 읽어 메모리에서 KST 구간으로 나눈다. KST는 서머타임이 없어 +9시간 고정 계산으로 충분하다.
  - 실시간 숫자는 api가 realtime의 새 내부 엔드포인트 `GET /internal/stats`를 2초 제한으로 호출해 얻는다. 실패하면 `realtime: null`로 응답하고 웹은 "확인할 수 없음"을 표시한다(FR-024).
- **Rationale**: 8주치 방 수는 많아야 수천 건이라 한 번 읽어도 가볍다. SQL에서 시간대 계산을 하는 것보다 테스트하기 쉽다. 실시간 상태는 realtime 메모리에만 있으므로 질의 경로가 필요하다.
- **Alternatives considered**: 별도 일별 집계 테이블(쓰기 경로 추가, 과함), 웹이 realtime에 직접 질의(공개 경로를 하나 더 열어야 함).

## R11. 삭제와 실시간 연결 종료

- **Decision**:
  1. api가 SQLite 트랜잭션 하나로 방이 있고 대회 소속이 아닌지 확인한다. 이어서 감사 기록을 넣고 `rooms` 행을 지운다. 참가자·경기·세트·실시간 셀·명령 로그·대진·접근 코드는 기존 `ON DELETE CASCADE`로 함께 지워진다.
  2. 커밋 후 api가 realtime의 새 내부 엔드포인트 `POST /internal/rooms/:roomId/evict`를 `INTERNAL_TOKEN`으로 호출한다. 2초 제한이고, 실패하면 100/400ms 뒤 최대 2번 다시 시도한다.
  3. realtime은 해당 방 actor의 대기 작업을 버리고, 모든 접속을 close code `4004`("room deleted")로 닫고, actor를 내린다. actor가 없으면 아무것도 하지 않고 성공한다.
  4. 웹 소켓 클라이언트는 `4004`를 재연결하지 않는 종료로 다룬다. 방 화면은 기존 '찾을 수 없음' 화면으로 바뀐다.
  5. 삭제 응답에는 실시간 종료 성공 여부(`disconnected`)를 담는다. 실패해도 삭제는 이미 확정이므로 200이다. 남은 연결은 다음 명령에서 방 없음으로 실패하고, 재연결하면 접근 코드가 없어 `4001`로 끊긴다.
- **Rationale**: 영구 데이터 확정이 먼저이고 실시간 통지는 뒤따르는 경로 B와 같은 순서다. 새 close code로 "방이 지워짐"을 "코드 오류"와 구분해 웹이 알맞은 화면을 보일 수 있다.
- **Alternatives considered**: 기존 `/internal/notify`에 mutation 추가(행사·대회 채널 무효화 계약이라 의미가 다름), 소프트 삭제(명세가 영구 삭제를 요구).

## R12. 관리 화면 라우트와 노출

- **Decision**:
  - 웹 라우트 `/admin`을 추가한다. 어떤 화면에서도 링크하지 않는다(FR-027).
  - api의 SPA 셸 메타에 `/admin`을 200·`noindex`로 추가한다. 지금은 알 수 없는 경로라 404 셸이 나간다.
  - 모든 `/api/admin/*` 응답에 `Cache-Control: no-store`와 `X-Robots-Tag: noindex, nofollow`를 붙인다(FR-009).
  - Caddy는 `/api/*`를 이미 api로 보내므로 프록시 설정은 바꾸지 않는다.
- **Rationale**: 명세의 색인·캐시 금지를 셸과 API 양쪽에서 지킨다.
- **Alternatives considered**: 관리 화면을 별도 앱으로 분리(빌드·배포 단위가 늘어남).

## R13. 웹 화면 구성

- **Decision**:
  - 화면은 `/admin` 한 페이지다. 세션 확인 결과에 따라 로그인 양식 또는 패널을 보인다.
  - 패널은 위에서부터 사용 현황(실시간 숫자 2개와 오늘·최근 7일·최근 8주 세 줄 요약), 접힌 검색 양식(이름, 시작일, 종료일), 방 목록(행마다 방으로 들어가는 이름 링크, 생성 시각, 쓰임 여부, 삭제 단추), '더 보기' 순서로 놓는다. 로그아웃 버튼을 둔다.
  - 삭제 확인은 기존 `components/ui/dialog.tsx`를 쓴다. 링크 복사는 방 안의 공유 메뉴에 맡기고 목록에는 두지 않는다.
  - 화면 상태는 이 페이지 안의 React 상태로 충분하다. 전역 store는 만들지 않는다.
  - API 호출은 `lib/admin-api-client.ts`에서 protocol 스키마로 응답을 검증한다.
  - 401을 받으면 로그인 양식으로 돌아간다.
- **Rationale**: 기존 패턴(`lib/api-client.ts`, Radix dialog, copy-text)을 재사용하고 UI 원칙(평면, 회색조, 요소 최소화)을 지킨다. 주요 동작(로그인)만 primary 색을 쓴다. 삭제 확정 버튼은 되돌릴 수 없는 동작임을 문구로 분명히 한다.
- **Alternatives considered**: 탭이나 여러 페이지(요소만 늘어남), Zustand store(한 화면 상태라 불필요).

## R14. 비밀번호 저장과 검증

- **Decision**: Node 내장 `crypto.scrypt`로 해시한다. 매개변수는 N=2^15, r=8, p=1, 16바이트 무작위 salt, 32바이트 출력이다. 저장 형식은 `scrypt$<log2 N>$<r>$<p>$<salt base64url>$<hash base64url>`이다. 비교는 `timingSafeEqual`을 쓴다. 비밀번호는 1–256자(UTF-16 길이)이고 길이·조합 규칙은 없다. 인증 앱 코드가 함께 필요하므로 운영자가 쉽게 정하게 둔다. 최대 길이는 해시 계산 부담을 막는 한도다.
  - scrypt 한 번은 약 32 MiB 메모리와 수십 ms CPU를 쓴다. 동시에 2개만 계산하고 대기는 8개까지 둔다. 넘치면 즉시 429 `rate_limited`로 거부한다(FR-004a).
  - 테스트는 저장 형식의 N을 낮춘 해시를 쓰도록 비용을 주입할 수 있다. 검증은 저장된 매개변수를 읽어 수행한다.
- **Rationale**: 새 의존성 없이 메모리 경화 KDF를 쓸 수 있다. 매개변수를 저장 형식에 담아 나중에 비용을 올려도 기존 해시를 검증할 수 있다.
- **Alternatives considered**: argon2(네이티브 의존성 추가), bcrypt(72바이트 제한과 의존성 추가), pbkdf2(메모리 경화가 없음).

## R15. TOTP

- **Decision**: RFC 6238 TOTP를 직접 구현한다. HMAC-SHA1, 6자리, 30초 구간, 20바이트 무작위 비밀 값(base32, 패딩 없음)이다.
  - 현재 구간과 앞뒤 한 구간을 허용한다.
  - 성공한 구간 번호를 `totp_last_step`에 저장하고, 그 이하 구간의 코드는 거부한다(FR-001d). 저장은 `WHERE totp_last_step < ?` 조건부 갱신으로 동시 요청 경합을 막는다.
  - 등록 URI는 `otpauth://totp/TTScore:<host>?secret=…&issuer=TTScore&algorithm=SHA1&digits=6&period=30`이다. 계정 이름에 요청 host를 넣어 개발·운영 환경 등록을 구분한다.
- **Rationale**: 알고리즘이 짧고 Node `crypto`만으로 충분하다. SHA-1·6자리·30초는 거의 모든 인증 앱의 기본값이다.
- **Alternatives considered**: `otplib` 등 라이브러리(코드 30줄 남짓을 위해 의존성 추가), SHA-256(일부 앱이 무시하고 SHA-1로 계산함).

## R16. 인증 앱 비밀 값 암호화

- **Decision**: TOTP 비밀 값은 AES-256-GCM으로 암호화해 `v1.<iv>.<tag>.<ciphertext>`(base64url) 형식으로 저장한다. 키는 `HKDF-SHA256(ikm=ADMIN_TOKEN, salt="ttscore-admin-totp", info="v1", 32바이트)`다. 매번 12바이트 무작위 IV를 쓴다.
- **Rationale**: SQLite 파일이나 백업만 유출돼서는 인증 앱 비밀 값을 얻지 못한다. 토큰은 운영 환경 변수에만 있으므로 데이터와 키가 다른 곳에 있다. 토큰을 바꾸면 복호화할 수 없게 되지만 R17의 초기화가 이 상황을 함께 처리한다.
- **Alternatives considered**: 평문 저장(DB 유출이 곧 2단계 유출), 별도 암호화 키 환경 변수(설정 항목만 늘고 토큰과 같은 곳에 놓임).

## R17. 토큰 교체로 초기화

- **Decision**: 자격 정보 행에 첫 설정을 연 `ADMIN_TOKEN`의 지문을 저장한다. 지문은 `scrypt$…` 형식(R14와 같은 함수, 무작위 salt)이다. api가 시작해 관리 라우트를 만들 때 한 번 비교한다.
  - `ADMIN_TOKEN`이 있고 지문이 다르면 자격 정보 행을 지우고 감사 기록 `admin.reset`과 경고 로그를 남긴다. 다음 접속은 첫 설정 화면이 된다.
  - `ADMIN_TOKEN`이 없으면 아무것도 지우지 않고 첫 설정과 로그인을 모두 거부한다.
  - 배포 문서에 "토큰을 바꾸면 관리자 설정이 초기화된다. 실수로 바꾸지 않는다"를 적는다.
- **Rationale**: 단일 운영자 도구에서 복구 코드나 이메일 없이 복구하는 가장 단순한 길이다. 토큰을 바꿀 수 있는 사람은 이미 서버를 장악한 사람이므로 새 권한이 생기지 않는다. 지문에 salt와 느린 해시를 쓰면 DB가 유출돼도 약한 토큰을 오프라인으로 맞혀 보기 어렵다.
- **Alternatives considered**: 복구 코드(운영자가 따로 보관해야 함), 콘솔 명령으로 초기화(운영자가 원하지 않는 콘솔 작업), 토큰을 그대로 백도어 로그인으로 남김(토큰 유출이 곧 패널 유출).

## R18. 첫 설정과 재등록 절차

- **Decision**:
  - `POST /api/admin/setup/start`가 토큰을 확인하고 새 TOTP 비밀 값과 10분짜리 등록 티켓을 메모리에 만든다. 응답은 티켓, base32 비밀 값, otpauth URI다.
  - `POST /api/admin/setup/complete`가 티켓, 새 비밀번호, 확인 코드를 받아 한 트랜잭션에서 자격 정보 행을 만든다. 이미 행이 있으면 409 `conflict`다. 성공하면 감사 기록 `admin.setup`을 남기고 세션을 발급한다.
  - 재등록은 세션이 필요하다. `POST /api/admin/credentials/totp/start`가 세션에 묶인 티켓과 새 비밀 값을 만들고, `POST /api/admin/credentials/totp/complete`가 현재 코드와 새 코드를 함께 확인한 뒤 바꾼다.
  - 등록 티켓은 최대 8개까지 메모리에 둔다. 넘치면 가장 오래된 티켓을 버린다. 재시작하면 사라진다.
  - 웹은 otpauth URI를 `qrcode` 패키지로 화면 안에서 QR 이미지(data URL)로 그린다. 외부 QR 서비스로 비밀 값을 보내지 않는다. 휴대폰 한 대로 쓸 때를 위해 비밀 값을 직접 입력용 키로도 보여 주고 복사할 수 있게 한다.
- **Rationale**: 비밀번호와 인증 앱을 한 번에 저장해야 "둘 중 하나만 설정된" 상태가 생기지 않는다(FR-001a). 티켓은 토큰을 다시 보내지 않고 두 단계를 잇는다. 재등록에 현재 코드를 요구해 세션만 훔친 사람이 2단계를 바꾸지 못하게 한다.
- **Alternatives considered**: 단계별로 저장(중간 상태가 생김), 서버에서 QR 이미지 생성(api에 의존성 추가, 웹에서 그려도 비밀 값은 이미 응답에 있음).
