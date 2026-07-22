# Task #137 Stage 2 완료보고서

GitHub Issue: [#137](https://github.com/kdm1jkm/ttscore/issues/137)
구현계획서: [`task_137_impl.md`](../plans/task_137_impl.md)
Stage: 2

## 단계 목적

계산 포트 `10137`에서 로컬 Supabase, 개발 서버, production 서버를 사용해 진행 중 상세 점수의 edit/view 큰 점수 표시를 실제 경로로 확인한다.

## 산출물

| 파일 | 변경 요약 |
|---|---|
| `mydocs/working/task_137_stage2.md` | 로컬 Supabase, dev/start 서버, 브라우저·HTTP 스모크 결과를 기록했다. |

## 본문 변경 정도 / 본문 무손실 여부

코드 변경 없음. Stage 1 산출물을 실행 환경에서 검증했다.

## 검증 결과

실행 명령:

```bash
corepack pnpm build
corepack pnpm env:local -- --force
corepack pnpm supabase:up -- -p ttscore-supabase-137
corepack pnpm supabase:verify -- -p ttscore-supabase-137
corepack pnpm dev -p 10137
corepack pnpm start -p 10137
corepack pnpm supabase:down -- -p ttscore-supabase-137
git diff --check
```

결과:

- OK: `corepack pnpm build` 통과. Next.js 16.2.10 production build, TypeScript, static page generation 완료.
- OK: `.env.local`을 local-only 값으로 재생성했다. API `http://127.0.0.1:8000`, DB `127.0.0.1:54322`.
- OK: `ttscore-supabase-137` Compose project가 정상 기동했고 `supabase:verify -- -p ttscore-supabase-137`가 JSONB, room save, anonymous auth, receive-only Realtime 검증을 통과했다.
- OK: `supabase:verify` 중 direct Broadcast publisher가 `CHANNEL_ERROR`를 반환했지만 스크립트 최종 결과는 `Local Supabase JSONB, direct Broadcast, partition-independent room saves, anonymous auth, and receive-only Realtime passed.`로 종료했다. 새로고침 후 영속 snapshot 검증에는 영향 없었다.
- OK: `corepack pnpm dev -p 10137` 기동. 브라우저에서 새 방을 만들고 Alice/Bob 상세 점수 경기 생성. 서버 액션으로 Alice 점수 `1` 저장 후 새로고침하자 edit 입력 화면 세트 탭과 점수판이 `1:0`을 표시했다.
- OK: 조회 access code `AZ-G0RMmfuSrEj4cGUNRXQ`로 `/r/AZ-G0RMmfuSrEj4cGUNRXQ/m/1`을 열었고 read-only 큰 점수판이 `Alice 1 : Bob 0`, 세트 탭이 `1세트 현재 1:0`을 표시했다.
- OK: `corepack pnpm start -p 10137` 기동. HTTP/SSR 확인에서 production read-only route가 같은 `1:0` 내용을 반환했다.
- MISS: production route를 JavaScript 활성 Chromium으로 열면 본문이 `This page couldn’t load`로 바뀌었다. 캡처된 콘솔 오류는 `style-src 'self' 'nonce-...'` CSP가 inline style 적용을 차단한다는 내용이었다. Stage 1~2에서 CSP 파일은 수정하지 않았고, production SSR HTML은 `1:0`을 포함했다. 이 현상은 본 task의 점수 연결과 별개인 기존 production hydration/CSP 위험으로 분리한다. [INFERENCE]
- OK: `corepack pnpm supabase:down -- -p ttscore-supabase-137`로 모든 로컬 Supabase 컨테이너와 네트워크를 제거했다.
- OK: `task137-dev`, `task137-start` hub process는 모두 종료 상태다.
- OK: `git diff --check` 출력 없음.

## 잔여 위험

- production Chromium hydration/CSP 오류는 본 task에서 수정하지 않았다. 점수 연결은 dev 브라우저와 production SSR에서 확인했지만, production JavaScript 활성 브라우저 스모크는 해당 기존 위험 때문에 완전 성공으로 기록하지 않는다.
- 운영 `https://ttscore.kro.kr` 확인은 #136 복구와 운영 접근 가능성에 종속된다.

## 다음 단계 영향

- Stage 3에서 전체 `pnpm test`, `pnpm build`, 최종 보고서를 정리한다.
- 최종 보고서의 검증 한계에 production hydration/CSP 오류와 운영 Realtime 종속성을 분리해 기록한다.

## 승인 요청

- 작업지시자가 "PR 직전까지 승인"을 명시했으므로 Stage 2 산출물과 검증 결과를 기록하고 Stage 3로 연속 진행한다.
