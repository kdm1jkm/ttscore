# Task #30 구현계획서 - 셔플 설정을 공정성 중심 토글로 단순화

수행계획서: [`task_30.md`](task_30.md)
GitHub Issue: [#30](https://github.com/kdm1jkm/ttscore/issues/30)

## 단계 개요

| Stage | 제목 | 주요 산출 | 검증 |
|---|---|---|---|
| 1 | 대진 생성 셔플 요청 규칙 | `src/server/room-application-service.ts`, `tests/room-application-service.test.ts` | 토글 켬·끔과 CAS 재시도 단위 테스트 |
| 2 | 임시 토글과 경기 시작 연결 | 설정·실행 컴포넌트, 서버 액션, 폼 테스트 | 요청 파싱, lint, 관련 단위 테스트 |
| 3 | 수용 기준과 통합 검증 | `mydocs/working/task_30_stage3.md` | 전체 lint·테스트·빌드, 가능한 수동 확인 |

## 문서 위치 확인

수행계획서의 문서 위치 판단을 그대로 따른다. 제품·사용자 대상 공식 문서는 변경하지 않고, 내부 작업 산출물만 `mydocs/`에 생성한다.

| 파일 | 수행계획서상 선택 위치 | Stage 산출물 경로 | 일치 여부 | 비고 |
|---|---|---|---|---|
| 구현계획서 | `mydocs/plans/task_30_impl.md` | `mydocs/plans/task_30_impl.md` | OK | 승인된 수행계획을 단계별 실행 단위로 구체화한다. |
| 단계 완료 보고서 | `mydocs/working/task_30_stage{N}.md` | `mydocs/working/task_30_stage{N}.md` | OK | 각 Stage의 검증 결과와 승인 근거를 기록한다. |
| 최종 보고서 | `mydocs/report/task_30_report.md` | `mydocs/report/task_30_report.md` | OK | 모든 Stage 승인 후에만 작성한다. |
| 공식 제품 문서 | 해당 없음 | 해당 없음 | OK | UI의 선택·잠김 안내가 제품 사용 정보를 제공하며 별도 공식 문서는 범위 밖이다. |

## Stage 1 — 대진 생성 셔플 요청 규칙

### 산출물

신규:

- `mydocs/working/task_30_stage1.md`

수정:

- `src/server/room-application-service.ts`
- `tests/room-application-service.test.ts`

### 변경 내용

- `generateSchedule` 입력에 영구 설정이 아닌 요청 단위의 셔플 여부를 추가한다. 기본값은 `false`다.
- 요청 값이 켜진 경우에만 기존 무작위 배열 알고리즘을 사용해 대진 생성용 참가자 ID 순서를 준비한다. 참가자 목록 순서와 방 문서는 재정렬하지 않는다.
- CAS 충돌이 발생해도 최초에 준비한 무작위 순서를 재사용하고, 현재 참가자 ID 구성만 기존 안전 규칙으로 재검증한다.
- 기존 `shuffleMembers` 서비스 메서드는 Stage 2에서 UI·액션·공개 함수를 함께 제거할 수 있도록 이 단계에서 대진 생성 로직과 독립되게 정리한다.
- 토글이 꺼진 경우 기존 입력 순서로 생성되는 대진, 켜진 경우의 결정 가능한 무작위 대진, 재시도 중 순서 고정 조건을 테스트한다.
- Stage 완료 보고서에 구현 결과와 검증 로그를 기록한다.

### 검증

```powershell
node --env-file-if-exists=.env --test tests/room-application-service.test.ts
pnpm lint
git diff --check
```

- 셔플 요청이 없거나 `false`이면 기존 참가자 ID 순서로 `generateRoundRobin`이 호출되는 결과여야 한다.
- `true`이면 테스트 난수에 따른 참가자 ID 순서가 대진에 반영돼야 한다.
- CAS 충돌 뒤에도 같은 요청에서 다시 무작위 순서를 뽑지 않아야 한다.

### 커밋

```text
Task #30 Stage 1: 대진 생성 셔플 규칙 구현
```

## Stage 2 — 임시 토글과 경기 시작 연결

### 산출물

신규:

- `mydocs/working/task_30_stage2.md`

수정:

- `src/server/rooms.ts`
- `src/app/actions/room-form.ts`
- `src/app/actions/rooms.ts`
- `src/app/r/[roomCode]/room-controls.tsx`
- `src/app/r/[roomCode]/room-run-controls.tsx`
- `src/app/r/[roomCode]/room-participants-control.tsx`
- `tests/room-form.test.ts`

### 변경 내용

- `경기 시작` 폼의 셔플 값을 안전하게 불리언으로 읽고 Stage 1의 `generateSchedule` 입력으로 전달한다.
- 설정 패널에 기존 `ChoiceGroup` 패턴의 키보드 조작 가능한 두 선택지 토글을 추가한다. 기본값은 `끔`이고, 상태는 `RoomControlPanel`의 클라이언트 상태로만 유지한다.
- 토글의 현재 선택, 대진 배치에만 적용되는 범위, 새로고침·재접속 시 초기화되는 임시 선택임을 안내한다.
- 대진이 생성된 뒤에는 기존 대진 설정처럼 토글을 비활성화하고 잠김 이유를 표시한다.
- 기존 `순서 섞기` 버튼, 해당 서버 액션, 서버 공개 함수를 제거한다. 참가자 행의 위·아래 이동과 삭제 동작은 유지한다.
- 폼 파싱의 기본값·활성값을 테스트하고, Stage 완료 보고서에 관련 자동 검증 결과를 기록한다.

### 검증

```powershell
node --env-file-if-exists=.env --test tests/room-form.test.ts tests/room-application-service.test.ts
pnpm lint
git diff --check
```

- 폼에 셔플 값이 없으면 `false`, 활성값이면 `true`로 읽혀야 한다.
- `경기 시작` 요청만 셔플 값을 전달하며, 방 문서·스냅샷·별도 저장 액션을 추가하지 않아야 한다.
- `순서 섞기` UI와 서버 경로는 남아 있지 않아야 한다.

### 커밋

```text
Task #30 Stage 2: 임시 셔플 토글 연결
```

## Stage 3 — 수용 기준과 통합 검증

### 산출물

신규:

- `mydocs/working/task_30_stage3.md`

수정:

- 필요 시 Stage 1·2 자동 검증에서 발견된 범위 내 결함 파일

### 변경 내용

- 셔플 켬·끔의 대진 배치, 참가자 목록 유지, 화면 내 선택 보존과 새로고침 뒤 기본값 초기화를 확인한다.
- 키보드만으로 선택지를 변경하고 현재 선택·안내·대진 생성 후 잠김 상태를 수동 확인한다.
- 로컬 Supabase 환경이 준비된 경우 실제 방 생성·참가자 추가·경기 시작 흐름을 확인한다. 환경이 없으면 임의 환경값을 만들지 않고 검증 한계로 단계 보고서에 기록한다.
- 전체 정적 검사·테스트·프로덕션 빌드와 Stage 완료 보고서를 작성한다. 로컬 개발 서버를 시작했다면 검증 직후 종료한다.

### 검증

```powershell
pnpm lint
pnpm test
pnpm build
git diff --check
git status --short
```

- lint, 전체 테스트, Next.js 프로덕션 빌드가 모두 통과해야 한다.
- 수동 확인에서 토글이 참가자 목록을 즉시 바꾸지 않고 `경기 시작` 때만 대진 배치에 적용됨을 확인한다.
- `git status --short`에는 Stage 3 산출물 외 의도하지 않은 변경이 없어야 한다.

### 커밋

```text
Task #30 Stage 3: 셔플 토글 수용 기준 검증
```

## 검증

- 각 Stage 검증 명령은 단계 보고서 작성 전에 실행한다.
- 실패한 검증은 해당 Stage 완료로 처리하지 않는다.
- 셔플 상태를 방 문서·스냅샷에 저장하거나 이미 생성된 대진을 바꾸는 요구가 생기면 구현을 멈추고 계획 변경 승인을 받는다.
- 문서 위치나 제품 변경 파일이 이 계획과 달라지면 구현 전에 계획을 갱신하고 승인받는다.
- 단계 보고서는 해당 Stage의 코드·테스트 변경과 같은 커밋에 포함한다.

## 커밋

- Stage 1: 대진 생성 서비스·테스트와 `task_30_stage1.md`
- Stage 2: 서버 액션·클라이언트 토글·테스트와 `task_30_stage2.md`
- Stage 3: 통합 검증 결과·범위 내 결함 수정과 `task_30_stage3.md`
- 커밋 메시지는 `Task #30 Stage {N}: {핵심 내용}` 형식을 따른다.

## 단계 의존성

- Stage 2는 Stage 1의 서비스 계약·테스트·완료 보고서 승인 후에만 진행한다.
- Stage 3은 Stage 2의 UI와 서버 요청 연결·완료 보고서 승인 후에만 진행한다.
- 최종 보고서와 PR 게시 절차는 Stage 3 승인 후에만 시작한다.

## 위험과 대응

- **CAS 재시도 중 결과 변경**: Stage 1에서 최초 무작위 ID 순서를 요청 수명 동안 재사용하는 테스트를 추가한다.
- **임시 선택의 영구화**: Stage 2에서 React 상태와 요청 필드만 사용하고, JSONB 문서·스냅샷·저장 액션 변경을 금지한다.
- **기존 조작 경로 누락**: Stage 2에서 수동 셔플의 UI·액션·공개 함수를 함께 제거하고 검색으로 잔여 참조를 확인한다.
- **수동 검증 환경 부재**: Stage 3에서 자동 검증을 먼저 완료하고, 로컬 Supabase 환경이 없으면 검증 한계를 명확히 기록한다.

## 승인 요청 사항

- Stage 1에서 요청 단위 셔플과 CAS 재시도 안정성을 먼저 확정하는 순서
- Stage 2에서 영구 저장 없이 클라이언트 임시 토글과 `경기 시작` 요청만 연결하는 범위
- Stage 3에서 전체 자동 검증과 가능한 수동 접근성 확인을 수행하는 범위
- 각 Stage의 소스·테스트·완료 보고서를 지정된 커밋 메시지로 함께 커밋하는 방식
