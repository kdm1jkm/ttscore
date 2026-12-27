# 테스트 가이드

Node.js 24와 pnpm 11.7.0 환경에서 `pnpm verify`는 Biome, 각 워크스페이스의 타입 검사, 전체 테스트, 웹 SPA 빌드를 차례로 실행한다. 단일 테스트 파일은 저장소 루트에서 `node --test 파일경로`로 실행한다.

| 명령 | 검증 범위 |
| --- | --- |
| `pnpm test:domain` | 경기와 세트 점수, 순위, 대회 DSL 등 순수 도메인 규칙 |
| `pnpm test:protocol` | 요청과 응답, 실시간 메시지 계약 |
| `pnpm test:api` | HTTP 권한, 저장, 백업 등 SQLite 백엔드 동작 |
| `pnpm test:realtime` | 실시간 서버와 방별 동기화 |
| `pnpm test:web` | 프론트엔드 동작 |
| `node --test "tests/**/*.test.ts"` | 계층 의존성, 배포 파일 계약, 로컬 포트 선택 |

제품 테스트는 각 워크스페이스의 `test/`에 두고 파일명은 대상이 드러나는 `*.test.ts`로 작성한다. 루트의 아키텍처 검사는 공유 계층의 Node, DB, UI 의존, 웹의 서버 런타임 의존, API와 실시간 계층 간의 상대 전용 라이브러리 사용을 검사한다. 배포 테스트는 내부 경로 차단, 라우팅, 볼륨, 상태 검사, 종료 유예 계약을 확인한다.

## 커버리지와 변이 테스트

`pnpm test:coverage`는 전체 줄 70%, 분기 60%를, `pnpm test:coverage:core`는 도메인 소스의 줄 90%, 분기 80%를 검사한다. `pnpm test:mutation`은 도메인의 점수, 방 모델, 결과 검증, 방 명령을 변형하여 도메인 테스트의 검출력을 측정한다. 이 세 명령은 기본 검증과 별도로 실행하며, CI의 `core-quality` 작업이 `dev -> main` 릴리즈 PR을 제외한 PR과 `main`/`dev` push에서 실행한다. 변이 테스트는 살아남은 변이(survived mutant)가 하나라도 있으면 실패한다.
