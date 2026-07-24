# Task #156 구현계획서

수행계획서: [`task_156.md`](task_156.md)
GitHub Issue: [#156](https://github.com/kdm1jkm/ttscore/issues/156)

## 단계 개요

| Stage | 제목 | 주요 산출 | 검증 |
|---|---|---|---|
| 1 | 재현 기준·문서·smoke 대상 확정 | `mydocs/working/task_156_stage1.md` | Issue/이전 보고서/Next.js 문서 확인, production smoke 대상 고정, `git diff --check` |
| 2 | production browser smoke와 실패 경계 분리 | `mydocs/working/task_156_stage2.md` | JavaScript 활성 Chromium smoke, console/CSP/network 관찰, dynamic route/hydration/Realtime OK·MISS 기록, `git diff --check` |
| 3 | 재현 결함 최소 수정과 targeted 검증 | source/config/test 변경 후보, `mydocs/working/task_156_stage3.md` | 변경 범위 targeted tests, 필요 시 `corepack pnpm lint`, `corepack pnpm build`, 포트 `10156` 로컬 smoke, `git diff --check` |
| 4 | production 재검증과 최종 보고 | `mydocs/working/task_156_stage4.md`, `mydocs/report/task_156_report.md` | production 또는 승인된 배포 환경 browser smoke 재실행, `git diff --check`, `git status --short` |

## 문서 위치 확인

수행계획서의 "문서 위치 판단"과 실제 Stage 산출물 경로가 일치한다. 제품/사용자/기여자/외부 통합/API/아키텍처/로드맵 문서는 기본 생성·이동·수정하지 않는다. 구현 중 공식 문서 변경 필요가 생기면 소스 수정 전에 계획서 보정과 작업지시자 승인을 먼저 받는다.

| 파일 | 수행계획서상 선택 위치 | Stage 산출물 경로 | 일치 여부 | 비고 |
|---|---|---|---|---|
| `mydocs/plans/task_156_impl.md` | `mydocs/plans/` | `mydocs/plans/task_156_impl.md` | OK | 구현계획서 |
| `mydocs/working/task_156_stage{N}.md` | `mydocs/working/` | `mydocs/working/task_156_stage{N}.md` | OK | 단계 보고서 |
| `mydocs/report/task_156_report.md` | `mydocs/report/` | `mydocs/report/task_156_report.md` | OK | 최종 보고서 |
| 제품/운영 절차 문서 | 변경 없음 | 해당 없음 | OK | 현재 수용 기준은 동작 재확인과 필요한 코드 수정이다. |

## Stage 1 — 재현 기준·문서·smoke 대상 확정

### 산출물

신규:

- `mydocs/working/task_156_stage1.md`

수정:

- 없음. 단, Stage 1 검증 기준을 정리하는 과정에서 구현계획 보정이 필요하면 `mydocs/plans/task_156_impl.md`를 먼저 갱신하고 승인받는다.

### 변경 내용

- Issue #156, [Task #137 최종 결과보고서](../report/task_137_report.md), [Task #148 최종 보고서](../report/task_148_report.md)의 잔여 위험 문구를 Stage 1 보고서에 근거로 요약한다.
- `node_modules/next/dist/docs/`에서 Next.js 16.2.10 기준 CSP, App Router dynamic route, production build/start, hydration 관련 문서를 확인한다.
- `node_modules/next/dist/docs/`가 설치되어 있지 않거나 해당 문서가 없으면 설치 상태와 부재 사실을 Stage 1 보고서에 기록하고, 코드 수정 전 대체 공식 문서 확인 필요 여부를 분리한다.
- production smoke 대상 URL, room 생성 또는 접근 방식, dynamic route 대상, Realtime 두 세션 역할을 고정한다.
- 운영 secret 원문은 문서에 남기지 않는다. secret·환경값은 존재 여부, 사용된 환경명, 관측 결과만 기록한다.
- 브라우저 관찰 항목을 dynamic route load, hydration, CSP violation, 저장 성공, authoritative snapshot 수렴, subscription/transport 상태로 나눈다.

### 검증

```bash
gh issue view 156 --json number,title,state,body
# node_modules/next/dist/docs/ 관련 문서 확인 결과를 Stage 1 보고서에 기록
# production smoke 대상 URL과 테스트 데이터 식별 결과를 Stage 1 보고서에 기록
git diff --check
```

### 커밋

```text
Task #156 Stage 1: production smoke 기준 확정
```

## Stage 2 — production browser smoke와 실패 경계 분리

### 산출물

신규:

- `mydocs/working/task_156_stage2.md`

수정:

- 없음. 단, smoke 중 즉시 수정하지 않으면 추가 관측이 불가능한 결함이 확인되면 Stage 2를 완료하지 않고 구현계획 보정 또는 Stage 3 선행 필요 여부를 작업지시자에게 보고한다.

### 변경 내용

- JavaScript 활성 Chromium으로 production dynamic route가 정상 load되는지 확인한다.
- hydration 성공 여부를 화면 상호작용, console 오류, Next.js runtime 오류로 확인한다.
- CSP violation을 console과 response header 기준으로 수집하고, 실제 화면 깨짐·상호작용 실패와 단순 경고를 분리한다.
- no-refresh Realtime은 두 브라우저/두 세션으로 저장 주체와 조회 주체를 분리해 확인한다.
- Realtime 실패 시 저장 요청 성공, 서버 authoritative snapshot 반영, refresh 후 반영, subscription/transport 실패를 각각 분리한다.
- Stage 2는 관측 단계다. 소스 코드는 수정하지 않고 실제 결함과 수정 후보를 Stage 3 입력으로 고정한다.

### 검증

```bash
# Browser Plugin: production dynamic route load와 hydration smoke
# Browser Plugin: console/CSP/network 관찰
# Browser Plugin: 두 세션 no-refresh Realtime smoke
# Stage 2 보고서에 OK/MISS와 원본 증거 기록
git diff --check
```

### 커밋

```text
Task #156 Stage 2: production smoke 실패 경계 분리
```

## Stage 3 — 재현 결함 최소 수정과 targeted 검증

### 산출물

신규:

- `mydocs/working/task_156_stage3.md`

수정 후보:

- `next.config.ts`
- `src/app/**`
- `src/components/**`
- `src/lib/**`
- `src/server/**`
- `tests/**/*.test.ts`

### 변경 내용

- Stage 2에서 MISS로 판정된 실제 사용자 영향 결함만 수정한다.
- CSP 수정이 필요하면 보안을 약화시키는 전역 `unsafe-inline` 완화보다 Next.js 16 문서와 현재 styling/runtime 요구에 맞는 최소 정책을 우선한다.
- hydration/dynamic route 수정이 필요하면 failing route의 App Router data flow, Client Component boundary, runtime-only 접근을 원인 단위로 고친다.
- Realtime 수정이 필요하면 저장 경로, Supabase channel subscription, snapshot recovery, client state reconciliation 중 재현된 실패 경계만 고친다.
- 변경한 observable contract를 targeted test로 고정한다. 기존 테스트 관례를 우선하고, source text만 보는 취약 테스트는 피한다.
- 로컬 서버 검증이 필요하면 계산 포트 `10156`만 사용한다. 포트 점유 시 임의 포트로 전환하지 않고 Stage 3 보고서에 충돌을 기록한다.

### 검증

```bash
# 변경 범위에 맞춘 targeted tests
corepack pnpm lint
corepack pnpm build
# 필요 시 pnpm dev -p 10156 또는 pnpm start -p 10156 smoke, 서버 종료 결과 기록
git diff --check
```

### 커밋

```text
Task #156 Stage 3: production 결함 최소 수정
```

## Stage 4 — production 재검증과 최종 보고

### 산출물

신규:

- `mydocs/working/task_156_stage4.md`
- `mydocs/report/task_156_report.md`

수정:

- Stage 4 검증 중 발견된 최소 결함 파일 — Stage 3 수정이 실제 production 재검증에서 부족한 경우만

### 변경 내용

- 수정 후 production 또는 작업지시자가 승인한 배포 환경에서 Stage 2와 같은 smoke matrix를 재실행한다.
- dynamic route load/hydration 결과를 OK/MISS로 기록한다.
- CSP violation이 남으면 영향 화면과 원인을 분리하고, 사용자 영향이 없으면 그 근거를 명시한다.
- no-refresh Realtime이 통과하면 두 세션 관측 증거를 기록한다. 실패하면 저장, snapshot, subscription/transport 중 어느 경계인지 최종 보고서에 남긴다.
- 전체 수용 기준, 검증 한계, 잔여 위험, 후속 Issue 필요 여부를 최종 결과보고서에 정리한다.

### 검증

```bash
# Browser Plugin: production 또는 승인된 배포 환경 smoke 재실행
# Stage 4 보고서와 최종 보고서에 수용 기준별 결과 기록
git diff --check
git status --short
```

### 커밋

```text
Task #156 Stage 4: production 재검증과 최종 보고 정리
```

## 검증

- 각 Stage 검증 명령과 browser smoke는 단계 보고서 작성 전에 실행한다.
- 실패한 검증은 단계 완료로 처리하지 않고 같은 Stage 안에서 원인을 수정하거나, 계획 변경이 필요하면 구현계획서를 갱신하고 작업지시자 승인을 받는다.
- `pnpm dev -p 10156`와 `pnpm start -p 10156`는 같은 계산 포트만 사용한다. 서버를 시작한 경우 단계 보고서와 최종 보고서에 종료 결과를 기록한다.
- production secret 원문, Supabase destructive operation, unrelated routing/design 변경은 검증 편의를 이유로 범위에 넣지 않는다.

## 커밋

- 구현계획서 커밋 메시지는 `Task #156: 구현 계획서 작성`이다.
- 단계 커밋은 단계 산출물과 `mydocs/working/task_156_stage{N}.md`를 함께 묶는다.
- 단계 커밋 메시지는 구현계획서의 Stage별 커밋 형식을 따른다.
- 최종 보고서는 Stage 4 커밋에 함께 포함한다.

## 단계 의존성

- Stage 2는 Stage 1의 재현 기준, 문서 확인, smoke 대상이 확정된 뒤 진행한다.
- Stage 3은 Stage 2에서 실제 MISS 또는 수정 필요성이 분리된 뒤 진행한다. Stage 2가 모두 OK이면 Stage 3은 소스 수정 없이 검증·보고만 수행하도록 보정 승인 요청한다.
- Stage 4는 Stage 3의 targeted 검증이 통과한 뒤 진행한다.
- 각 Stage 완료 후 단계 보고서와 커밋을 만든 다음 작업지시자 승인을 받아 다음 Stage로 진행한다.

## 위험과 대응

- **Next.js 문서 부재**: `node_modules` 또는 docs 경로가 없으면 부재 사실을 기록하고, 코드 수정 전 공식 문서 확인 대안을 먼저 마련한다.
- **CSP 보안 회귀**: inline 차단을 없애기 위해 전역 허용을 넣지 않는다. violation 원본, 영향 화면, 최소 허용 범위를 분리한다.
- **production 재현 불안정**: 배포 상태와 네트워크 영향으로 결과가 흔들릴 수 있다. 같은 smoke matrix와 원본 console/network 증거를 단계별로 남긴다.
- **Realtime 경계 혼동**: 저장 성공과 no-refresh 갱신 실패를 분리한다. refresh 후 authoritative snapshot과 subscription/transport 로그를 함께 본다.
- **운영 데이터/secret 노출**: 사용자 경로 smoke에 필요한 최소 데이터만 만들고 secret 원문은 문서화하지 않는다.
- **검증 서버 잔류**: 로컬 dev/start를 실행하면 `hub stop` 등으로 종료하고 종료 결과를 기록한다.

## 승인 요청 사항

- 본 구현계획서는 승인된 수행계획서를 4개 Stage로 구체화한다.
- Stage 1은 재현 기준·Next.js 문서·production smoke 대상 확정만 수행하고 소스 코드는 수정하지 않는다.
- Stage 2는 production 관측만 수행하고, 실제 수정은 Stage 3으로 분리한다.
- Stage 3은 Stage 2에서 재현된 실제 결함만 최소 수정하고 targeted 검증을 수행한다.
- Stage 4는 production 또는 승인된 배포 환경 재검증과 최종 보고서 작성까지 수행한다.

구현계획 승인 후 Stage 1을 진행한다.
