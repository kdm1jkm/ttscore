# Task #140 구현계획서

수행계획서: [`task_140.md`](task_140.md)
GitHub Issue: [#140](https://github.com/kdm1jkm/ttscore/issues/140)

## 단계 개요

| Stage | 제목 | 주요 산출 | 검증 |
|---|---|---|---|
| 1 | 운영 사전 조건 확인 | `mydocs/working/task_140_stage1.md` | Supabase·배포 설정 상태를 비밀값 없이 확인 |
| 2 | 운영 두 브라우저 Realtime smoke | `mydocs/working/task_140_stage2.md` | 상세 점수와 `세트 점수만` no-refresh 갱신 분류 |
| 3 | 최종 보고와 PR 직전 점검 | `mydocs/report/task_140_report.md` | 수용 기준, `git diff --check`, pre-PR 상태 확인 |

## 문서 위치 확인

수행계획서의 문서 위치 판단을 따른다. 이번 task는 공식 제품/운영 문서를 수정하지 않고, 운영 검증 결과를 `mydocs/` 작업 산출물에만 기록한다.

| 파일 | 수행계획서상 선택 위치 | Stage 산출물 경로 | 일치 여부 | 비고 |
|---|---|---|---|---|
| 구현계획서 | `mydocs/plans/` | `mydocs/plans/task_140_impl.md` | OK | 승인된 수행계획의 Stage 실행 고정 |
| 단계 보고서 | `mydocs/working/` | `mydocs/working/task_140_stage{N}.md` | OK | 각 Stage 결과와 검증 기록 |
| 최종 보고서 | `mydocs/report/` | `mydocs/report/task_140_report.md` | OK | PR 생성 전 task 결과 요약 |
| 공식 운영 문서 | 해당 없음 | 해당 없음 | OK | Task #136에서 `docs/deployment.md`를 이미 정합화했으므로 이번 task에서는 수정하지 않음 |

## Stage 1 — 운영 사전 조건 확인

### 산출물

신규:

- `mydocs/working/task_140_stage1.md`

### 변경 내용

- 운영 Supabase Auth Anonymous Sign-ins 활성 여부를 확인한다.
- Realtime private channel 유지와 public channel 비활성 상태를 확인한다.
- `authenticated` 역할의 `room:%` Broadcast receive-only 정책을 확인한다.
- 배포 런타임의 `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SECRET_KEY` 이름, production 대상 환경, 최근 재배포 반영 여부를 확인한다.
- secret, JWT, access code, room UUID, project ref, 전체 URL query, response body 원문은 기록하지 않는다.
- 운영 SQL 직접 수정, migration repair, public channel 활성화, secret 값 확인·복사는 하지 않는다.

### 검증

```powershell
gh issue view 140 --repo kdm1jkm/ttscore --json number,state,title
git status --short
git diff --check
```

Dashboard와 배포 플랫폼 확인은 명령 출력이 아니라 sanitized 상태 요약으로만 단계 보고서에 기록한다.

### 커밋

```text
Task #140 Stage 1: 운영 사전 조건 확인
```

## Stage 2 — 운영 두 브라우저 Realtime smoke

### 산출물

신규:

- `mydocs/working/task_140_stage2.md`

### 변경 내용

- 운영 상세 점수에서 편집 세션 저장 뒤 이미 열린 조회 세션이 새로고침 없이 갱신되는지 확인한다.
- 운영 `세트 점수만`에서 승자 선택 뒤 이미 열린 조회 세션이 새로고침 없이 갱신되는지 확인한다.
- 각 scenario는 저장 성공, 열린 조회 화면 no-refresh 갱신, 새로고침 후 영속 상태를 분리해 `save failed`, `save succeeded but realtime failed`, `save and realtime succeeded`, `inconclusive` 중 하나로 분류한다.
- browser snapshot, screenshot, console/network 요약을 사용할 때도 전체 URL query, access code, room UUID, response body 원문은 문서에 남기지 않는다.
- 브라우저 세션은 Stage 종료 전에 닫고 teardown 결과를 보고서에 기록한다.

### Scenario 계약

| 시나리오 | Binary pass condition | 실제 표면 | 테스트/검증 ID |
|---|---|---|---|
| Happy path — 상세 점수 | 운영 편집 세션에서 상세 점수 저장 후 조회 세션이 새로고침 없이 같은 결과를 표시한다. | Playwright MCP 두 브라우저/탭 smoke | `manual-prod-detail-realtime-smoke` |
| Edge — `세트 점수만` | 운영 편집 세션에서 승자 선택 후 조회 세션이 새로고침 없이 같은 승자를 표시한다. | Playwright MCP 두 브라우저/탭 smoke | `manual-prod-set-only-realtime-smoke` |
| Adjacent regression — 저장과 delivery 분리 | no-refresh 갱신 실패 시 새로고침 후 영속 상태로 저장 성공 여부를 확인해 delivery 실패와 구분한다. | Playwright MCP 새로고침 확인과 sanitized console/network 요약 | `manual-prod-save-vs-delivery-classification` |

### 검증

```powershell
git status --short
git diff --check
```

실제 브라우저 검증은 Playwright MCP로 수행하고, 단계 보고서에는 sanitized 결과와 teardown 결과만 기록한다.

### 커밋

```text
Task #140 Stage 2: 운영 Realtime smoke 확인
```

## Stage 3 — 최종 보고와 PR 직전 점검

### 산출물

신규:

- `mydocs/report/task_140_report.md`

### 변경 내용

- Stage 1~2 결과를 기준으로 수용 기준별 OK/MISS/BLOCKED를 정리한다.
- 결함이나 확인 불가 항목이 있으면 원인 후보와 별도 승인 필요 범위를 기록한다.
- PR 생성, 원격 push, merge는 수행하지 않고 PR 직전 상태에서 멈춘다.

### 검증

```powershell
git diff --check
git status --short
git log --oneline origin/main..HEAD
```

### 커밋

```text
Task #140 Stage 3 + 최종 보고서: 운영 Realtime smoke 결과 정리
```

## 검증

- 각 Stage 검증 명령은 단계 보고서 작성 전에 실행한다.
- production code 변경이 없으므로 RED→GREEN TDD는 적용하지 않는다. 적용 제외 근거는 문서·운영 확인 산출물만 변경한다는 점이다.
- Markdown LSP가 설정돼 있지 않으면 `git diff --check`와 문서 재읽기로 검증한다.
- 브라우저를 실행한 검증은 종료와 잔류 세션 없음 확인을 기록한다.
- 실패한 검증은 단계 완료로 처리하지 않고 blocked 또는 inconclusive로 기록한다.
- `.omo/`처럼 에이전트가 만든 미추적 실행 산출물은 stage하지 않는다.

## 커밋

- 구현계획서는 별도 커밋 `Task #140: 구현 계획서 작성`으로 기록한다.
- 단계 커밋은 해당 Stage 산출물과 `mydocs/working/task_140_stage{N}.md`를 함께 묶는다.
- 최종 커밋은 Stage 3 산출물과 `mydocs/report/task_140_report.md`를 함께 묶는다.
- PR branch push와 PR 생성은 이번 지시 범위에서 수행하지 않고 중단한다.

## 단계 의존성

- Stage 2는 Stage 1에서 운영 사전 조건 확인 결과를 기록한 뒤 진행한다.
- Stage 3은 Stage 2의 smoke 결과와 브라우저 teardown 결과가 기록된 뒤 진행한다.
- 운영 권한 또는 브라우저 자동화 접근이 부족하면 해당 항목을 추정하지 않고 blocked 또는 inconclusive로 최종 보고한다.

## 위험과 대응

- **운영 권한 부족**: 접근할 수 없는 Dashboard·배포 설정은 확인 불가로 기록하고 추정하지 않는다.
- **비밀값 노출**: URL query, token, key, access code, room UUID, project ref, response body 원문은 복사하지 않는다.
- **운영 데이터 잔류**: 합성 방 생성이 필요하면 최소 데이터만 사용하고 식별값을 문서화하지 않는다.
- **원인 혼동**: 저장 성공, no-refresh delivery, 새로고침 후 영속 상태를 별도 관찰로 분리한다.
- **범위 확대**: smoke 실패 시 소스·운영 SQL·Realtime policy를 즉석 수정하지 않는다.

## 승인 기록

- 수행계획서 `task_140.md`는 커밋 `137369b3`로 작성됐다.
- 작업지시자의 현재 지시 `pr 직전까지 ulw`에 따라 구현계획서 작성부터 PR 생성 직전까지 연속 진행한다.
