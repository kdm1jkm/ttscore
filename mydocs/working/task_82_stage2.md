# Task #82 Stage 2 완료 보고서 — 개발·운영 서버 포트 검증

GitHub Issue: [#82](https://github.com/kdm1jkm/ttscore/issues/82)
구현계획서: [`task_82_impl.md`](../plans/task_82_impl.md)
Stage: 2

## 단계 목적

Task #82의 계산 포트 `10082`를 사용해 `pnpm dev -p 10082`와
`pnpm start -p 10082`가 지정된 동일 포트에서 HTTP 요청을 수신하는지 확인한다.
각 검증 뒤 서버를 종료하고 포트 수신 프로세스가 남지 않는지 확인한다.

## 산출물

| 파일 | 변경 요약 |
|---|---|
| `mydocs/working/task_82_stage2.md` | 개발·운영 서버의 `10082` 포트 수신·종료 결과와 환경 보정 과정을 기록했다. |

## 본문 변경 정도 / 본문 무손실 여부

저장소의 추적 파일은 수정하지 않았다. 처음 검증에 필요한 `node_modules`가 없어
lockfile 기준으로 `pnpm install`을 실행했으며, 설치 결과와 Next.js 빌드 산출물은
로컬 전용·Git 무시 대상이다. 개발·운영 서버 프로세스는 검증 후 모두 종료했다.

## 검증 결과

실행 명령:

```powershell
pnpm install
pnpm dev -p 10082
Invoke-WebRequest http://127.0.0.1:10082
Get-NetTCPConnection -LocalPort 10082 -ErrorAction SilentlyContinue
pnpm build
pnpm start -p 10082
Invoke-WebRequest http://127.0.0.1:10082
Get-NetTCPConnection -LocalPort 10082 -ErrorAction SilentlyContinue
```

결과:

- OK — 처음에는 `node_modules`가 없어 `next`를 찾지 못했으므로 `pnpm install`을 실행했다. lockfile은 최신 상태였고 패키지 454개가 설치됐다.
- OK — `pnpm dev -p 10082`가 Next.js 16.2.10으로 `http://localhost:10082`에서 준비됐고, `GET /`가 HTTP 200을 반환했다.
- OK — 개발 서버 종료 후 `10082` 수신 프로세스 수가 `0`이었다.
- OK — 일반 권한의 첫 `pnpm build`는 pnpm 저장소 DB 파일 권한 오류로 시작되지 않았으나, 권한 상승 재실행에서 컴파일·TypeScript·정적 페이지 4개 생성이 모두 통과했다.
- OK — `pnpm start -p 10082`가 `http://localhost:10082`에서 준비됐고, `GET /`가 HTTP 200을 반환했다.
- OK — 운영 서버 종료 후 `10082` 수신 프로세스 수가 `0`이었다.
- OK — 검증 종료 후 저장소 working tree가 clean이다.

## 잔여 위험

- 실제 검증은 현재 Task #82의 포트 `10082`에 한정했다. 다른 Issue 번호에서 같은 공식이 유효한지는 문서 규칙과 포트 범위 조건으로 관리한다.
- pnpm 저장소 권한에 따라 `pnpm build`가 일반 권한에서 시작되지 않을 수 있다. 제품 빌드 실패가 아닌 로컬 실행 권한 문제로 확인했으며, 최종 보고서에 검증 환경을 남긴다.

## 다음 단계 영향

- Stage 3은 `README.md`, `mydocs/manual/task_workflow_guide.md`, `mydocs/skills/task-start/SKILL.md`와 저장소 실행 안내를 교차 검색해 공식·명령 형식·Supabase 포트 구분을 확인한다.
- 현재 `10082`를 수신 중인 서버는 없으며, Stage 3에서 추가 서버 실행은 필요하지 않다.

## 승인 요청

- Stage 2의 개발·운영 서버 수신·종료 검증과 `pnpm build` 결과를 승인하면 Stage 3 문서 일관성·통합 검증으로 진행한다.
