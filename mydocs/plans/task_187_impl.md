# Task #187 구현계획서 — 참가자 이름 제한 해제

수행계획서: [`task_187.md`](task_187.md)
GitHub Issue: [#187](https://github.com/kdm1jkm/ttscore/issues/187)

## 단계 개요

| Stage | 제목 | 주요 산출 | 검증 |
|---|---|---|---|
| 1 | 이름 입력 정책 정리 | `room-rules`, 폼 입력·UI, 단위 테스트 | `room-rules`, `room-form` 테스트 및 lint |
| 2 | 동명이인 등록 허용 | 생성 액션·서비스, 통합 테스트 | 생성·추가 서비스 테스트 및 lint |
| 3 | 경기 흐름 회귀 검증 | 회귀 테스트, 수동 시나리오, 최종 검증 | 전체 테스트, build, 포트 10187 수동 확인 |

## 문서 위치 확인

수행계획서의 문서 위치 판단과 일치한다. 제품 문서는 변경하지 않고 내부 작업 산출물만 `mydocs/`에 작성한다.

| 파일 | 수행계획서상 선택 위치 | Stage 산출물 경로 | 일치 여부 | 비고 |
|---|---|---|---|---|
| 작업 산출물 | `mydocs/` | `mydocs/plans/`, `mydocs/working/`, `mydocs/report/` | OK | 공개 제품 문서가 아닌 task 추적 기록 |

## Stage 1 — 이름 입력 정책 정리

### 산출물

수정:

- `src/domain/room-rules.ts`
- `src/app/actions/room-form.ts`
- `src/app/actions/room-create-form.ts`
- `src/app/create/create-room-setup.tsx`
- `src/app/r/[roomCode]/_controls/room-add-member-form.tsx`
- `tests/domain/room/room-rules.test.ts`
- `tests/domain/room/room-form.test.ts`

### 변경 내용

- 참가자 이름에서 길이 제한을 제거하되, 공백 이름 거부와 제어 문자 제거 정책은 유지한다.
- 서버 액션의 입력 정리에서 이름 자르기를 제거한다.
- 생성·추가 폼의 HTML 길이 제약을 새 정책과 일치시킨다.
- 빈 이름, 긴 이름, 제어 문자를 포함한 입력의 도메인·폼 회귀 테스트를 정리한다.

### 검증

```bash
pnpm test -- tests/domain/room/room-rules.test.ts tests/domain/room/room-form.test.ts
pnpm lint
git diff --check
```

### 커밋

```text
Task #187 Stage 1: 참가자 이름 길이 제한 해제
```

## Stage 2 — 동명이인 등록 허용

### 산출물

수정:

- `src/app/actions/room-create-form.ts`
- `src/server/room-application-service.ts`
- `src/domain/room-messages.ts`
- `src/domain/room-document.ts`
- `src/domain/room-events.ts`
- `tests/domain/room/room-application-service.test.ts`
- `tests/room-application-service.test.ts`
- 생성 액션 관련 테스트 파일

### 변경 내용

- 방 생성과 참가자 추가에서 이름으로 중복을 거부하는 검사를 제거한다.
- 같은 이름의 참가자가 각각 고유 ID를 유지해 대진·결과 흐름에서 구분되는지 테스트한다.
- 더 이상 사용하지 않는 중복 이름 오류 메시지와 회귀 기대값을 정리한다.

### 검증

```bash
pnpm test -- tests/domain/room/room-application-service.test.ts tests/room-application-service.test.ts
pnpm lint
git diff --check
```

### 커밋

```text
Task #187 Stage 2: 동명이인 참가자 등록 허용
```

## Stage 3 — 경기 흐름 회귀 검증

### 산출물

신규:

- `mydocs/working/task_187_stage3.md`

수정:

- Stage 1·2 변경의 회귀 테스트 파일

### 변경 내용

- 동명이인·긴 이름으로 생성한 경기방에서 결과 입력, 현황표, 순위 계산이 참가자 ID 기준으로 유지되는지 자동 테스트로 확인한다.
- Issue 포트 `10187`의 로컬 서버에서 등록·결과·표시 흐름을 수동 확인하고 종료 결과를 기록한다.

### 검증

```bash
pnpm test
pnpm build
pnpm start -p 10187
git diff --check
```

### 커밋

```text
Task #187 Stage 3: 참가자 이름 제한 해제 회귀 검증
```

## 검증

- 각 Stage 검증 명령은 단계 보고서 작성 전에 실행한다.
- 실패한 검증은 단계 완료로 처리하지 않는다.
- Issue #187의 검증 서버 포트는 `10000 + 187 = 10187`이다.

## 커밋

- Stage 커밋은 단계 산출물과 `mydocs/working/task_187_stage{N}.md`를 함께 묶는다.
- 커밋 메시지는 `Task #187 Stage {N}: {핵심 내용 요약}` 형식을 따른다.

## 단계 의존성

- Stage 2는 Stage 1의 공통 이름 입력 정책 확정 후 진행한다.
- Stage 3은 Stage 2의 동명이인 등록과 ID 기반 대진 생성 검증 후 진행한다.

## 위험과 대응

- **긴 이름 레이아웃**: 기존 말줄임표·가로 스크롤 동작을 수동 시나리오에서 확인한다.
- **경로별 정책 불일치**: 생성 액션, 기존 방 추가, 서비스 직접 호출을 각각 테스트한다.
- **표시 이름 기반 식별 잔존**: 동명이인 두 명이 각기 다른 ID로 결과·순위에 반영되는지 통합 테스트로 확인한다.

## 승인 요청 사항

- 작업지시자가 수행계획서부터 최종보고서까지 승인하여, 위 Stage 분할과 검증 명령을 승인된 것으로 기록한다.
