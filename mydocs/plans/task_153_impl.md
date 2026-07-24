# Task #153 구현계획서

수행계획서: [`task_153.md`](task_153.md)
GitHub Issue: [#153](https://github.com/kdm1jkm/ttscore/issues/153)

## 단계 개요

| Stage | 제목 | 주요 산출 | 검증 |
|---|---|---|---|
| 1 | 운영 설정과 이전 MISS 기준 재확인 | `mydocs/working/task_153_stage1.md` | Supabase·배포 설정 상태를 비밀값 없이 `OK/MISS/BLOCKED/INCONCLUSIVE`로 기록 |
| 2 | 운영 두 브라우저 Realtime smoke 재실행 | `mydocs/working/task_153_stage2.md` | 상세 점수와 `세트 점수만` no-refresh 갱신을 OK/MISS로 분류 |
| 3 | 실패 경계 분리와 최소 보정 | `mydocs/working/task_153_stage3.md`, 필요 시 코드/설정/문서 | MISS 원인을 설정/secret/policy/client/server 경계로 좁히고 보정 효과를 검증 |
| 4 | 회귀 검증과 최종 보고 | `mydocs/report/task_153_report.md` | 운영 smoke 재실행, 관련 테스트, `git diff --check`, PR 직전 상태 확인 |

## 문서 위치 확인

수행계획서의 문서 위치 판단을 따른다. 기본 산출물은 Issue 단위 작업 기록이므로 `mydocs/`에 둔다. 공식 운영 문서 `docs/deployment.md`는 실제 운영 절차 불일치가 확인될 때만 최소 수정한다.

| 파일 | 수행계획서상 선택 위치 | Stage 산출물 경로 | 일치 여부 | 비고 |
|---|---|---|---|---|
| 구현계획서 | `mydocs/plans/` | `mydocs/plans/task_153_impl.md` | OK | 승인된 수행계획의 Stage 실행 고정 |
| 단계 보고서 | `mydocs/working/` | `mydocs/working/task_153_stage{N}.md` | OK | 각 Stage 결과와 검증 기록 |
| 최종 보고서 | `mydocs/report/` | `mydocs/report/task_153_report.md` | OK | 최종 OK/MISS 판정과 잔여 위험 |
| 공식 운영 문서 | `docs/deployment.md` | `docs/deployment.md` | 조건부 OK | 운영 절차 오류나 누락이 확인될 때만 수정 |
| 공개 env 예시 | `.env.example` | `.env.example` | 조건부 OK | 공개 env 이름 기준 불일치가 확인될 때만 수정 |
| Supabase 설정 또는 migration | 승인 범위 내 조건부 | 관련 파일 | 조건부 OK | private Realtime receive-only 정책 기준 불일치가 확인될 때만 수정 |
| 애플리케이션 Realtime 코드 | 승인 범위 내 조건부 | 관련 파일 | 조건부 OK | 설정 정상 상태에서 client/server 경계 결함이 확인될 때만 수정 |

## Stage 1 — 운영 설정과 이전 MISS 기준 재확인

### 산출물

신규:

- `mydocs/working/task_153_stage1.md`

수정:

- 해당 없음. Stage 1은 확인과 기록만 수행한다.

### 변경 내용

- Task #140 최종 보고서와 Stage 2 보고서의 MISS 기준을 재확인한다.
- Task #148 최종 보고서의 실제 오류 #4 분류와 후속 Issue #153 범위를 재확인한다.
- 운영 Supabase Auth Anonymous Sign-ins 활성 여부를 확인한다.
- Supabase Realtime private channel 유지와 public channel 비활성 상태를 확인한다.
- `authenticated` 역할의 `room:%` Broadcast receive-only 정책을 확인한다.
- 배포 플랫폼에서 `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SECRET_KEY` 이름, production 대상 환경, 최근 배포 반영 여부를 확인한다.
- 확인 불가 항목은 추정하지 않고 `BLOCKED` 또는 `INCONCLUSIVE`로 기록한다.
- secret, JWT, access code, room UUID, project ref, 전체 URL query, response body 원문은 기록하지 않는다.

### 검증

```powershell
gh issue view 153 --repo kdm1jkm/ttscore --json number,state,title
읽기 확인: mydocs/report/task_140_report.md, mydocs/working/task_140_stage2.md, mydocs/report/task_148_report.md
수동/콘솔 확인: Supabase Auth, Realtime, Broadcast policy, 배포 env/secret 적용 상태를 sanitized summary로 기록
git diff --check
```

Dashboard와 배포 플랫폼 확인은 명령 출력 원문이 아니라 비밀값 없는 상태 요약으로만 단계 보고서에 기록한다.

### 커밋

```text
Task #153 Stage 1: 운영 Realtime 설정 확인
```

## Stage 2 — 운영 두 브라우저 Realtime smoke 재실행

### 산출물

신규:

- `mydocs/working/task_153_stage2.md`

수정:

- 해당 없음. Stage 2는 smoke 실행과 기록만 수행한다.

### 변경 내용

- 운영 상세 점수 smoke를 두 독립 browser context로 실행한다.
- 운영 `세트 점수만` smoke를 두 독립 browser context로 실행한다.
- 각 scenario는 편집 세션 저장, 열린 조회 세션 no-refresh 갱신, 조회 세션 새로고침 후 영속 상태를 분리해 기록한다.
- 결과는 `save failed`, `save succeeded but persistence failed`, `save succeeded but realtime failed`, `save and realtime succeeded`, `inconclusive` 중 하나로 분류한다.
- browser snapshot, console/network 요약, screenshot을 사용하더라도 access code, room UUID, 전체 URL query, response body 원문은 남기지 않는다.
- 브라우저 context, 임시 실행 directory, 임시 프로세스는 Stage 종료 전에 정리하고 결과를 기록한다.

### Scenario 계약

| 시나리오 | Binary pass condition | 실제 표면 | 검증 ID |
|---|---|---|---|
| Happy path — 상세 점수 | 운영 편집 세션에서 상세 점수 저장 후 이미 열린 조회 세션이 새로고침 없이 같은 결과를 표시한다. | 두 독립 browser context smoke | `prod-detail-realtime-smoke` |
| Edge — `세트 점수만` | 운영 편집 세션에서 승자 선택 후 이미 열린 조회 세션이 새로고침 없이 같은 승자/세트 점수를 표시한다. | 두 독립 browser context smoke | `prod-set-only-realtime-smoke` |
| Adjacent regression — 저장과 delivery 분리 | no-refresh 갱신 실패 시 새로고침 후 영속 상태로 저장 성공 여부를 확인해 delivery 실패와 구분한다. | refresh persistence 확인과 sanitized console/network 요약 | `prod-save-vs-delivery-classification` |

### 검증

```powershell
운영 상세 점수 두 브라우저 no-refresh smoke
운영 `세트 점수만` 두 브라우저 no-refresh smoke
브라우저 context, 임시 directory, 임시 프로세스 종료 확인
git diff --check
```

### 커밋

```text
Task #153 Stage 2: 운영 Realtime smoke 재실행
```

## Stage 3 — 실패 경계 분리와 최소 보정

### 산출물

신규:

- `mydocs/working/task_153_stage3.md`

수정 가능:

- `docs/deployment.md` — 운영 절차 불일치가 확인될 때만
- `.env.example` — 공개 env 이름 기준 불일치가 확인될 때만
- Supabase 설정 또는 migration 관련 파일 — receive-only private Realtime 정책의 저장소 기준 불일치가 확인될 때만
- 애플리케이션 Realtime 관련 코드 — 설정이 정상인데도 client subscription 또는 server broadcast 결함이 확인될 때만
- 관련 테스트 또는 검증 스크립트 — 코드/설정 보정이 observable contract를 만들거나 회귀 방어가 필요할 때만

### 변경 내용

- Stage 2가 OK이면 보정 없이 Stage 4 최종 보고로 진행한다.
- Stage 2가 MISS이면 실패 경계를 아래 순서로 좁힌다.
  - 저장 API 성공 여부와 새로고침 후 persistence 확인
  - 클라이언트 private channel subscription 상태와 auth 상태 확인
  - 서버 Broadcast 발행 경계와 실패 분류 확인
  - Supabase Auth Anonymous Sign-ins, private Realtime/public channel, `room:%` receive-only policy 확인 결과와 smoke 결과 대조
  - 배포 env/secret 이름, production 대상 환경, 최근 배포 반영 상태와 smoke 결과 대조
- 코드 수정이 필요하면 기존 Realtime 코드와 테스트 패턴을 먼저 확인하고, Next.js 관련 코드 수정 전 `node_modules/next/dist/docs/`의 관련 문서를 읽는다.
- 보정은 원인 경계의 최소 변경으로 제한한다. timeout 확대, public channel 활성화, client insert 권한 추가, secret 노출, 테스트 전용 분기는 사용하지 않는다.
- 보정 뒤 같은 경계 검증 또는 운영 smoke로 효과를 확인한다.

### 검증

```powershell
원인 경계별 확인 결과 기록
코드/설정 변경 시 관련 단위 또는 통합 테스트 실행
필요 시 pnpm dev -p 10153 또는 pnpm start -p 10153
필요 시 운영 smoke 부분 재실행
git diff --check
```

Next.js HTTP 서버를 사용하면 Issue #153 계산 port `10153`만 사용하고, 종료 결과를 Stage 보고서에 기록한다.

### 커밋

```text
Task #153 Stage 3: 운영 Realtime 실패 경계 보정
```

## Stage 4 — 회귀 검증과 최종 보고

### 산출물

신규:

- `mydocs/report/task_153_report.md`

수정:

- Stage 4 중 발견된 기록 보정이 필요할 경우 `mydocs/working/task_153_stage{N}.md`

### 변경 내용

- Stage 1~3 결과를 기준으로 수용 기준별 OK/MISS/BLOCKED/INCONCLUSIVE를 정리한다.
- 운영 상세 점수와 `세트 점수만` smoke 최종 결과를 OK/MISS로 기록한다.
- MISS가 남으면 실패 경계, 확인한 증거, 확인하지 못한 항목, 후속 필요 범위를 분리한다.
- 코드/설정 변경이 있으면 관련 테스트와 최종 운영 smoke 결과를 연결한다.
- PR 게시 전 상태까지 정리하되, PR 생성과 merge는 별도 최종 보고 절차 승인 후 진행한다.

### 검증

```powershell
운영 상세 점수 두 브라우저 no-refresh smoke 재실행
운영 `세트 점수만` 두 브라우저 no-refresh smoke 재실행
코드 변경이 있으면 관련 테스트, pnpm lint, pnpm build
git diff --check
git status --short
git log --oneline origin/main..HEAD
```

### 커밋

```text
Task #153 Stage 4 + 최종 보고서: 운영 Realtime 결과 정리
```

## 검증

- 각 Stage 검증 명령은 단계 보고서 작성 전에 실행한다.
- 실패한 검증은 단계 완료로 처리하지 않고 원인과 다음 조치를 먼저 확인한다.
- 운영 smoke의 판단은 저장 성공, no-refresh delivery, 새로고침 후 영속 상태를 분리해 기록한다.
- secret, JWT, access code, room UUID, project ref, 전체 URL query, response body 원문은 산출물, 채팅, 커밋 메시지에 남기지 않는다.
- 코드 변경이 없으면 `pnpm lint`, `pnpm build`는 Stage 4에서 생략 가능하되, 생략 사유를 최종 보고서에 기록한다.
- 코드 변경이 있으면 관련 테스트와 `pnpm lint`, `pnpm build`를 실행한다.
- 브라우저나 서버를 실행한 Stage는 teardown 결과를 보고서에 기록한다.
- `.omo/` 같은 에이전트 실행 산출물은 stage하지 않는다.

## 커밋

- 구현계획서는 별도 커밋 `Task #153: 구현 계획서 작성`으로 기록한다.
- 단계 커밋은 해당 Stage 산출물과 `mydocs/working/task_153_stage{N}.md`를 함께 묶는다.
- 최종 커밋은 Stage 4 산출물과 `mydocs/report/task_153_report.md`를 함께 묶는다.
- PR branch push와 PR 생성은 최종 보고 승인 또는 `task-final-report` 절차 지시 전에는 수행하지 않는다.

## 단계 의존성

- Stage 1은 운영 설정과 이전 MISS 기준을 확정한다.
- Stage 2는 Stage 1 보고서 승인 뒤 같은 기준으로 운영 smoke를 재실행한다.
- Stage 3은 Stage 2 보고서 승인 뒤 MISS가 있을 때 원인 경계 분리와 최소 보정을 수행한다. Stage 2가 모두 OK이면 보정 없이 확인 결과만 기록한다.
- Stage 4는 Stage 3 보고서 승인 뒤 최종 smoke, 최종 보고, PR 직전 상태 확인을 수행한다.
- 운영 권한, 브라우저 자동화, 배포 플랫폼 접근이 부족하면 추정하지 않고 `BLOCKED` 또는 `INCONCLUSIVE`로 보고한다.

## 위험과 대응

- **운영 권한 부족**: 접근할 수 없는 Dashboard·배포 설정은 확인 불가로 기록하고 추정하지 않는다.
- **비밀값 노출**: URL query, token, key, access code, room UUID, project ref, response body 원문은 복사하지 않는다.
- **운영 데이터 잔류**: 합성 방 생성이 필요하면 최소 데이터만 사용하고 식별값을 문서화하지 않는다.
- **원인 혼동**: 저장 성공, no-refresh delivery, 새로고침 후 영속 상태를 별도 관찰로 분리한다.
- **범위 확대**: Realtime MISS 경계 분리에 필요한 최소 변경만 수행하고, UI·점수 계산·마이그레이션 이력 보정으로 확장하지 않는다.
- **검증 자원 잔류**: 브라우저, 임시 directory, Next.js port `10153` 서버는 Stage 종료 전 정리하고 결과를 기록한다.

## 승인 요청 사항

- Stage 1~4 분할, 산출물, 검증 명령, 커밋 메시지 승인.
- Stage 1을 운영 설정과 이전 MISS 기준 재확인 단계로 시작하는 것 승인.
- Stage 3에서 MISS가 확인된 경우에만 승인 범위 안에서 최소 코드·설정·문서 보정을 수행하는 조건 승인.
- PR 생성은 최종 보고 승인 또는 `task-final-report` 절차 지시 전까지 수행하지 않는 경계 승인.

## 승인 기록

- 수행계획서 `task_153.md`는 커밋 `55a59e5f`로 작성됐다.
- 작업지시자의 `승인` 지시에 따라 구현계획서를 작성한다.
