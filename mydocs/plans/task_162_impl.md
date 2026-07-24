# Task #162 구현계획서

수행계획서: [`task_162.md`](task_162.md)
GitHub Issue: [#162](https://github.com/kdm1jkm/ttscore/issues/162)

## 단계 개요

| Stage | 제목 | 주요 산출 | 검증 |
|---|---|---|---|
| 1 | 구현계획 확정 | `mydocs/plans/task_162_impl.md`, `mydocs/working/task_162_stage1.md` | `git diff --check` |
| 2 | Event revision 반환과 local 갱신 | `src/app/actions/event-form.ts`, `src/app/actions/events.ts`, `src/app/event-console.tsx`, `mydocs/working/task_162_stage2.md` | `node --env-file-if-exists=.env --test tests/event-competition-form.test.ts tests/event-competition-ui.test.ts`, `git diff --check` |
| 3 | Revision policy targeted tests | `tests/event-competition-form.test.ts`, `tests/event-competition-ui.test.ts`, `mydocs/working/task_162_stage3.md` | `node --env-file-if-exists=.env --test tests/event-competition-form.test.ts tests/event-competition-ui.test.ts`, `git diff --check` |
| 4 | 통합 검증과 최종 보고 | `mydocs/working/task_162_stage4.md`, `mydocs/report/task_162_report.md` | `node --env-file-if-exists=.env --test tests/event-competition-form.test.ts tests/event-competition-ui.test.ts`, `git diff --check`, `git status --short` |

## 문서 위치 확인

| 파일 | 수행계획서상 선택 위치 | Stage 산출물 경로 | 일치 여부 | 비고 |
|---|---|---|---|---|
| `mydocs/plans/task_162_impl.md` | `mydocs/plans/` | `mydocs/plans/task_162_impl.md` | OK | 구현계획서 표준 위치다. |
| `mydocs/working/task_162_stage{N}.md` | `mydocs/working/` | `mydocs/working/task_162_stage{N}.md` | OK | 단계 완료보고서 표준 위치다. |
| `mydocs/report/task_162_report.md` | `mydocs/report/` | `mydocs/report/task_162_report.md` | OK | 최종 결과보고서 표준 위치다. |
| 제품/사용자/기여자/외부 통합/API/아키텍처/로드맵 문서 | 해당 없음 | 해당 없음 | OK | 이번 task는 공식 문서 변경을 제외한다. |

## Stage 1 — 구현계획 확정

### 산출물

신규:

- `mydocs/plans/task_162_impl.md`
- `mydocs/working/task_162_stage1.md`

수정:

- 없음

### 변경 내용

- 수행계획서 승인 범위를 Stage별 산출물, 검증 명령, 커밋 메시지로 고정한다.
- Task #155 보고서 파일 부재, Next.js 설치 문서 부재와 공식 docs 대체 확인을 기록한다.

### 검증

```bash
git diff --check
```

### 커밋

```text
Task #162 Stage 1: 구현계획 확정
```

## Stage 2 — Event revision 반환과 local 갱신

### 산출물

- `src/app/actions/event-form.ts`
- `src/app/actions/events.ts`
- `src/app/event-console.tsx`
- `mydocs/working/task_162_stage2.md`

### 변경 내용

- `ResourceFormState`에 `revision?: number`를 추가해 Event action 성공 결과가 serializable revision을 반환할 수 있게 한다.
- `updateEventNameAction`은 `updateEventName` 성공 record의 `revision`을 반환한다.
- `reorderEventCompetitionAction`은 `reorderEventCompetition` 성공 record의 `revision`을 반환한다.
- `EventConsole`은 `useState(snapshot.revision)`으로 hidden `expectedRevision` 값을 관리하고, name/competition action state 중 성공 revision이 있으면 local revision을 갱신한다.
- 실패 path, rate-limit path, validation path는 revision을 갱신하지 않는다.

### 검증

```bash
node --env-file-if-exists=.env --test tests/event-competition-form.test.ts tests/event-competition-ui.test.ts
git diff --check
```

### 커밋

```text
Task #162 Stage 2: Event revision 갱신 구현
```

## Stage 3 — Revision policy targeted tests

### 산출물

- `tests/event-competition-form.test.ts`
- `tests/event-competition-ui.test.ts`
- `mydocs/working/task_162_stage3.md`

### 변경 내용

- Event actions가 mutation 성공 후 `revision`을 반환하는 정책을 source-level targeted test로 고정한다.
- EventConsole이 `snapshot.revision` 직접 사용이 아니라 local `revision` state를 hidden input에 쓰고 action state revision으로 갱신하는 정책을 targeted test로 고정한다.
- CompetitionConsole의 existing local revision pattern도 같은 테스트에서 비교 가능하게 유지한다.

### 검증

```bash
node --env-file-if-exists=.env --test tests/event-competition-form.test.ts tests/event-competition-ui.test.ts
git diff --check
```

### 커밋

```text
Task #162 Stage 3: revision 정책 회귀 테스트 추가
```

## Stage 4 — 통합 검증과 최종 보고

### 산출물

- `mydocs/working/task_162_stage4.md`
- `mydocs/report/task_162_report.md`

### 변경 내용

- Task #162 수용 기준별 OK/MISS를 최종 검증으로 정리한다.
- 최종 보고서에 변경 파일, 검증 결과, 남은 리스크, 후속 작업 후보를 기록한다.
- UI 시각 변경이 아니라 hidden state/action return 정책 변경이므로 browser smoke는 targeted tests가 계약을 방어하지 못할 때만 수행한다.

### 검증

```bash
node --env-file-if-exists=.env --test tests/event-competition-form.test.ts tests/event-competition-ui.test.ts
git diff --check
git status --short
```

### 커밋

```text
Task #162 Stage 4 + 최종 보고서: revision 정책 검증 완료
```

## 검증

- 각 Stage 검증 명령은 단계 보고서 작성 전에 실행한다.
- 실패한 검증은 단계 완료로 처리하지 않는다.
- 계획 변경이 필요하면 구현계획서를 먼저 갱신하고 작업지시자 승인을 받는다.
- 문서 위치가 수행계획서 판단과 달라지면 구현 전에 수행계획서 또는 구현계획서를 갱신하고 작업지시자 승인을 받는다.

## 커밋

- 단계 커밋은 단계 산출물과 `mydocs/working/task_162_stage{N}.md`를 함께 묶는다.
- 커밋 메시지는 `Task #162 Stage {N}: {핵심 내용 요약}` 형식을 따른다.
- 최종 단계는 `Task #162 Stage 4 + 최종 보고서: revision 정책 검증 완료`로 최종 보고서와 함께 묶는다.

## 단계 의존성

- Stage 2는 Stage 1 구현계획 확정 후 진행한다.
- Stage 3은 Stage 2 구현과 검증 후 진행한다.
- Stage 4는 Stage 3 targeted tests 통과 후 진행한다.

## 위험과 대응

- **Next.js 설치 문서 부재**: `node_modules/next/dist/docs/`가 없고 `pnpm install`은 lockfile overrides mismatch로 실패했다. 공식 Next.js 16 Server Actions/Forms 문서와 React `useActionState` 문서로 계약을 확인했고, 설치 상태 회복은 이번 task 범위 밖으로 둔다.
- **Server Action return shape 노출**: raw record를 클라이언트에 반환하지 않고 `{ message, revision }`처럼 UI에 필요한 serializable field만 반환한다.
- **테스트의 source-level 한계**: 기존 Event/Competition UI 테스트가 source-level 계약 테스트이므로 같은 스타일을 유지한다. 실제 browser smoke가 필요하면 Stage 4에서 포트 `10162`로 수행한다.

## 승인 요청 사항

- 작업지시자가 이미 "최종보고서까지 승인"을 명시했으므로 Stage 1~4를 이 구현계획에 따라 진행한다.
- PR 게시와 merge는 최종 보고 이후 별도 승인 경계로 남긴다.
