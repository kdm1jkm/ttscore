# Task #153 수행계획서

GitHub Issue: [#153](https://github.com/kdm1jkm/ttscore/issues/153)

## 목적

운영 환경 `https://ttscore.kro.kr`에서 Task #140의 두 브라우저 Realtime smoke MISS가 현재도 재현되는지 확인하고, 재현 결과를 OK/MISS로 비밀값 없이 기록한다. MISS가 재현되면 저장, 조회 영속 상태, 클라이언트 private Realtime 구독, 서버 Broadcast 발행, Supabase Auth/Realtime 정책, 배포 env/secret 적용 경계를 분리해 원인을 좁힌다.

이번 task의 결과는 운영 사용자 경로의 no-refresh 갱신 상태를 다시 확정하고, Supabase 정책 또는 배포 설정 불일치가 확인되면 정합화하거나, 저장소 코드·설정 보정이 필요한 경우 승인된 범위 안에서 최소 수정 후 같은 smoke로 재검증하는 것이다.

## 배경

Task #140은 운영 상세 점수와 `세트 점수만` smoke에서 모두 저장 후 새로고침 영속 상태는 바뀌었지만 열린 조회 화면이 10초 내 갱신되지 않아 `save succeeded but realtime failed`로 분류했다. 당시 Supabase Dashboard와 배포 플랫폼 설정은 직접 확인하지 못해 Anonymous Sign-ins, private Realtime/public channel, `authenticated room:%` Broadcast receive-only 정책, production env/secret 반영 여부가 BLOCKED/PARTIAL로 남았다.

Task #148 전수 조사에서는 이 Task #140 MISS를 실제 운영 오류 계열로 분류하고, 설정·secret·Supabase policy 확인과 재-smoke를 후속 Issue #153 범위로 등록했다. 기준 문서는 [배포 문서](../../docs/deployment.md), [Task #140 최종 보고서](../report/task_140_report.md), [Task #148 최종 보고서](../report/task_148_report.md)다.

## 범위

### 포함

- 운영 상세 점수 두 브라우저 Realtime no-refresh smoke 재실행
- 운영 `세트 점수만` 두 브라우저 Realtime no-refresh smoke 재실행
- 각 smoke의 저장 성공, 열린 조회 화면 no-refresh 갱신, 새로고침 후 영속 상태 분리 기록
- Supabase Auth Anonymous Sign-ins 활성 여부 확인
- Supabase Realtime private channel 유지와 public channel 비활성 확인
- `authenticated` 역할의 `room:%` Broadcast receive-only 정책 확인
- 배포 런타임의 `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SECRET_KEY` 이름, production 대상 환경, 최근 배포 반영 여부 확인
- MISS 재현 시 실패 경계를 `save`, `persistence`, `client subscription`, `server broadcast`, `Supabase policy`, `deployment env/secret`, `inconclusive` 중 가능한 최소 단위로 분리
- 필요한 경우 승인된 범위 안에서 애플리케이션 코드, Supabase 설정 파일, 검증 스크립트 또는 운영 검증 문서를 최소 보정
- 모든 결과를 secret, JWT, access code, room UUID, project ref, 전체 URL query, response body 원문 없이 sanitized evidence로 기록

### 제외

- destructive DB reset
- 운영 DB의 임의 SQL Editor/Table Editor 직접 수정
- 운영 secret 원문 문서화 또는 로그 복사
- public channel 활성화로 장애를 우회하는 변경
- Task #153 Realtime MISS 원인 분리에 직접 필요하지 않은 UI, 점수 계산, 경기방 모델 확장
- Supabase migration history repair 또는 schema reset
- 작업지시자 승인 없는 운영 설정 변경, 소스 수정, 배포 플랫폼 설정 변경

## 설계 방향

- 먼저 Task #140과 같은 사용자 경로 smoke를 재현해 현재 상태를 확정한다. 저장 성공과 Realtime delivery 실패를 혼동하지 않도록 열린 조회 화면의 no-refresh 갱신과 새로고침 후 영속 상태를 항상 따로 기록한다.
- 운영 설정 확인은 값 원문이 아니라 이름, 활성 여부, 대상 환경, 최근 배포 반영 상태만 기록한다. secret, token, project ref, access code, room UUID, 전체 query는 문서와 채팅에 남기지 않는다.
- Supabase 계약은 기존 private channel 구조를 유지한다. public channel 활성화, client insert 권한 부여, service key 노출 같은 완화책은 사용하지 않는다.
- 설정 불일치가 확인되면 먼저 운영 설정 정합화 가능 여부와 적용 경계를 보고한다. 저장소 변경이 필요하면 기존 코드와 문서 패턴을 확인하고, Next.js 관련 코드를 수정하기 전 `node_modules/next/dist/docs/`의 관련 안내를 읽는다.
- 코드 보정이 필요한 경우 원인은 근본 경계에서 수정한다. 예외 삼키기, timeout 확대만으로 MISS를 OK처럼 보이게 하는 변경, 테스트 전용 분기는 만들지 않는다.
- smoke 자동화에는 두 독립 browser context를 사용한다. 브라우저/임시 실행 환경을 만든 경우 종료와 임시 파일 삭제 결과를 단계 보고서에 남긴다.
- Task #153의 Next.js 직접 검증 port는 `10000 + 153 = 10153`이다. 로컬 Next.js 서버가 필요하면 `pnpm dev -p 10153` 또는 `pnpm start -p 10153`만 사용하고, 완료 뒤 서버 종료 결과를 기록한다.

## 문서 위치 판단

이번 task는 운영 Realtime 결함 재현과 정합화 작업이다. 기본 결과와 단계 증거는 Issue 단위 작업 산출물이므로 `mydocs/`에 둔다. 기존 공식 운영 절차인 `docs/deployment.md`의 전제나 검증 절차가 실제 정합화 과정과 다르다는 사실이 확인될 때만 해당 문서를 최소 수정한다.

| 파일 | 분류 | 대상 독자 | 선택 위치 | 대안 위치 | 선택 이유 |
|---|---|---|---|---|---|
| `mydocs/plans/task_153.md` | 작업 산출물 | 작업지시자/내부 작업자 | `mydocs/plans/` | 해당 없음 | 수행 범위와 승인 기준을 고정하는 Hyper-Waterfall 표준 위치다. |
| `mydocs/plans/task_153_impl.md` | 작업 산출물 | 작업지시자/내부 작업자 | `mydocs/plans/` | 해당 없음 | 승인 후 단계별 실행 절차와 커밋 기준을 고정하는 표준 위치다. |
| `mydocs/working/task_153_stage{N}.md` | 작업 산출물 | 작업지시자/내부 작업자 | `mydocs/working/` | 해당 없음 | 운영 smoke와 설정 확인 증거를 sanitized 형태로 남기는 단계 보고서다. |
| `mydocs/report/task_153_report.md` | 작업 산출물 | 작업지시자/내부 작업자 | `mydocs/report/` | 해당 없음 | 최종 OK/MISS 판정, 실패 경계, 잔여 위험을 닫는 보고서다. |
| `docs/deployment.md` | 공식 운영 문서 | 운영자/기여자 | `docs/deployment.md` | `mydocs/working/task_153_stage{N}.md` | 운영 Auth/Realtime/env 절차의 진실 원천이다. 실제 절차 오류나 누락이 확인될 때만 최소 수정한다. |

## 예상 변경 파일

신규:

- `mydocs/plans/task_153.md`
- `mydocs/plans/task_153_impl.md`
- `mydocs/working/task_153_stage{N}.md`
- `mydocs/report/task_153_report.md`

수정 가능:

- `docs/deployment.md` — 운영 Auth/Realtime/env 검증 절차가 실제 요구와 불일치할 때만 최소 수정
- `.env.example` — 필요한 공개 env 이름 기준이 저장소와 배포 문서 사이에서 불일치할 때만 수정
- Supabase 설정 또는 migration 관련 파일 — receive-only private Realtime 정책의 저장소 기준이 실제 요구와 불일치할 때만 승인 범위 안에서 수정
- 애플리케이션 Realtime 관련 코드 — 설정이 정상인데도 client subscription 또는 server broadcast 경계 결함이 확인될 때만 최소 수정
- 관련 테스트 또는 검증 스크립트 — 코드/설정 보정이 새 observable contract를 만들거나 기존 회귀를 고정해야 할 때만 수정

이번 task 산출물:

- `mydocs/plans/task_153.md`
- `mydocs/plans/task_153_impl.md`
- `mydocs/working/task_153_stage{N}.md`
- `mydocs/report/task_153_report.md`

## 잠정 단계

- **Stage 1 — 운영 설정과 이전 MISS 기준 재확인**
  - Task #140/#148 근거를 기준으로 Supabase Auth, Realtime, Broadcast policy, 배포 env/secret 적용 상태를 비밀값 없이 확인한다.
  - 검증 관점: 각 설정이 `OK`, `MISS`, `BLOCKED`, `INCONCLUSIVE` 중 하나로 기록되고 원문 secret이 남지 않는다.
- **Stage 2 — 운영 두 브라우저 Realtime smoke 재실행**
  - 상세 점수와 `세트 점수만` smoke를 두 독립 browser context로 재실행한다.
  - 검증 관점: 각 scenario의 저장 성공, 열린 조회 화면 no-refresh 갱신, 새로고침 후 영속 상태가 분리되어 OK/MISS로 기록된다.
- **Stage 3 — 실패 경계 분리와 최소 보정**
  - MISS면 설정/secret/policy/client/server 경계를 좁히고, 승인 범위 안에서 필요한 코드·설정·문서 보정을 수행한다.
  - 검증 관점: 보정 전 실패 경계와 보정 후 같은 smoke 결과가 연결되며, 우회나 비밀값 노출이 없다.
- **Stage 4 — 회귀 검증과 최종 보고**
  - 운영 smoke를 재실행하고 관련 테스트, `git diff --check`, 산출물 검증을 수행한다.
  - 검증 관점: 최종 OK/MISS 판정, 실패 경계, 잔여 위험, 서버/브라우저/임시 파일 종료 결과가 보고서에 남는다.

## 검증 계획

### 단계별 검증

- Stage 1
  - Supabase Dashboard에서 Anonymous Sign-ins 활성 여부 확인
  - Supabase Realtime Settings에서 private channel 유지와 public channel 비활성 확인
  - `authenticated`의 `room:%` Broadcast receive-only 정책 확인
  - 배포 플랫폼에서 `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SECRET_KEY` 이름, production 대상 환경, 최근 배포 반영 여부 확인
  - 기록물에 secret, JWT, access code, room UUID, project ref, 전체 URL query, response body 원문이 없는지 확인
- Stage 2
  - 운영 상세 점수 두 브라우저 no-refresh smoke
  - 운영 `세트 점수만` 두 브라우저 no-refresh smoke
  - 각 scenario를 `save failed`, `save succeeded but persistence failed`, `save succeeded but realtime failed`, `save and realtime succeeded`, `inconclusive` 중 하나로 분류
  - 브라우저 context, 임시 smoke directory, 임시 프로세스 종료 확인
- Stage 3
  - 원인 경계별 확인: client subscription 상태, server Broadcast 응답 분류, Supabase policy 상태, 배포 env/secret 반영 상태
  - 코드/설정 수정 시 관련 단위 또는 통합 테스트 실행
  - Next.js 코드 수정 시 관련 `node_modules/next/dist/docs/` 문서 확인 기록
  - 필요 시 `pnpm dev -p 10153` 또는 `pnpm start -p 10153`로 로컬 smoke, 종료 결과 기록
- Stage 4
  - 운영 상세 점수 두 브라우저 no-refresh smoke 재실행
  - 운영 `세트 점수만` 두 브라우저 no-refresh smoke 재실행
  - 코드 변경이 있으면 기존 관련 테스트와 `pnpm lint`, `pnpm build` 실행
  - `git diff --check`
  - PR 준비 전 `git status --short`가 예상 산출물 외에 깨끗한지 확인

### 통합 검증

- smoke 결과가 상세 점수와 `세트 점수만` 각각에 대해 OK/MISS로 기록된다.
- MISS면 실패 경계가 가능한 최소 단위로 분리되어 기록된다.
- 저장 성공과 Realtime delivery 실패가 별도 판정으로 남는다.
- 운영 secret, JWT, access code, room UUID, project ref, 전체 URL query, response body 원문이 산출물에 남지 않는다.
- 코드/설정 변경이 있을 경우 관련 테스트와 운영 smoke 재실행이 변경 효과를 확인한다.
- `git diff --check`가 경고 없이 통과한다.
- `git status --short`가 PR 준비 전 빈 출력이다.

필요 시 로컬 Next.js 확인에는 계산 port `10153`을 사용한다.

```bash
pnpm dev -p 10153
pnpm start -p 10153
```

## 리스크

- **운영 콘솔 접근 의존**: Supabase Dashboard 또는 배포 플랫폼 접근 권한이 없으면 설정 확인이 BLOCKED/INCONCLUSIVE로 남을 수 있다. 추정으로 OK 처리하지 않고, 확인하지 못한 경계를 명시한다.
- **비밀값 노출**: 운영 콘솔, 네트워크 요청, 로그에는 secret, token, query, project ref가 포함될 수 있다. 원문 복사와 전체 스크린샷 대신 sanitized status만 기록한다.
- **운영 데이터 잔류**: smoke용 합성 방은 UI에 삭제 흐름이 없을 수 있다. 필요한 최소 데이터만 만들고 식별값을 문서화하지 않는다.
- **설정 변경 전파 지연**: Supabase 또는 배포 플랫폼 설정 정합화 뒤 실제 운영 배포 반영까지 시간이 걸릴 수 있다. 적용 시각과 재배포 상태를 원문 secret 없이 기록하고 같은 smoke로 확인한다.
- **경계 오판**: 저장은 성공하지만 열린 화면이 갱신되지 않는 경우 DB 저장 장애로 오인할 수 있다. no-refresh 화면과 새로고침 후 영속 상태를 항상 분리한다.
- **범위 확대**: Realtime 외 UI·점수 계산 문제를 함께 고치면 Task #153의 원인 분리가 흐려진다. Realtime MISS 분리에 필요한 최소 변경만 수행한다.
- **검증 자원 잔류**: 로컬 서버 또는 브라우저 자동화를 사용할 경우 port `10153`, browser context, 임시 directory, 관련 프로세스 종료 결과를 확인한다.

## 승인 요청 사항

- Task #153을 운영 설정 확인, 두 브라우저 Realtime smoke 재실행, MISS 실패 경계 분리, 필요한 최소 보정 범위로 수행하는 계획 승인.
- secret, JWT, access code, room UUID, project ref, 전체 URL query, response body 원문을 문서·채팅·로그에 남기지 않는 기록 원칙 승인.
- destructive DB reset, 운영 SQL 직접 수정, public channel 활성화 우회, 승인 없는 운영 설정 변경을 제외하는 범위 승인.
- 공식 운영 문서 `docs/deployment.md`는 실제 절차 불일치가 확인될 때만 최소 수정하고, 기본 작업 산출물은 `mydocs/`에 기록하는 문서 위치 판단 승인.
- Next.js 검증이 필요할 때 Issue #153 계산 port `10153`만 사용하는 검증 기준 승인.

승인되면 `task_153_impl.md`에서 단계별 산출물, 검증 명령, 커밋 메시지를 구체화한다.
