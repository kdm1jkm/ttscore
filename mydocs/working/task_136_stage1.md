# Task #136 Stage 1 단계 보고서 — 운영 Realtime 수신·발행 경계 진단

GitHub Issue: [#136](https://github.com/kdm1jkm/ttscore/issues/136)
구현계획서: [`task_136_impl.md`](../plans/task_136_impl.md)
Stage: 1

## 단계 목적

운영에서 저장된 경기 결과가 열린 입력 화면과 조회 화면에 새로고침 없이 반영되지 않는 증상을 수신 인증, private channel 구독, 서버 direct Broadcast 발행, DB 저장 보존 경계로 분리한다. 이 단계에서는 운영 설정·DB·배포를 변경하지 않고, 비밀값 없는 근거로 Stage 2의 최소 구현 범위를 확정한다.

## 산출물

| 파일 | 변경 요약 |
|---|---|
| `mydocs/working/task_136_stage1.md` | Issue #136, 수행계획서, 현재 코드와 문서 기준의 읽기 전용 Realtime 경계 진단 기록 |

## 본문 변경 정도 / 본문 무손실 여부

제품 코드와 공식 문서는 수정하지 않았다. 이번 Stage는 비밀값 없는 조사와 단계 보고서 작성만 수행했다. 운영 Supabase Dashboard, 배포 플랫폼 secret, SQL Editor, migration repair, 재배포는 실행하지 않았다.

## 진단 결과

### 증상 분리

- Issue #136 본문은 2026-07-19 운영 `https://ttscore.kro.kr` 검증에서 세부 점수 `1:0`과 `세트 점수만` 승자 선택이 DB에는 저장됐지만 열린 화면에는 즉시 반영되지 않았고, 새로고침 뒤 영속 결과가 확인됐다고 기록한다.
- 따라서 현재 우선 원인은 경기방 저장 실패가 아니라 Realtime 수신 또는 발행 실패다.
- Issue 본문은 Task #118 운영 검증 당시 Anonymous Sign-ins 비활성 가능성을 명시한다. 현재 클라이언트는 세션이 없으면 anonymous sign-in 뒤 authenticated private channel을 구독하므로, 운영 Anonymous Sign-ins가 꺼져 있으면 channel 생성 전 중단될 수 있다.
- 최신 Broadcast 경로는 DB RPC가 아니라 서버 전용 publisher가 담당한다. 따라서 브라우저 비수신만으로는 anonymous auth 실패, subscribe 실패, 서버 `SUPABASE_SECRET_KEY` 누락·오적용, direct Broadcast HTTP 실패를 구분할 수 없다.

### 현재 코드 경계

| 경계 | 현재 동작 | Stage 2 판단 |
|---|---|---|
| 클라이언트 session 확보 | `src/app/r/[roomCode]/_live/supabase-room-realtime.ts`가 기존 session을 확인하고 없으면 `signInAnonymously()`를 호출한다. | `getSession` 오류와 anonymous sign-in 오류를 비민감 code로 구분해야 한다. |
| private channel 인증 | token을 `supabase.realtime.setAuth(accessToken)`에 전달한 뒤 `private: true` channel을 만든다. | `setAuth` 실패가 현재 `.catch(() => {})`로 삼켜지므로 진단 callback 또는 동등한 관측 경계가 필요하다. |
| event 구독 | `room:provisional`, `room:authoritative`, `room:rejected` 3개 event를 구독한다. | `CHANNEL_ERROR`, `TIMED_OUT`, `CLOSED` subscribe status와 error를 구분하는 테스트가 필요하다. |
| 서버 발행 | `src/server/data/realtime-publisher.ts`가 `SUPABASE_SECRET_KEY`로 `/realtime/v1/api/broadcast/...`에 private event를 POST한다. | HTTP status와 단계만 분류하고 URL·key·token·payload 원문은 오류에 포함하지 않는다. |
| DB 저장 보존 | `RoomApplicationService`는 provisional·authoritative delivery를 `sent`/`failed`로 반환하고 저장 성공을 rollback하지 않는다. | 이 의미는 유지하며 회귀 테스트로 고정한다. |

### 운영 설정 확인 경계

이번 터미널 세션에서 secret 값이나 Dashboard 화면을 출력하지 않기 위해 운영 Supabase와 배포 플랫폼 UI 직접 조회는 수행하지 않았다. 대신 Stage 4에서 작업지시자 승인 범위 안에서 다음 상태만 비밀값 없이 확인·기록한다.

| 항목 | 기록할 값 | 기록하지 않을 값 |
|---|---|---|
| Supabase Auth | Anonymous Sign-ins 활성 여부 | project ref, token, 사용자 식별 정보 |
| Realtime | public channel 비활성, private channel 사용 여부 | 내부 policy 원문 중 식별값·비밀값 |
| Broadcast 정책 | authenticated의 private `room:%` Broadcast 수신 허용 여부 | 실제 room UUID, access code |
| 배포 환경 | `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SECRET_KEY` 이름과 적용 environment | 값, key 일부, URL query, secret 원문 |
| 앱 배포 | 설정 변경 후 재배포 적용 여부 | 배포 로그의 secret 포함 원문 |

## 검증 결과

실행 명령:

```powershell
gh issue view 136 --json title,body,state,labels,comments
node --version
corepack pnpm --version
git status --short --branch
git diff --check
```

결과:

- OK: Issue #136 본문에서 저장 성공과 열린 화면 Realtime 비수신 증상이 분리돼 있음을 확인했다.
- OK: `.env.example`의 운영 환경 변수 계약은 `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SECRET_KEY` 이름을 사용한다.
- OK: Node `v24.18.0`, `corepack pnpm 11.7.0`을 확인했다. 직접 `pnpm --version`은 이 환경의 pnpm shim이 `packages field missing or empty` 오류를 냈으므로 이후 검증은 `corepack pnpm` 또는 `node_modules/.bin/*.CMD`를 우선 사용한다.
- OK: `git diff --check`는 구현계획서 작성 후 통과했다.
- 참고: `git status --short --branch`는 `local/task136`이 `origin/main`보다 2커밋 앞서 있고, 에이전트 실행 산출물로 보이는 미추적 `.omo/`가 있음을 보여줬다. `.omo/`는 stage하지 않는다.

## Stage 2 구현 범위

- 클라이언트 Realtime adapter에 auth/session, anonymous sign-in, `setAuth`, subscribe 실패를 구분하는 비민감 진단 경계를 추가한다.
- 서버 publisher에 HTTP Broadcast 실패 단계와 status를 포함하는 비민감 오류 분류를 추가한다.
- 기존 DB 저장 보존 정책과 delivery `sent`/`failed`/`skipped` 의미는 바꾸지 않는다.
- public channel, SQL 변경, migration repair, Realtime Replay recovery, UI 개편, #137 렌더링 결함은 포함하지 않는다.

## 잔여 위험

- 운영 Dashboard와 배포 플랫폼의 실제 현재 상태는 이 Stage에서 터미널로 출력하지 않았다. Stage 4 운영 smoke 전 변경 전 상태를 비밀값 없이 확인해야 한다.
- 운영에서 Realtime internal service log를 볼 수 없으면 hosted Supabase 내부 원인은 단계·status 수준으로만 분류할 수 있다.
- 운영 합성 방을 만들면 앱에 삭제 기능이 없을 수 있으므로 Stage 4에서 잔류 영향을 보고해야 한다.

## 다음 단계 영향

- Stage 2는 새 구조를 도입하지 않고 현재 구조의 침묵 실패 지점만 테스트 우선으로 관측 가능하게 만든다.
- Stage 3 로컬 검증은 anonymous Auth, private channel, direct Broadcast HTTP route가 모두 준비된 상태에서 두 세션 상세 점수·세트 점수만 수렴을 확인한다.
- Stage 4 운영 정합화는 Stage 1의 항목별 확인표를 사용해 비밀값 없이 변경 전후 상태와 smoke 결과를 기록한다.

## 승인 기록

- 작업지시자의 현재 지시 `ulw pr 직전까지`에 따라 Stage 1 종료 뒤 Stage 2로 연속 진행한다.
