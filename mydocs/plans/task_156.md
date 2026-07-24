# 수행계획서 — production CSP·hydration 및 no-refresh Realtime 재확인

GitHub Issue: [#156](https://github.com/kdm1jkm/ttscore/issues/156)

## 목적

production 환경에서 JavaScript 활성 Chromium 기준으로 dynamic route load와 hydration 상태를 재확인한다. CSP inline style 차단이 실제 사용자 화면에 영향을 주는지 원인과 영향 범위를 분리하고, no-refresh Realtime 동작을 production 또는 작업지시자가 승인한 배포 환경에서 재검증한다.

이번 task의 완료 조건은 production smoke 결과를 OK/MISS로 기록하고, 문제가 재현되면 관련 CSP·styling·Realtime 수정과 targeted 검증까지 수행해 사용자 경로의 실패 경계를 명확히 남기는 것이다.

## 배경

Task #148 전수 조사에서 Task #137 계열의 잔여 위험이 후속 Issue #156으로 분리됐다. Task #137은 진행 중 상세 점수 경기의 read-only 큰 점수 표시를 복구했지만, production JavaScript 활성 Chromium에서 dynamic route가 `This page couldn’t load`를 표시했고 콘솔에 CSP inline style 차단이 관측됐다고 기록했다. 또한 local direct Broadcast `CHANNEL_ERROR` 때문에 브라우저 간 새로고침 없는 Realtime 확인은 검증 한계로 남았다.

Issue #156은 이 잔여 위험을 production smoke, CSP 관찰, hydration/dynamic route load 확인, no-refresh Realtime 재검증으로 닫는 작업이다. 참고 대상은 [Task #137 최종 결과보고서](../report/task_137_report.md), [Task #148 최종 보고서](../report/task_148_report.md), Issue #137, Issue #144, Issue #148이다.

## 범위

### 포함

- production browser smoke로 dynamic route load와 hydration 확인
- console, network, CSP violation 관찰과 사용자 영향 분리
- no-refresh Realtime smoke 또는 실패 경계 기록
- 필요한 경우 CSP, styling, hydration, Realtime 관련 소스 수정
- 수정이 발생한 계약을 방어하는 targeted tests와 production smoke 재검증
- 검증 결과를 단계 보고서와 최종 보고서에 기록

### 제외

- 전체 디자인 리뉴얼
- unrelated routing 변경
- Supabase destructive operation
- 운영 secret 원문 기록
- 별도 Issue로 분리된 pnpm workspace script 호환성·hosted Realtime 계측(Task #157) 전체 범위
- 운영 DB schema/migration 변경. 단, smoke에 필요한 읽기·쓰기 사용자 경로 실행은 범위에 포함한다.

## 설계 방향

- 먼저 production 관측을 재현 가능한 smoke 절차로 고정한다. dynamic route load, hydration, CSP, Realtime을 같은 세션에서 섞어 판정하지 않고 각각 OK/MISS와 원본 증거를 분리한다.
- Next.js 코드 또는 설정을 수정하기 전 `node_modules/next/dist/docs/`의 관련 문서를 확인한다. 특히 CSP, App Router dynamic route, production build/start, hydration 관련 문서를 우선한다.
- CSP 문제가 확인되면 보안을 약화시키는 광범위한 `unsafe-inline` 완화보다 Next.js 16과 현재 styling 방식에 맞는 최소 정책 조정을 우선 검토한다.
- Realtime 검증은 운영 secret 원문을 기록하지 않고, production 또는 작업지시자가 승인한 배포 환경에서 두 브라우저/두 세션의 사용자 경로로 확인한다. 실패하면 저장 성공, authoritative snapshot 수렴, subscription/transport 실패를 분리한다.
- 로컬 서버 검증이 필요하면 Issue 번호 기준 계산 포트 `10156`을 사용한다. `pnpm dev -p 10156` 또는 `pnpm start -p 10156`로만 실행하고, 포트 점유 시 임의 포트로 전환하지 않는다.
- 작업 산출물 문서는 Hyper-Waterfall 내부 기록으로 `mydocs/`에 둔다. 제품·사용자·기여자·외부 통합·API·아키텍처·로드맵 문서는 기본적으로 변경하지 않는다.

## 문서 위치 판단

이번 task는 제품/사용자/기여자/외부 통합/API/아키텍처/로드맵 문서를 기본 생성, 이동, 수정하지 않는다. 수행계획서·구현계획서·단계 보고서·최종 보고서는 내부 작업 산출물이므로 `mydocs/` 아래에 둔다. 구현 중 제품 또는 운영 문서 변경 필요가 새로 확인되면 다음 단계 승인 요청 전에 위치 판단을 갱신한다.

| 파일 | 분류 | 대상 독자 | 선택 위치 | 대안 위치 | 선택 이유 |
|---|---|---|---|---|---|
| `mydocs/plans/task_156.md` | 작업 산출물 | 내부 작업자·작업지시자 | `mydocs/plans/` | 공식 문서 루트 | 수행 전 범위·설계·검증 기준 고정 문서다. |
| `mydocs/plans/task_156_impl.md` | 작업 산출물 | 내부 작업자·작업지시자 | `mydocs/plans/` | 공식 문서 루트 | 승인 후 단계별 구현·검증·커밋 계획을 구체화하는 내부 문서다. |
| `mydocs/working/task_156_stage{N}.md` | 작업 산출물 | 내부 작업자·작업지시자 | `mydocs/working/` | 공식 문서 루트 | 단계별 관측·수정·검증 기록이며 사용자용 문서가 아니다. |
| `mydocs/report/task_156_report.md` | 작업 산출물 | 내부 작업자·작업지시자 | `mydocs/report/` | 공식 문서 루트 | 최종 production smoke와 잔여 위험 정리 문서다. |
| 제품/운영 절차 문서 | 공식 문서/운영 매뉴얼 | 사용자·기여자·에이전트 | 변경 없음 | `docs/`, `mydocs/manual/` | 현재 Issue의 수용 기준은 제품 문서 변경이 아니라 production 동작 재확인과 필요한 코드 수정이다. |

## 예상 변경 파일

신규:

- `mydocs/plans/task_156.md`
- `mydocs/plans/task_156_impl.md`
- `mydocs/working/task_156_stage{N}.md`
- `mydocs/report/task_156_report.md`

수정 후보:

- `next.config.ts`
- `src/app/**`
- `src/components/**`
- `src/lib/**`
- `src/server/**`
- `tests/**/*.test.ts`

이번 task 산출물:

- `mydocs/plans/task_156.md`
- `mydocs/plans/task_156_impl.md`
- `mydocs/working/task_156_stage{N}.md`
- `mydocs/report/task_156_report.md`

## 잠정 단계

- **Stage 1 — production 재현 기준과 Next.js 문서 확인**
  - production URL, 대상 dynamic route, 관측 항목, console/network/CSP 수집 방법을 고정한다.
  - Next.js 16 관련 문서에서 CSP, dynamic route, production hydration 검증에 필요한 제약을 확인한다.
- **Stage 2 — production browser smoke와 실패 경계 분리**
  - JavaScript 활성 Chromium에서 dynamic route load, hydration, CSP violation, no-refresh Realtime을 관찰한다.
  - 각 항목을 OK/MISS로 분리하고 실패 원본 증거를 기록한다.
- **Stage 3 — 필요한 최소 수정과 targeted 검증**
  - Stage 2에서 재현된 실제 결함만 소스 수정한다.
  - 변경 계약을 방어하는 targeted tests와 필요한 로컬 production smoke를 실행한다.
- **Stage 4 — production 재검증과 최종 정리**
  - 수정 후 production 또는 승인된 배포 환경에서 dynamic route/hydration/CSP/Realtime을 재확인한다.
  - 잔여 위험, 실패 경계, 후속 Issue 필요 여부를 최종 보고서에 기록한다.

## 검증 계획

### 단계별 검증

- Stage 1
  - `gh issue view 156 --json number,title,state,body`
  - `node_modules/next/dist/docs/` 관련 문서 확인
  - production smoke 대상 URL과 테스트 데이터 식별. 운영 secret 원문은 기록하지 않는다.
- Stage 2
  - JavaScript 활성 Chromium production browser smoke
  - console/CSP/network 관찰 결과 기록
  - dynamic route load와 hydration OK/MISS 기록
  - no-refresh Realtime smoke 또는 실패 경계 기록
- Stage 3
  - 변경 범위에 맞춘 targeted tests
  - 필요 시 `corepack pnpm lint`
  - 필요 시 `corepack pnpm build`
  - 필요 시 `pnpm start -p 10156` 또는 `pnpm dev -p 10156` smoke와 서버 종료 결과 기록
- Stage 4
  - production 또는 승인된 배포 환경 browser smoke 재실행
  - `git diff --check`
  - `git status --short`

### 통합 검증

- production dynamic route load/hydration 결과가 OK/MISS로 기록된다.
- CSP violation이 있으면 영향 화면과 원인이 분리되어 기록된다.
- no-refresh Realtime이 통과하거나 실패 경계가 저장, snapshot, subscription/transport 중 어디인지 분리된다.
- 실제 결함 수정이 발생하면 관련 targeted tests가 통과한다.
- PR 준비 전 `git status --short`가 비어 있고 `git diff --check`가 통과한다.

## 리스크

- **production 접근·데이터 제약**: 운영 secret 원문을 기록할 수 없고 운영 데이터 변경은 제한된다. 사용자 경로 smoke에 필요한 최소 입력만 사용하고 원문 secret 대신 설정 존재 여부와 결과만 기록한다.
- **CSP 완화 과다 위험**: 문제 재현만 보고 광범위한 inline 허용을 넣으면 보안 회귀가 생긴다. Next.js 16 문서와 현재 styling 산출물을 근거로 최소 변경을 우선한다.
- **Realtime 원인 혼동**: 저장 실패, authoritative snapshot 지연, Broadcast/channel 오류, 브라우저 subscription 실패가 같은 증상처럼 보일 수 있다. 두 세션 관측과 network/console 로그로 경계를 나눈다.
- **배포 반영 지연**: production 재검증은 배포 상태에 종속된다. 즉시 production 반영이 불가능하면 승인된 배포 환경에서 재검증하고 production 잔여 확인을 명시한다.
- **Next.js 16 지식 차이**: 일반 Next.js 관성으로 설정을 변경하면 최신 버전 제약을 놓칠 수 있다. 관련 `node_modules/next/dist/docs/` 문서를 먼저 확인한다.

## 승인 요청 사항

- production browser smoke를 먼저 수행해 dynamic route/hydration, CSP, no-refresh Realtime을 항목별 OK/MISS로 분리하는 진행 방식
- 재현된 실제 결함에 한해 CSP·styling·hydration·Realtime 최소 수정을 수행하는 범위
- 운영 secret 원문과 Supabase destructive operation을 제외하고 사용자 경로 smoke만 수행하는 제한
- 작업 산출물을 `mydocs/`에만 작성하고 제품/운영 공식 문서는 기본 변경하지 않는 문서 위치 판단
- 로컬 서버가 필요할 때 계산 포트 `10156`만 사용하는 검증 정책

수행계획 승인 후 `task_156_impl.md`에서 단계별 산출물, 검증 명령, 커밋 메시지를 구체화한다.
