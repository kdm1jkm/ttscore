# Task #136 Stage 3 단계 보고서 — 로컬 private Realtime 통합 검증

GitHub Issue: [#136](https://github.com/kdm1jkm/ttscore/issues/136)
구현계획서: [`task_136_impl.md`](../plans/task_136_impl.md)
Stage: 3

## 단계 목적

Stage 2의 실패 진단 보강이 로컬 Supabase private Realtime, anonymous Auth, direct Broadcast, 개발·production Next.js 실행 표면을 깨지 않는지 확인한다. 검증 종료 시 서버, tmux 세션, Docker 컨테이너와 port `10136`을 남기지 않는다.

## 산출물

| 파일 | 변경 요약 |
|---|---|
| `mydocs/working/task_136_stage3.md` | 로컬 Supabase, 개발 서버, production build/start, 브라우저 검증 한계와 cleanup 결과 기록 |

## 본문 변경 정도 / 본문 무손실 여부

Stage 3에서는 제품 코드와 공식 문서를 추가 수정하지 않았다. 로컬 검증을 위해 `.env.local`이 생성됐지만 Git 추적 대상이 아니며, `ttscore-supabase-136` Compose project와 port `10136` 검증 자원은 종료·정리했다.

## 검증 결과

### 로컬 Supabase 계약 검증

실행 명령:

```powershell
corepack pnpm env:local
corepack pnpm supabase:up -- -p ttscore-supabase-136
corepack pnpm supabase:verify -- -p ttscore-supabase-136
```

결과:

- 최초 `corepack pnpm supabase:up -- -p ttscore-supabase-136`는 `.env.local`이 없어 실패했다.
- `corepack pnpm env:local`로 local-only `.env.local`을 생성한 뒤 같은 project명으로 재실행해 Supabase stack이 정상 기동했다.
- OK: `supabase:verify`가 JSONB 호환, direct Broadcast, partition-independent room saves, anonymous auth, receive-only private Realtime 검증을 통과했다.
- 참고: 검증 스크립트가 의도적으로 Realtime current-day partition 제거 시나리오를 확인하며 `경기방은 저장했지만 실시간 변경 알림을 보내지 못했습니다. server Realtime Broadcast publisher returned CHANNEL_ERROR` 경고를 출력했다. 최종 결과는 pass였다.

### 개발 서버 HTTP surface

실행 명령:

```powershell
corepack pnpm dev -p 10136
Invoke-WebRequest -Uri "http://127.0.0.1:10136" -UseBasicParsing
```

결과:

- OK: tmux session `ttscore-136-dev`에서 dev 서버를 실행했다.
- OK: `http://127.0.0.1:10136`이 HTTP 200으로 응답했다.
- OK: production 검증 전 dev 서버를 종료했고 port `10136` listener가 없음을 확인했다.

### Production build/start surface

실행 명령:

```powershell
corepack pnpm build
corepack pnpm start -p 10136
Invoke-WebRequest -Uri "http://127.0.0.1:10136/health" -UseBasicParsing
```

결과:

- OK: Next.js 16.2.10 production build가 성공했다.
- OK: tmux session `ttscore-136-prod`에서 production server를 실행했다.
- OK: `GET /health`가 HTTP 200과 `{"status":"ok"}` 본문으로 응답했다.

### Browser surface

실행 명령:

```powershell
npx playwright install chrome
npm install playwright@1.61.1 --no-save  # 저장소 밖 임시 경로에서 실행
node local-detailed-smoke.cjs
node local-winner-smoke2.cjs
```

결과:

- 최초 Playwright MCP는 Chrome 실행 파일 부재로 시작하지 못했고, `npx playwright install chrome`도 권한 문제로 실패했다.
- 시스템 Edge 실행 파일 `C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe`를 확인한 뒤 저장소 밖 임시 경로 `C:\Users\kdm1j\AppData\Local\Temp\opencode\pw-smoke`에 `playwright@1.61.1`을 `--no-save`로 설치해 headless Edge smoke를 수행했다.
- OK: 상세 점수 방 `ULW Local 136 Detailed`에서 편집 링크의 `+ 1점 추가` 후 조회 링크 현황 화면이 새로고침 없이 `1-0` set 결과를 포함했다. `LOCAL_DETAILED_BEFORE_HAS_1_0_SET=false`, `LOCAL_DETAILED_AFTER_HAS_1_0_SET=true`.
- OK: `세트 점수만` 방 `ULW Local 136 Winner Pass3`에서 편집 링크의 Alpha `선택` 후 조회 링크 현황 화면이 새로고침 없이 `M1 1:0`과 `+1 1 - 0`을 포함했다.

### Cleanup

실행 명령:

```powershell
corepack pnpm supabase:down -- -p ttscore-supabase-136
Get-NetTCPConnection -LocalPort 10136 -State Listen -ErrorAction SilentlyContinue
docker ps --filter "name=ttscore-supabase-136" --format "{{.Names}}"
tmux list-sessions
Remove-Item -LiteralPath "C:\Users\kdm1j\AppData\Local\Temp\opencode\pw-smoke" -Recurse -Force
git status --short
```

결과:

- OK: `ttscore-supabase-136` 컨테이너와 네트워크가 제거됐다.
- OK: port `10136` listener가 남지 않았다.
- OK: tmux session이 남지 않았다.
- OK: 임시 Playwright 환경 `pw-smoke`를 삭제했다.
- OK: Git 추적 파일 변경은 없고, 에이전트 실행 산출물 `.omo/`만 미추적 상태로 남았다.

## 잔여 위험

- 실제 운영 배포본의 두 세션 smoke는 Stage 4에서 별도 확인해야 한다.
- `.env.local`은 로컬 검증을 위해 생성된 Git 제외 파일이다. 이후 로컬 검증 재실행에 사용할 수 있으나 커밋하지 않는다.
- Playwright MCP를 사용하려면 Chrome 설치 또는 별도 agent-browser 준비가 필요하다. 이번 Stage의 브라우저 검증은 임시 Playwright+Edge 조합으로 대체했다.

## 다음 단계 영향

- Stage 4는 운영 환경에서 Anonymous Sign-ins, private channel, 배포 secret 적용 상태를 비밀값 없이 확인하고 실제 두 브라우저 smoke로 Stage 3의 브라우저 한계를 보완한다.
- `docs/deployment.md`에는 private Realtime 운영 사전 조건과 배포 후 두 세션 Realtime smoke 절차를 반복 가능하게 보강한다.

## 승인 기록

- 작업지시자의 현재 지시 `ulw pr 직전까지`에 따라 Stage 3 종료 뒤 Stage 4와 최종 보고로 연속 진행한다.
