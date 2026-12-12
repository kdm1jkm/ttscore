# Quickstart: 운영자 관리 패널 검증

## 준비

- Node.js 24, pnpm 11.7.0, `pnpm install --frozen-lockfile` 완료 상태.
- 로컬 개발 서버는 `ADMIN_TOKEN`을 환경 변수에서 그대로 넘긴다. 검증용 값을 정해 실행한다.

```bash
ADMIN_TOKEN=local-admin-token-for-quickstart pnpm dev
```

브라우저에서 http://localhost:5173/admin 을 연다. 개발 프록시는 `/api` 요청의 Host를 유지한다. 그래야 관리 API의 Origin 검사가 브라우저 주소와 맞는다([research.md](research.md) R4). 검증이 끝나면 Ctrl+C로 세 서버를 모두 종료한다.

## 자동 검증

```bash
pnpm verify
```

계층 경계, 타입, 전체 테스트, 빌드를 확인한다. 관리 기능 테스트는 아래 파일에 있다.

- `apps/api/test/admin-auth.test.ts`: 첫 설정, 비밀번호 + TOTP 로그인, 코드 재사용 거부, 토큰 무력화, 토큰 교체 초기화, 비밀번호 변경·재등록, 세션 만료, 잠금, Origin 검사, 캐시·색인 헤더, 토큰 미설정 거부
- `apps/api/test/admin-crypto.test.ts`: TOTP RFC 6238 시험 벡터, scrypt 해시 형식, 비밀 값 암복호화, 검증 동시 제한
- `apps/api/test/admin-resources.test.ts`: 목록 순서·커서·검색·대회 소속 제외, 삭제·감사 기록·이미 없음, 통계 구간
- `apps/realtime/test/admin-internal.test.ts`: `/internal/stats` 숫자, `/internal/rooms/:roomId/evict`의 4004 종료
- `packages/protocol/test/http.test.ts`: 관리 계약 스키마
- `apps/web/test/admin-*.test.ts`: 화면 모델(날짜 범위 변환, 표시 문구, 종류별 링크)

## 수동 시나리오

계약 세부는 [contracts/admin-http.md](contracts/admin-http.md)와 [contracts/realtime-internal.md](contracts/realtime-internal.md)를 따른다.

1. **첫 설정**: 새 데이터로 `/admin`을 열면 토큰 입력 화면이 보인다. 토큰을 넣고 비밀번호를 두 번 입력한 뒤, 인증 앱으로 QR을 찍거나 직접 입력 키를 넣고 앱의 코드를 입력한다. 패널이 바로 열린다(US1-2, US1-3).
2. **로그인 거부**: 로그아웃한 뒤 틀린 비밀번호나 틀린 코드로 5번 로그인한다. 6번째부터는 올바른 값도 "잠시 후 다시 시도" 안내로 거부된다(US1-6, US1-8). 토큰으로 첫 설정을 다시 시작하려 해도 거부된다(US1-4).
3. **로그인**: 개발 서버를 다시 시작해 잠금을 풀거나 15분을 기다린 뒤 비밀번호와 코드로 로그인한다. 사용 현황, 검색 양식, 방 목록이 보인다(US1-5).
4. **비밀번호 변경·재등록**: 패널에서 비밀번호를 바꾸고, 인증 앱을 다시 등록한다. 이후 새 값으로만 로그인된다(US1-10, US1-11).
5. **토큰 교체 초기화**: 개발 서버를 다른 `ADMIN_TOKEN`으로 다시 시작한다. `/admin`이 첫 설정 화면으로 돌아오고 api 로그에 초기화 경고가 남는다(US1-12).
6. **목록과 더 보기**: 홈에서 방을 21개 이상 만든다. 패널 목록이 최신순 20개로 시작하고, '더 보기'로 나머지가 중복 없이 붙는다(US2-1, US2-2).
7. **검색**: 이름 일부와 날짜 범위로 걸러 해당 방만 남는지 본다(US2-4, US2-5).
8. **코드 확인**: 한 방의 편집 코드를 복사해 새 창에서 `/r/{code}`로 들어가 편집 권한으로 열리는지 본다(US2-7).
9. **사용 현황**: 한 방에서 경기 결과를 하나 확정한 뒤 패널을 새로 고친다. 오늘 날짜의 생성 수와 쓰인 수가 맞는지, 그 방을 열어 둔 창 수만큼 실시간 숫자가 보이는지 확인한다(US4).
10. **삭제**: 다른 창에서 그 방을 열어 둔 채 패널에서 삭제를 확정한다. 열어 둔 창이 곧바로 '찾을 수 없음'으로 바뀌고, 목록에서 빠지며, 같은 링크로 다시 들어가도 '찾을 수 없음'이다(US3).
11. **감사 기록**: `.data/dev.sqlite`의 `admin_audit_log`에 방금 삭제한 방 한 건이 있는지 확인한다(US3-6).
12. **로그아웃**: 로그아웃 후 새로 고치면 로그인 양식만 보인다(US1-9).
13. **휴대폰 폭**: 브라우저 폭을 360px로 줄여 모든 동작을 가로 스크롤 없이 쓸 수 있는지 본다(FR-026).
14. **CSRF**: 다른 origin에서 `fetch("http://localhost:5173/api/admin/resources/room/<id>", { method: "DELETE", credentials: "include" })`를 보낸다. 쿠키가 실리지 않거나 `403 forbidden`으로 거부되는지 본다(SC-005).
