# Task #136 수행계획서

GitHub Issue: [#136](https://github.com/kdm1jkm/ttscore/issues/136)

## 목적

운영 환경에서 저장된 경기 결과가 입력 화면과 이미 열린 다른 조회 화면에 새로고침 없이 반영되도록 private Realtime 구독·발행 경로를 복구한다. 세부 점수와 `세트 점수만` 모드 모두에서 무계정 링크 사용자가 정상적으로 익명 인증을 거쳐 방별 private channel을 구독하고, provisional·authoritative·rejected 이벤트를 의도한 순서로 수신해야 한다.

DB 저장과 Realtime 전달을 분리한 현재 구조는 유지한다. 저장 성공을 Broadcast 성공으로 오인하지 않도록 인증, 구독, 서버 발행 실패를 비밀값 없이 식별할 수 있는 진단 경계를 보완하고, 운영 설정·배포 환경·저장소 문서가 같은 계약을 가리키게 한다.

## 배경

2026-07-19 `https://ttscore.kro.kr`에서 편집·조회 링크를 분리한 두 브라우저로 직접 검증했다. 세부 점수 `1:0`과 단판 승자 선택은 DB에 저장됐지만 열린 화면에는 반영되지 않았고, 새로고침 뒤에만 영속 결과가 나타났다. 로컬 Supabase에서는 같은 흐름의 Realtime 갱신이 동작했으므로 운영 환경에 한정된 인증·구독·발행 설정 불일치가 우선 조사 대상이다.

현재 `src/app/r/[roomCode]/_live/supabase-room-realtime.ts`는 기존 사용자 세션이 없으면 익명 로그인한 뒤 authenticated private channel을 구독한다. 그러나 Task #118의 운영 검증 기록에는 Anonymous Sign-ins가 비활성화돼 있다고 명시돼 있다. 또한 Task #118·#128 이후 DB 저장 RPC는 Broadcast를 직접 발행하지 않고, 애플리케이션의 서버 전용 publisher가 `SUPABASE_SECRET_KEY`를 사용해 provisional·authoritative·rejected 이벤트를 전송한다. 이 발행 실패는 저장 보존을 위해 delivery 상태로 격리되므로 수신 인증과 서버 발행을 각각 확인해야 한다.

참고 기준은 [배포 문서](../../docs/deployment.md), [Task #118 최종 보고서](../report/task_118_report.md), [Task #118 운영 검증](../working/task_118_stage3.md), [Task #128 최종 보고서](../report/task_128_report.md)다. 별도 이슈 #137의 읽기 전용 큰 점수 표시 결함은 본 task와 분리한다.

## 범위

### 포함

- 운영 Supabase Anonymous Sign-ins, private Realtime 접근, `authenticated`의 `room:%` Broadcast 수신 정책을 읽기 전용으로 대조
- 배포 플랫폼의 Supabase URL·publishable key·서버 전용 Secret Key 이름, 적용 환경, 재배포 상태 확인
- 익명 세션 생성, private channel 구독, 서버 Broadcast 발행의 실패 지점을 비민감 정보로 구분하는 진단 경계
- provisional·authoritative·rejected 이벤트의 topic, event name, payload 검증과 저장 delivery 상태 보존
- 세부 점수와 `세트 점수만` 모드의 입력·조회 두 세션 실시간 동기화 회귀 테스트
- 로컬 개발·production build와 운영 배포 후 사용자 흐름 스모크
- 운영 설정 계약과 `docs/deployment.md`의 사전 조건·배포 후 검증 절차 정합화
- 필요할 때 `docs/architecture.md`의 Realtime 실패·수렴 경계 정합화

### 제외

- public Realtime channel 활성화
- 서비스 키, 사용자 token, 운영 연결 문자열 또는 실제 접근 코드의 출력·문서화·클라이언트 노출
- 운영 DB 직접 SQL 수정, migration history repair, 사용자 데이터 삭제
- 근거 없이 Supabase schema나 Realtime 아키텍처를 전면 변경하는 작업
- 경기방 저장, revision CAS, 점수·순위 규칙 변경
- Realtime과 무관한 UI 개편
- 읽기 전용 상세 점수판의 진행 중 포인트 표시 결함(#137)
- hosted Supabase 내부 service log가 없으면 확인할 수 없는 관리형 Realtime 내부 구현 분석

## 설계 방향

- `public.rooms`를 최종 상태 SOT로 유지하고 Realtime은 provisional 전달과 authoritative 수렴을 담당하는 Task #128 계약을 유지한다.
- 수신 경로와 발행 경로를 분리 진단한다. 수신은 익명 세션 생성 → private channel 구독 → event parse 순서로, 발행은 서버 환경 검증 → direct Broadcast 응답 → delivery 상태 순서로 확인한다.
- 무계정 링크 사용자는 Supabase의 지원되는 Anonymous Sign-ins를 통해 `authenticated` 역할을 얻고 private `room:%` channel만 구독한다. 장애를 우회하기 위해 public channel을 허용하지 않는다.
- 진단 정보는 단계명, 비민감 오류 분류, Realtime 상태처럼 운영자가 조치할 수 있는 최소 정보만 남긴다. token, key, URL query, access code, room UUID와 사용자 데이터는 남기지 않는다.
- Broadcast 실패 시 DB 저장을 되돌리지 않는 현재 정책은 유지하되, 저장 성공과 전달 실패를 구분할 수 있어야 한다. 사용자-facing 오류가 필요한지는 Stage 1 근거로 최소 범위를 결정한다.
- 운영 설정 변경은 지원되는 Supabase Dashboard와 배포 플랫폼 secret 관리 기능만 사용한다. 변경 전 상태와 복구 경계를 기록하고 해당 Stage 승인 전에는 실제 설정을 변경하거나 재배포하지 않는다.
- 운영 schema drift가 발견되면 이번 task에서 즉석 SQL이나 migration을 만들지 않고 중단해 별도 범위 승인을 요청한다.
- Next.js 코드를 수정하기 전 `node_modules/next/dist/docs/`에서 현재 버전의 Server Actions, 환경 변수, client/server 경계 관련 문서를 확인한다.

## 문서 위치 판단

운영자가 반복 참조하는 Supabase 인증·private Realtime·배포 환경 사전 조건과 배포 후 검증 절차는 기존 공식 운영 문서인 `docs/deployment.md`에 둔다. Realtime 전달·실패·수렴의 제품 아키텍처 계약이 바뀌는 경우에만 기존 공식 아키텍처 문서인 `docs/architecture.md`를 최소 수정한다. 특정 운영 장애의 근거와 단계 결과는 `mydocs/working/`, 최종 요약은 `mydocs/report/`에 남기며 `mydocs/manual/`에는 추가하지 않는다.

| 파일 | 분류 | 대상 독자 | 선택 위치 | 대안 위치 | 선택 이유 |
|---|---|---|---|---|---|
| `docs/deployment.md` | 공식 운영·배포 문서 | 운영자·개발자 | `docs/` | `mydocs/manual/` | 운영 Supabase와 앱 배포의 반복 사전 조건·검증 절차가 이미 있는 공식 진실 원천이다. |
| `docs/architecture.md` | 공식 제품 아키텍처 문서 | 개발자·유지보수자 | `docs/` | `mydocs/tech/` | Realtime 실패·수렴 계약이 실제로 변경될 때만 기존 공식 아키텍처 설명을 갱신한다. |
| `mydocs/plans/task_136*.md`, `mydocs/working/task_136_stage*.md`, `mydocs/report/task_136_report.md` | 작업 산출물 | 작업지시자·내부 작업자·에이전트 | `mydocs/` | `docs/` | 특정 Issue의 계획, 운영 진단, 단계 결과와 최종 보고이므로 공식 제품 문서와 분리한다. |

## 예상 변경 파일

신규:

- `mydocs/plans/task_136.md`
- `mydocs/plans/task_136_impl.md`
- `mydocs/working/task_136_stage{N}.md`
- `mydocs/report/task_136_report.md`

수정 가능성이 높은 파일:

- `src/app/r/[roomCode]/_live/supabase-room-realtime.ts`
- `src/app/r/[roomCode]/_live/room-realtime-port.ts`
- `src/app/r/[roomCode]/_live/room-live-provider.tsx`
- `src/server/data/realtime-publisher.ts`
- `src/server/room-application-service.ts`
- `tests/domain/room/room-realtime-lifecycle.test.ts`
- `tests/domain/room/room-application-service.test.ts`
- `tests/integration/supabase/realtime-publish.test.ts`
- `tests/ui/room-access-ui.test.ts`
- `scripts/verify-local-supabase.mjs`
- `docs/deployment.md`
- `docs/architecture.md` — 아키텍처 계약이 실제로 변경될 때만 수정

이번 task 산출물:

- `mydocs/plans/task_136.md`
- `mydocs/plans/task_136_impl.md`
- `mydocs/working/task_136_stage{N}.md`
- `mydocs/report/task_136_report.md`

## 잠정 단계

- **Stage 1 — 운영 Realtime 수신·발행 경계 진단**
  - 운영 Anonymous Sign-ins, private channel 설정·정책, 배포 플랫폼 환경 변수 이름·적용 환경, 현재 앱 배포 상태를 비밀값 없이 읽기 전용으로 확인한다.
  - 익명 인증 실패, channel 구독 실패, 서버 direct Broadcast 실패 중 실제 원인을 분리하고 수정 범위를 확정한다.
  - 운영 설정·앱·DB를 변경하지 않고 조사 결과와 복구 전 상태를 단계 보고서에 기록한다.
- **Stage 2 — 실패 진단과 회귀 계약 보완**
  - Stage 1에서 확인한 실패 지점에 맞춰 클라이언트 구독과 서버 publisher에 최소 진단 경계를 추가한다.
  - 인증 실패·구독 실패·발행 실패·정상 전송을 구분하는 단위·계약 테스트를 보완한다.
  - DB 저장 성공과 Realtime delivery 상태를 분리하는 기존 정책 및 비밀값 비노출을 검증한다.
- **Stage 3 — 로컬 private Realtime 통합 검증**
  - 로컬 Supabase에서 무계정 익명 세션, private channel, provisional·authoritative·rejected 흐름을 검증한다.
  - 세부 점수와 `세트 점수만` 모드 각각에서 편집·조회 두 브라우저가 새로고침 없이 수렴하는지 확인한다.
  - Issue #136의 계산 포트 `10136`에서 개발 서버와 production build/start를 순차 검증하고 모든 서버·Compose·브라우저를 종료한다.
- **Stage 4 — 운영 설정 정합화와 배포 후 스모크**
  - 별도 단계 승인 후 Stage 1에서 확인한 Supabase Auth 또는 배포 플랫폼 설정만 최소 변경하고 필요한 앱 재배포를 수행한다.
  - private channel을 유지한 채 무계정 두 브라우저의 상세 점수·승자 전용 결과를 새로고침 없이 동기화한다.
  - 공식 배포·아키텍처 문서와 최종 회귀 검증을 정리하고 운영 합성 데이터·세션·검증 자원을 안전하게 정리한다.

## 검증 계획

### 단계별 검증

- Stage 1
  - 운영 Anonymous Sign-ins와 Realtime private channel 설정을 Dashboard에서 읽기 전용 확인
  - 배포 플랫폼에서 환경 변수의 이름·대상 환경·최근 배포 적용 여부만 확인하고 값은 출력하지 않음
  - 운영 두 브라우저에서 저장 전후 revision·새로고침 수렴과 비수신 증상 재확인
  - `pnpm exec supabase migration list --linked`와 `pnpm exec supabase db push --linked --dry-run`은 자격 증명·대상·승인을 확인할 수 있을 때만 실행
- Stage 2
  - `node --env-file-if-exists=.env --test tests/domain/room/room-realtime-lifecycle.test.ts tests/domain/room/room-application-service.test.ts tests/integration/supabase/realtime-publish.test.ts tests/ui/room-access-ui.test.ts`
  - 비밀값·token·접근 코드가 오류와 로그에 포함되지 않는지 정적·단위 테스트
  - 관련 Next.js 16.2.10 문서와 client/server 환경 변수 경계 대조
- Stage 3
  - `pnpm supabase:up -- -p ttscore-supabase-136`
  - `pnpm supabase:verify -- -p ttscore-supabase-136`
  - `pnpm dev -p 10136`
  - `pnpm build`
  - `pnpm start -p 10136`
  - 세부 점수·`세트 점수만` 각각의 편집·조회 두 브라우저 Realtime 시나리오
  - `pnpm supabase:down -- -p ttscore-supabase-136`와 포트 `10136` listener·잔류 컨테이너·브라우저 세션 없음 확인
- Stage 4
  - 변경 전후 운영 Anonymous Sign-ins, private channel 설정, 배포 환경 적용 상태 확인
  - 운영 provisional·authoritative·rejected Broadcast와 두 브라우저 수신 확인
  - 운영 상세 점수·`세트 점수만` 저장, 즉시 반영, 새로고침 후 영속 상태 일치 확인
  - 운영 비밀값·접근 코드·사용자 데이터가 명령 출력과 작업 문서에 남지 않았는지 확인

### 통합 검증

- 별도 계정 생성 없이 편집·조회 링크를 연 브라우저가 authenticated private room channel을 구독한다.
- 세부 점수와 `세트 점수만` 결과가 입력 화면과 이미 열린 다른 조회 화면에 새로고침 없이 반영된다.
- provisional·authoritative·rejected 이벤트가 의도한 topic·event name으로 발행·수신된다.
- Broadcast 실패 시 DB 저장은 보존되고, 저장 성공과 전달 실패를 비민감 진단으로 구분할 수 있다.
- private channel 정책을 유지하며 public channel과 service key의 클라이언트 노출이 없다.
- 새로고침 후 영속 결과와 Realtime 반영 결과가 일치한다.
- `pnpm lint`
- `pnpm test`
- `pnpm build`
- `git diff --check`
- PR 준비 전 `git status --short`가 예상한 task 산출물 외에 깨끗하다.

## 리스크

- **운영 설정 변경**: Anonymous Sign-ins와 배포 secret 변경은 외부 운영 상태를 바꾼다. Stage 1에서 현재 상태·대상·복구 경계를 먼저 기록하고 Stage 4 승인을 받기 전에는 변경하지 않는다.
- **발행·수신 원인 혼동**: 구독자가 없거나 publisher가 실패해도 저장 결과는 동일하게 보일 수 있다. 익명 인증, channel 상태, server delivery를 독립적으로 검증한다.
- **비밀값 노출**: Dashboard, CLI, 호스팅 로그가 token·key·연결 정보를 포함할 수 있다. 이름과 상태만 기록하고 원문 출력, `--debug`, 이슈·문서 복사를 금지한다.
- **운영 데이터 오염**: 합성 경기방과 임시 세션은 식별 가능한 검증 이름을 사용하고 지원되는 정리 경로가 있을 때만 생성한다. 삭제 기능이 없는 앱 데이터는 생성 전 잔류 영향을 보고한다.
- **schema drift**: 예상하지 못한 정책·함수·migration 차이가 발견되면 직접 SQL이나 repair를 실행하지 않고 별도 범위 승인을 요청한다.
- **관측성 과잉**: 오류를 사용자 데이터나 내부 구현 세부와 함께 노출하지 않는다. 운영 조치에 필요한 최소 분류만 추가한다.
- **검증 자원 잔류**: 개발·production 서버, port `10136`, Compose project, 브라우저 세션을 단계 종료 전에 확인하고 정리한다.
- **#137과 범위 혼합**: Realtime 복구 후에도 읽기 전용 큰 점수 표시 오류가 남을 수 있다. 이번 수용 기준은 세트 탭·현황 등 저장 상태의 즉시 동기화로 판정하고 큰 점수 렌더링은 #137에서 처리한다.

## 승인 요청 사항

- 수신 인증과 서버 발행을 분리 진단하고 private authenticated channel을 유지하는 설계 방향
- Stage 1은 운영 상태를 읽기 전용으로만 확인하고, 실제 Supabase Auth·호스팅 설정 변경과 재배포는 Stage 4 승인 뒤 수행하는 경계
- 실패 진단·회귀 테스트·로컬 두 세션 검증·공식 배포 문서 정합화를 포함하는 범위
- 예상하지 못한 schema drift나 운영 직접 SQL이 필요하면 본 계획을 확대하지 않고 중단해 별도 승인을 받는 원칙
- #137의 큰 점수 렌더링 결함을 본 task에서 제외하는 범위

승인되면 `task_136_impl.md`에서 단계별 산출물, 검증 명령, 커밋 메시지를 구체화한다.
