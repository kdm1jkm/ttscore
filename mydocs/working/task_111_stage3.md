# 단계 보고서

GitHub Issue: [#111](https://github.com/kdm1jkm/ttscore/issues/111)
구현계획서: [`task_111_impl.md`](../plans/task_111_impl.md)
Stage: 3

## 단계 목적

포트 `10111`에서 개발 서버와 production start를 실행해 기본 로컬 Origin 및
환경변수 기반 추가 Origin의 실제 접근을 확인하고, HMR WebSocket 핸드셰이크와
서버 종료·포트 정리를 검증했다. 구현계획서의 마지막 통합 검증 단계다.

## 산출물

| 파일 | 변경 요약 |
|---|---|
| `mydocs/working/task_111_stage3.md` | 개발 서버, 추가 Origin, HMR, production start 및 포트 정리 결과를 기록했다. |

## 본문 변경 정도 / 본문 무손실 여부

코드 변경은 없으며 Stage 1의 설정과 Stage 2의 build 산출물을 통합 검증했다. 검증에
사용한 개인 주소는 저장소 파일이나 커밋에 기록하지 않았다.

## 검증 결과

실행 명령:

```bash
pnpm dev -p 10111
pnpm start -p 10111
curl.exe --http1.1 -H "Connection: Upgrade" -H "Upgrade: websocket" -H "Sec-WebSocket-Version: 13" -H "Origin: <추가 Origin>" http://localhost:10111/_next/webpack-hmr
git status --short
git diff --check
```

결과:

- 환경변수 미설정 상태의 `pnpm dev -p 10111`:
  - 개발 서버 준비 상태 `200`
  - `localhost` Origin 상태 `200`
  - `127.0.0.1` Origin 상태 `200`
  - 추가 Origin 요청 상태 `200`
  - `Blocked cross-origin request` 로그 없음
  - `PORT_10111_RELEASED=true`
- 추가 Origin 환경변수 설정 상태의 `pnpm dev -p 10111`:
  - 개발 서버 준비 상태 `200`
  - 추가 Origin 요청 상태 `200`
  - `/_next/webpack-hmr` WebSocket 응답 `HTTP/1.1 101 Switching Protocols`
  - `HMR_ORIGIN_HANDSHAKE=OK`
  - `Blocked cross-origin request` 로그 없음
  - `PORT_10111_RELEASED=true`
- HMR WebSocket 검증의 `curl` 종료 코드 `28`은 핸드셰이크 후 열린 WebSocket을
  5초 제한으로 종료하면서 발생했으며, 응답 헤더의 `101 Switching Protocols`를
  확인했으므로 핸드셰이크 자체는 성공으로 판정했다.
- 환경변수 설정 상태의 `pnpm start -p 10111`:
  - production start 준비 상태 `200`
  - Origin 요청 상태 `200`
  - `PORT_10111_RELEASED=true`
- `git status --short`: 브랜치 표기만 있고 추적 변경 없음.
- `git diff --check`: 경고 없이 통과.

## 잔여 위험

- 실제 개인 네트워크 장비에서의 브라우저 화면·HMR 체감 동작은 이 실행 환경에서
  재현하지 않았지만, 개발 서버 HTTP 접근과 HMR WebSocket Origin 핸드셰이크를
  대표 Origin으로 확인했다.
- `ALLOWED_DEV_ORIGINS` 값의 앞뒤 공백 정규화는 현재 구현 범위에 포함하지 않는다.

## 다음 단계 영향

- Stage 1~3의 코드·자동 검증·통합 검증이 모두 완료되었다.
- 다음은 최종 결과보고서 작성, 전체 상태 확인, PR 준비 단계다.

## 승인 요청

- Stage 3 산출물과 전체 검증 결과를 승인하면 최종 결과보고서 및 PR 준비 단계로
  진행한다.
