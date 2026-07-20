# Task #140 수행계획서

GitHub Issue: [#140](https://github.com/kdm1jkm/ttscore/issues/140)

## 목적

Task #136 PR merge와 운영 배포 뒤 `https://ttscore.kro.kr` 운영 환경에서 Supabase Auth, private Realtime, 배포 런타임 secret 적용 상태와 두 브라우저 Realtime smoke를 확인한다. 상세 점수와 `세트 점수만` 모두에서 편집 화면 저장 뒤 이미 열린 조회 화면이 새로고침 없이 갱신되는지 검증한다.

이번 task는 운영 확인과 비밀값 없는 기록이 목적이다. 저장 성공과 Realtime delivery 실패를 구분해 기록하되, smoke 중 결함이 발견되면 본 task에서 즉시 소스, migration, 운영 SQL을 수정하지 않고 별도 승인 경로를 요청한다.

## 배경

Task #136 브랜치의 로컬 검증에서는 상세 점수와 `세트 점수만` 모두 편집 화면 입력 후 이미 열린 조회 화면이 새로고침 없이 갱신됐다. 반면 당시 운영 배포본에서는 상세 점수 저장은 성공했지만 열린 조회 화면이 새로고침 전까지 갱신되지 않았고, 새로고침 뒤 저장 결과가 표시됐다.

Task #136은 이 증상을 배포 전 운영 baseline 장애로 기록하고, 클라이언트 Realtime 진단과 서버 Broadcast 실패 분류, 배포 문서의 운영 사전 조건을 보강했다. Task #140은 #136 merge와 운영 배포 뒤 실제 운영 Supabase Auth/Realtime/배포 secret 정합성과 사용자 흐름 smoke를 확인하는 후속 작업이다.

참고 기준은 [배포 문서](../../docs/deployment.md)와 [Task #136 최종 보고서](../report/task_136_report.md)다.

## 범위

### 포함

- 운영 Supabase Auth Anonymous Sign-ins 활성 여부 확인
- private Realtime 유지와 public channel 비활성 확인
- `authenticated` 역할의 `room:%` Broadcast receive-only 정책 확인
- 배포 런타임의 `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SECRET_KEY` 이름, 대상 환경, 재배포 적용 여부 확인
- 운영 상세 점수 두 브라우저 smoke: 편집 화면 입력 뒤 열린 조회 화면이 새로고침 없이 갱신되는지 확인
- 운영 `세트 점수만` 두 브라우저 smoke: 승자 선택 뒤 열린 조회 화면이 새로고침 없이 갱신되는지 확인
- 저장 성공과 Realtime delivery 실패가 비밀값 없이 구분되는지 확인
- 검증 결과와 잔여 위험을 `mydocs/working/`, `mydocs/report/` 산출물에 기록

### 제외

- 운영 SQL 직접 수정, migration repair, public channel 활성화
- Supabase secret, JWT, access code, room UUID, project ref, 전체 URL query, response body 원문 기록
- 운영 DB schema, RLS, Realtime policy를 즉석에서 변경하는 작업
- 애플리케이션 소스 수정 또는 공식 문서 수정
- Task #136 배포 자체, PR merge 자체, 호스팅 플랫폼의 수동 배포 정책 변경
- Realtime과 무관한 UI, 점수 계산, 경기방 저장 규칙 변경

## 설계 방향

- 이번 task는 운영 smoke와 기록 중심으로 진행한다. 결함이 확인되더라도 원인을 분류해 보고하고, 수정은 별도 승인된 task 또는 단계 범위로 분리한다.
- 운영 확인은 읽기 전용 상태 확인을 우선한다. Supabase Dashboard와 배포 플랫폼에서 값 자체가 아니라 활성 여부, 이름, 대상 환경, 최근 배포 반영 상태만 기록한다.
- TTScore의 기존 private channel 계약을 유지한다. 장애 우회를 위해 public channel을 활성화하지 않는다.
- 저장 성공과 Realtime delivery는 별도 수용 기준으로 본다. 저장 후 새로고침으로 영속 결과가 보이지만 열린 조회 화면이 갱신되지 않으면 Realtime delivery 실패로 분류한다.
- 비밀값 비노출을 최우선으로 둔다. 문서와 채팅에는 boolean/status, 실패 분류, sanitized evidence만 남긴다.
- 검증용 합성 방은 필요한 최소 범위에서만 만들고, access code, room UUID, 전체 URL query는 기록하지 않는다.
- Task #140의 Next.js 직접 검증 port는 `10000 + 140 = 10140`으로 계산한다. 로컬 Next.js 서버를 사용할 경우 `pnpm dev -p 10140`과 `pnpm start -p 10140`에 같은 port를 명시하고, 완료 뒤 서버 종료 결과를 기록한다.

## 문서 위치 판단

이번 task에서는 공식 제품/운영 문서를 수정하지 않는다. Task #136에서 `docs/deployment.md`에 운영 Auth, Realtime, secret, 두 브라우저 smoke 절차가 이미 반영됐으므로, Task #140은 그 문서를 기준으로 실제 운영 검증 결과만 작업 산출물에 기록한다.

| 파일 | 분류 | 대상 독자 | 선택 위치 | 대안 위치 | 선택 이유 |
|---|---|---|---|---|---|
| `mydocs/plans/task_140.md` | 작업 산출물 | 작업지시자·내부 작업자·에이전트 | `mydocs/plans/` | `docs/` | 특정 Issue의 수행 범위와 승인 기준이므로 공식 운영 문서가 아니라 task 계획서에 둔다. |
| `mydocs/plans/task_140_impl.md` | 작업 산출물 | 작업지시자·내부 작업자·에이전트 | `mydocs/plans/` | `docs/` | 승인 후 단계별 실행 절차와 커밋 기준을 고정하는 내부 산출물이다. |
| `mydocs/working/task_140_stage{N}.md` | 작업 산출물 | 작업지시자·내부 작업자·에이전트 | `mydocs/working/` | `docs/` | 운영 smoke의 sanitized evidence와 단계 결과를 남기는 진행 기록이다. |
| `mydocs/report/task_140_report.md` | 작업 산출물 | 작업지시자·내부 작업자·에이전트 | `mydocs/report/` | `docs/` | task 최종 결과와 잔여 위험을 닫는 보고서다. |

## 예상 변경 파일

신규:

- `mydocs/plans/task_140.md`
- `mydocs/plans/task_140_impl.md`
- `mydocs/working/task_140_stage{N}.md`
- `mydocs/report/task_140_report.md`

수정:

- 해당 없음. smoke 결과만으로는 소스, migration, 공식 문서를 수정하지 않는다.

이번 task 산출물:

- `mydocs/plans/task_140.md`
- `mydocs/plans/task_140_impl.md`
- `mydocs/working/task_140_stage{N}.md`
- `mydocs/report/task_140_report.md`

## 잠정 단계

- **Stage 1 — 운영 사전 조건 확인**
  - Supabase Auth Anonymous Sign-ins, private Realtime/public channel 설정, `authenticated room:%` Broadcast receive-only 정책, 배포 런타임 환경 변수 이름·대상 환경·재배포 적용 여부를 확인한다.
  - 값 자체를 기록하지 않고 활성 여부, 적용 여부, 실패 분류만 남긴다.
- **Stage 2 — 운영 두 브라우저 Realtime smoke**
  - 상세 점수와 `세트 점수만` 각각에서 편집 세션 저장 뒤 조회 세션이 새로고침 없이 갱신되는지 확인한다.
  - 저장 성공, Realtime delivery 성공·실패, 새로고침 후 영속 상태를 분리 기록한다.
- **Stage 3 — 결과 보고와 후속 판단**
  - sanitized evidence를 바탕으로 최종 보고서를 작성한다.
  - 결함이 남으면 원인 후보와 별도 승인 필요 범위를 보고하고, 본 task에서 임의 수정하지 않는다.

## 검증 계획

### 단계별 검증

- Stage 1
  - Supabase Dashboard에서 Anonymous Sign-ins 활성 여부 확인
  - Realtime Settings에서 private channel 유지와 public channel 비활성 확인
  - `authenticated`의 `room:%` Broadcast receive-only 정책 확인
  - 배포 플랫폼에서 `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SECRET_KEY` 이름, production 대상 환경, 최근 재배포 반영 여부 확인
  - secret, project ref, token, query, response body 원문이 기록되지 않았는지 확인
- Stage 2
  - 운영 상세 점수 두 브라우저 smoke
  - 운영 `세트 점수만` 두 브라우저 smoke
  - 각 scenario에서 저장 성공, 열린 조회 화면의 no-refresh 갱신, 새로고침 후 영속 상태를 분리 확인
  - 실패 시 `save failed`, `save succeeded but realtime failed`, `save and realtime succeeded`, `inconclusive` 중 하나로 분류
- Stage 3
  - `mydocs/working/task_140_stage{N}.md`와 `mydocs/report/task_140_report.md`에 sanitized 결과만 남겼는지 확인
  - `git diff --check`
  - PR 준비 전 `git status --short`가 예상 산출물 외에 깨끗한지 확인

### 통합 검증

- 운영 Supabase Auth Anonymous Sign-ins가 무계정 private Realtime 구독 전제와 일치한다.
- private Realtime은 유지되고 public channel은 비활성이다.
- `authenticated`는 `room:%` Broadcast를 receive-only로 구독할 수 있으며 client insert 권한을 열지 않는다.
- 배포 런타임의 Supabase URL, publishable key, server-only secret 이름과 대상 환경이 운영 배포에 적용돼 있다.
- 상세 점수와 `세트 점수만` 모두 저장 뒤 이미 열린 조회 화면이 새로고침 없이 갱신된다.
- 저장 성공과 Realtime delivery 실패가 비밀값 없이 구분된다.
- `git diff --check`가 경고 없이 통과한다.

필요 시 로컬 Next.js 확인에는 계산 port `10140`을 사용한다.

```bash
pnpm dev -p 10140
pnpm start -p 10140
```

## 리스크

- **운영 권한 의존**: Supabase Dashboard와 배포 플랫폼 접근 권한이 없으면 일부 항목은 확인 불가로 남는다. 확인 불가 항목은 추정하지 않고 blocked 또는 inconclusive로 기록한다.
- **비밀값 노출**: 운영 콘솔과 네트워크 응답에는 secret, token, query, project ref가 포함될 수 있다. 원문 복사와 스크린샷 공유를 피하고 sanitized 상태만 남긴다.
- **저장과 delivery 혼동**: 저장 성공 후 열린 화면이 갱신되지 않는 경우 DB 저장 장애로 오인할 수 있다. 새로고침 후 영속 상태와 열린 세션 갱신 여부를 분리한다.
- **운영 데이터 잔류**: 합성 방 생성이 필요하면 식별값을 기록하지 않고, 지원되는 UI 흐름 안에서만 최소 검증 데이터를 만든다.
- **범위 확대**: smoke 실패를 즉석 수정하면 운영 변경과 소스 변경 승인 경계가 흐려진다. 수정이 필요하면 별도 승인 전에는 변경하지 않는다.
- **검증 자원 잔류**: 로컬 서버를 사용하면 port `10140` 서버가 남지 않도록 종료 결과를 확인한다.

## 승인 요청 사항

- Task #140을 운영 사전 조건 확인, 두 브라우저 Realtime smoke, sanitized 결과 보고 중심으로 수행하는 범위
- smoke 실패 시 본 task에서 임의로 소스, migration, 운영 SQL, public channel 설정을 변경하지 않고 별도 승인을 요청하는 경계
- secret, JWT, access code, room UUID, project ref, 전체 URL query, response body 원문을 문서와 로그에 남기지 않는 기록 원칙
- 공식 문서 수정 없이 `mydocs/` 작업 산출물에 운영 검증 결과를 기록하는 문서 위치 판단

승인되면 `task_140_impl.md`에서 단계별 산출물, 검증 명령, 커밋 메시지를 구체화한다.
