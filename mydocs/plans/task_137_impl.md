# Task #137 구현계획서

수행계획서: [`task_137.md`](task_137.md)
GitHub Issue: [#137](https://github.com/kdm1jkm/ttscore/issues/137)

## 단계 개요

| Stage | 제목 | 주요 산출 | 검증 |
|---|---|---|---|
| 1 | 회귀 테스트와 연결 계약 확정 | `tests/domain/match/match-read-only-model.test.ts`, `tests/ui/room-access-ui.test.ts` | 관련 Node 테스트, `git diff --check` |
| 2 | 진행 중 읽기 전용 점수 연결 복구 | `src/app/r/[roomCode]/m/[matchIndex]/match-input-client.tsx` | 관련 Node 테스트, `pnpm lint`, `git diff --check` |
| 3 | 로컬 브라우저·통합 검증과 보고 | `mydocs/working/task_137_stage3.md`, `mydocs/report/task_137_report.md` | `pnpm test`, `pnpm build`, dev/start 포트 `10137` 스모크, `git diff --check` |

## 문서 위치 확인

수행계획서의 "문서 위치 판단"과 실제 Stage 산출물 경로가 일치한다. 제품/사용자/기여자/외부 통합/API/아키텍처/로드맵 문서는 생성·이동·수정하지 않는다.

| 파일 | 수행계획서상 선택 위치 | Stage 산출물 경로 | 일치 여부 | 비고 |
|---|---|---|---|---|
| `mydocs/plans/task_137_impl.md` | `mydocs/` | `mydocs/plans/task_137_impl.md` | OK | 작업 산출물 |
| `mydocs/working/task_137_stage{N}.md` | `mydocs/` | `mydocs/working/task_137_stage{N}.md` | OK | 단계 보고서 |
| `mydocs/report/task_137_report.md` | `mydocs/` | `mydocs/report/task_137_report.md` | OK | 최종 결과보고서 |
| 해당 없음 | 공식 제품 문서 변경 없음 | 해당 없음 | OK | 렌더링 결함 수정이며 공식 문서 계약 변경 없음 |

## Stage 1 — 회귀 테스트와 연결 계약 확정

### 산출물

신규:

- `mydocs/working/task_137_stage1.md`

수정:

- `tests/domain/match/match-read-only-model.test.ts`
- `tests/ui/room-access-ui.test.ts`

### 변경 내용

- `scoreboardPointScore`가 현재 활성 세트의 partial point를 보존하고 swapped 방향만 바꾸는 계약을 경계값으로 보강한다.
- `setWinsForDisplay`가 진행 중 partial set을 세트 승수로 집계하지 않는 계약을 현재 결함의 대조군으로 유지한다.
- `room.access === "view"` read-only 분기와 로컬 `scoreboardActive` 분기가 진행 중일 때 같은 `scoreboardScore`를 `MatchReadOnlyScreen`에 전달해야 함을 자동 테스트로 고정한다.
- 완료 경기 분기에서는 진행 중 point 전달을 금지하고 기존 final set wins fallback을 유지해야 함을 테스트로 고정한다.
- 코드 수정 전 `node_modules/next/dist/docs/` 존재 여부와 현재 Next.js 문서 확인 결과를 단계 보고서에 기록한다. 의존성이 설치돼 있지 않으면 설치 후 재확인하거나, docs 부재를 제한 사항으로 기록한다.

### 검증

```bash
node --env-file-if-exists=.env --test tests/domain/match/match-read-only-model.test.ts tests/ui/room-access-ui.test.ts
git diff --check
```

### 커밋

```text
Task #137 Stage 1: 읽기 전용 점수 회귀 테스트 추가
```

## Stage 2 — 진행 중 읽기 전용 점수 연결 복구

### 산출물

신규:

- `mydocs/working/task_137_stage2.md`

수정:

- `src/app/r/[roomCode]/m/[matchIndex]/match-input-client.tsx`
- Stage 1 테스트 파일 — 구현과 테스트 문맥이 맞지 않을 때만 최소 보정

### 변경 내용

- `MatchInputClient`의 `isRoomCompleted || room.access === "view"` read-only 반환에서 진행 중 조회(`room.access === "view"`이고 완료 상태가 아님)일 때 `scoreboardScore`를 전달한다.
- 완료 상태(`isRoomCompleted` 또는 `initialIsFinal`)는 `scoreboardScore`를 전달하지 않아 `MatchReadOnlyScreen`의 `setWinsForDisplay` fallback이 최종 세트 결과를 표시하게 한다.
- `serveDisplay`와 `swapped` 계산은 기존 경계를 유지하고, A/B 점수 원천과 저장 모델은 변경하지 않는다.
- `MatchReadOnlyScreen` API는 기존 optional `scoreboardScore` 계약을 유지한다. 컴포넌트 내부 구조 변경은 테스트가 요구할 때만 최소화한다.

### 검증

```bash
node --env-file-if-exists=.env --test tests/domain/match/match-read-only-model.test.ts tests/ui/room-access-ui.test.ts
pnpm lint
git diff --check
```

### 커밋

```text
Task #137 Stage 2: 읽기 전용 진행 점수 연결 복구
```

## Stage 3 — 로컬 브라우저·통합 검증과 보고

### 산출물

신규:

- `mydocs/working/task_137_stage3.md`
- `mydocs/report/task_137_report.md`

수정:

- Stage 3 검증 중 발견된 최소 결함 파일 — 검증 실패 복구가 필요한 경우만

### 변경 내용

- 계산 포트 `10137`에서 개발 서버와 production 서버를 각각 실행하고, 편집 링크와 조회 링크 두 브라우저로 진행 중 상세 점수의 큰 점수 일치를 확인한다.
- 현재 포인트 `1:0`, 활성 세트 변경, 좌우 교환, 새로고침 후 영속 snapshot 표시를 확인한다.
- Realtime authoritative snapshot 확인은 로컬 환경에서 가능하면 수행한다. #136 미완료 또는 운영 설정 부재로 운영 Realtime 확인이 막히면 그 조건과 미수행 범위를 최종 보고서에 명시한다.
- 통합 검증과 최종 결과보고서를 정리하되, 작업지시자의 지시대로 PR 게시 직전에서 멈춘다.

### 검증

```bash
pnpm test
pnpm build
pnpm dev -p 10137
pnpm start -p 10137
git diff --check
```

### 커밋

```text
Task #137 Stage 3: 검증과 최종 보고 정리
```

## 검증

- 각 Stage 검증 명령은 단계 보고서 작성 전에 실행한다.
- 실패한 검증은 단계 완료로 처리하지 않고 같은 Stage 안에서 원인을 수정한 뒤 재실행한다.
- `pnpm dev -p 10137`와 `pnpm start -p 10137`는 같은 계산 포트만 사용하고, 서버 종료 결과를 단계 보고서와 최종 보고서에 기록한다.
- 운영 검증은 #136 복구 여부와 운영 접근 가능성에 종속된다. 불가능하면 완료로 위장하지 않고 검증 한계로 분리한다.

## 커밋

- 단계 커밋은 단계 산출물과 `mydocs/working/task_137_stage{N}.md`를 함께 묶는다.
- 구현계획서 커밋 메시지는 `Task #137: 구현 계획서 작성`이다.
- 단계 커밋 메시지는 구현계획서의 Stage별 커밋 형식을 따른다.
- 최종 보고서는 Stage 3 커밋에 함께 포함한다.

## 단계 의존성

- Stage 2는 Stage 1의 실패 또는 회귀 테스트가 현재 결함을 고정한 뒤 진행한다.
- Stage 3은 Stage 2 구현과 관련 테스트·lint가 통과한 뒤 진행한다.
- 작업지시자가 같은 스레드에서 "PR 직전까지 승인"을 명시했으므로 Stage 보고 후 추가 승인 대기는 생략하고 PR 게시 직전까지 연속 진행한다.

## 위험과 대응

- **완료 경기 회귀**: `scoreboardScore`를 무조건 전달하지 않고 진행 중 조회 상태에서만 전달한다. 완료 상태 테스트와 fallback 테스트를 둔다.
- **정적 테스트 취약성**: 기존 UI 테스트 관례를 우선 따르되, 값 기반 보장이 필요한 부분은 순수 모델 테스트로 보강한다.
- **Next.js 문서 부재**: `node_modules`가 없거나 `node_modules/next/dist/docs/`가 배포 패키지에 없으면 설치·확인 시도와 부재 사실을 보고서에 남긴다.
- **검증 서버 잔류**: dev/start 모두 포트 `10137`만 사용하고 `hub stop` 또는 프로세스 종료 확인으로 잔류를 막는다.

## 승인 요청 사항

- 본 구현계획서는 승인된 수행계획서를 3개 Stage로 구체화한다.
- 작업지시자가 "PR 직전까지 승인"을 명시했으므로 이 구현계획에 따라 PR 게시 직전까지 진행한다.
