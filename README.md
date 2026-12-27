[![Release PR](https://github.com/kdm1jkm/ttscore/actions/workflows/release-pr.yml/badge.svg)](https://github.com/kdm1jkm/ttscore/actions/workflows/release-pr.yml)
[![Verify](https://github.com/kdm1jkm/ttscore/actions/workflows/verify.yml/badge.svg)](https://github.com/kdm1jkm/ttscore/actions/workflows/verify.yml)
[![Version](https://img.shields.io/github/v/tag/kdm1jkm/ttscore?sort=date&label=version)](https://github.com/kdm1jkm/ttscore/tags)
[![License](https://img.shields.io/github/license/kdm1jkm/ttscore)](LICENSE)

# TTScore

계정 없이 링크로 입장해 참가자, 대진, 점수를 실시간으로 공유하는 탁구 경기방 앱.

## 구조

- React Router SPA: HTTP로 경기방 관리, WebSocket으로 실시간 점수 수신
- Hono API: SQLite에 경기 결과 저장
- 실시간 서버: 방별 연결과 세트 내 포인트 관리
- 공통: 세 앱이 공유하는 경기 규칙과 메시지 계약

## 실행

Node.js 24, pnpm 11.7.0 필요.

```sh
pnpm install --frozen-lockfile
pnpm dev
```

- 개발 서버: `http://localhost:5173` (API `8080`, 실시간 서버 `8081`)
- 로컬 DB: `.data/dev.sqlite`
- 검증: `pnpm verify`

## 문서

- [아키텍처와 데이터 경로](docs/architecture.md)
- [배포 및 백업 복구](docs/deployment.md)
- [테스트 가이드](docs/testing.md)

## 라이선스

[GNU AGPL-3.0](LICENSE)
