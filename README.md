[![Release PR](https://github.com/kdm1jkm/ttscore/actions/workflows/release-pr.yml/badge.svg)](https://github.com/kdm1jkm/ttscore/actions/workflows/release-pr.yml)
[![Verify](https://github.com/kdm1jkm/ttscore/actions/workflows/verify.yml/badge.svg)](https://github.com/kdm1jkm/ttscore/actions/workflows/verify.yml)
[![Version](https://img.shields.io/github/v/tag/kdm1jkm/ttscore?sort=date&label=version)](https://github.com/kdm1jkm/ttscore/tags)
[![License](https://img.shields.io/github/license/kdm1jkm/ttscore)](LICENSE)

# TTScore

TTScore는 탁구 경기방을 만들고, 참가자들과 경기 결과를 실시간으로 공유하는 앱입니다.
별도 계정 없이 링크로 방에 들어와 참가자를 등록하고, 대진과 점수를 함께 관리할 수
있습니다.

## 이렇게 사용합니다

1. 홈에서 경기방을 만들고 공유 링크를 보냅니다.
2. 참가자를 등록하고 대진을 생성합니다.
3. 경기 중 점수를 입력합니다.
4. 참가자들은 같은 화면에서 현황과 순위를 확인합니다.

## 구조와 실행

React Router SPA가 HTTP로 경기방을 관리하고 WebSocket으로 실시간 점수를 받습니다. Hono API는 SQLite에 결과를 저장하고, 실시간 서버는 방별 연결과 세트 내 포인트를 관리합니다. 경기 규칙과 메시지 계약은 세 앱이 공유합니다.

Node.js 24와 pnpm 11.7.0을 준비한 후 저장소 루트에서 실행합니다.

```sh
pnpm install --frozen-lockfile
pnpm dev
```

브라우저에서 http://localhost:5173 을 엽니다. 개발 서버가 API(8080)와 실시간 서버(8081)로 요청을 전달합니다. 데이터는 `.data/dev.sqlite`에 보관되며 Ctrl+C로 세 서버를 함께 종료합니다. 전체 검증은 `pnpm verify`로 실행합니다.

운영 환경에서는 `.env.example`을 `.env`로 복사해 두 토큰을 설정한 뒤 `docker compose up -d --build`를 실행합니다.

- [아키텍처와 데이터 경로](docs/architecture.md)
- [배포 및 백업 복구](docs/deployment.md)
- [테스트 가이드](docs/testing.md)

## 버전

`main`에 반영될 때마다 `vYY.MMDD.R` 형식의 태그가 붙습니다. `R`은 한국 시간 기준으로 당일 `1`부터 시작하는 배포 순번입니다. 예를 들어 `v26.1227.1`은 2026년 12월 27일의 첫 번째 배포입니다. 화면 하단에서 현재 버전을 확인할 수 있습니다.

| 배포 | 주소 | 하단 표시 |
|---|---|---|
| 운영 (`main`) | https://ttscore.kr | `v26.1227.1` |
| 개발 (`dev`) | https://dev.ttscore.c.kdm1jkm.com | `dev \| 커밋` |
| PR 미리보기 | `pr-<번호>.ttscore.c.kdm1jkm.com` | `PR #번호 \| 커밋` |

## 라이선스

[GNU AGPL-3.0](LICENSE). 수정한 버전을 네트워크 서비스로 운영하면 그 소스도 같은 라이선스로 공개해야 합니다.
