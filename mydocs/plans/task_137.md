# Task #137 수행계획서

GitHub Issue: [#137](https://github.com/kdm1jkm/ttscore/issues/137)

## 목적

진행 중인 상세 점수 경기의 읽기 전용 큰 점수판이 세트 승수가 아니라 현재 활성 세트 포인트를 표시하도록 복구한다. 편집 점수판에서 이미 계산하는 `scoreboardScore` 계약을 조회 화면에도 같은 의미로 연결해, `1:0`처럼 저장된 현재 포인트가 편집·조회 양쪽에서 일치해야 한다.

완료 경기의 최종 표시, 세트 탭의 세트별 저장 상태, 선수 좌우 교환과 활성 세트 변경 동작은 회귀시키지 않는다. 접근 모드와 경기 상태별 렌더링 연결을 자동 테스트로 고정한다.

## 배경

2026-07-19 로컬과 `https://ttscore.kro.kr` 운영 검증에서 진행 중인 상세 점수 경기의 읽기 전용 큰 점수가 현재 포인트 대신 세트 승수를 표시했다. 저장된 현재 세트 포인트가 `1:0`일 때 세트 탭에는 `1:0`이 보이지만 큰 점수는 `0:0`으로 남았고, 같은 경기의 편집 점수판은 현재 포인트를 올바르게 표시했다.

현재 `src/app/r/[roomCode]/m/[matchIndex]/match-input-client.tsx`는 편집 점수판 분기에는 `scoreboardScore`를 전달하지만 `room.access === "view"` 또는 완료 경기의 `MatchReadOnlyScreen` 분기에는 전달하지 않는다. `MatchReadOnlyScreen`은 `scoreboardScore`가 없으면 `setWinsForDisplay` fallback을 사용하므로 진행 중 조회 화면에서 큰 점수 의미가 현재 포인트에서 세트 승수로 바뀐다.

참고 이슈는 #72의 실시간 점수판 모드 도입, #136의 운영 Realtime 구독 복구다. #136은 새로고침 없는 전달 문제이고, 본 task는 새로고침 후에도 남는 렌더링 연결 결함을 다룬다.

## 범위

### 포함

- 진행 중 상세 점수 읽기 전용 화면에 현재 활성 세트의 `scoreboardScore` 전달
- 편집 점수판과 읽기 전용 점수판의 현재 포인트 의미 일치
- 세트 탭의 세트별 저장 상태와 큰 점수판의 현재 포인트 역할 분리 유지
- 완료 경기에서 승인된 최종 세트 결과 표시 유지
- 선수 좌우 교환, 활성 세트 변경, 새로고침·Realtime authoritative snapshot 뒤 동일 표시 검증
- 접근 모드(`edit`, `view`)와 경기 상태별 컴포넌트 연결 자동 테스트 추가
- 로컬 두 브라우저 입력·조회 수동 확인, #136 복구 후 운영 두 브라우저 확인 기록

### 제외

- `세트 점수만` 모드의 승자 입력 UI 변경
- 점수판 전체 디자인 개편
- 탁구 점수·세트 승리 규칙 변경
- 저장 문서, Supabase schema, Realtime protocol 변경
- 프로덕션 Realtime 구독 불능 복구 — 별도 이슈 #136 범위
- 운영 설정 변경 또는 배포 플랫폼 설정 변경

## 설계 방향

- `scoreboardPointScore(sets[activeSetIndex], swapped)`가 상세 점수판의 큰 숫자 현재 포인트 계약이다. 편집 점수판과 진행 중 읽기 전용 점수판 모두 이 값을 사용한다.
- 완료 경기의 큰 숫자는 최종 세트 결과 의미를 유지한다. `isFinalMatch(match)` 또는 방 완료 상태에서는 진행 중 포인트를 강제로 표시하지 않고 기존 `setWinsForDisplay` fallback 또는 완료 전용 계약을 유지한다.
- `MatchReadOnlyScreen`의 fallback은 컴포넌트 단독 사용과 완료 표시를 위한 보조 경로로 남기되, `MatchInputClient`의 진행 중 조회 분기에서는 명시적으로 `scoreboardScore`를 전달한다.
- 좌우 교환은 기존 `swapped` 인자를 단일 변환 지점으로 유지한다. A/B 원천 점수 자체를 바꾸거나 서버 저장 모델을 수정하지 않는다.
- 새 테스트는 기존 Node 기반 테스트 관례를 따른다. 순수 모델은 `tests/domain/match/match-read-only-model.test.ts`, 접근 모드별 연결은 `tests/ui/room-access-ui.test.ts` 또는 구현 중 분리한 작은 순수 연결 모델 테스트로 고정한다.
- Next.js 코드를 수정하기 전 `node_modules/next/dist/docs/`에서 현재 16.2.10의 Client Component, App Router client navigation 관련 문서를 확인한다.

## 문서 위치 판단

이번 task는 제품/사용자/기여자/외부 통합/API/아키텍처/로드맵 문서를 변경하지 않는다. 결함 수정 계획, 단계 보고, 최종 보고는 특정 작업 산출물이므로 `mydocs/` 아래에만 둔다.

| 파일 | 분류 | 대상 독자 | 선택 위치 | 대안 위치 | 선택 이유 |
|---|---|---|---|---|---|
| `mydocs/plans/task_137*.md`, `mydocs/working/task_137_stage*.md`, `mydocs/report/task_137_report.md` | 작업 산출물 | 작업지시자·내부 작업자·에이전트 | `mydocs/` | `docs/` | 특정 Issue의 계획·구현·검증·보고 기록이며 사용자 반복 참조 문서가 아니다. |
| 해당 없음 | 공식 제품 문서 | 사용자·기여자 | 해당 없음 | `docs/` | UI 표시 결함 수정이며 공식 문서 계약 변경이 없다. |

## 예상 변경 파일

신규:

- `mydocs/plans/task_137.md`
- `mydocs/plans/task_137_impl.md`
- `mydocs/working/task_137_stage{N}.md`
- `mydocs/report/task_137_report.md`

수정 가능성이 높은 파일:

- `src/app/r/[roomCode]/m/[matchIndex]/match-input-client.tsx`
- `src/app/r/[roomCode]/m/[matchIndex]/match-read-only-screen.tsx` — 완료 fallback 계약을 명확히 해야 할 때만 수정
- `src/app/r/[roomCode]/m/[matchIndex]/match-read-only-model.ts` — 연결 테스트를 위해 순수 모델 보강이 필요할 때만 수정
- `tests/domain/match/match-read-only-model.test.ts`
- `tests/ui/room-access-ui.test.ts`

이번 task 산출물:

- `mydocs/plans/task_137.md`
- `mydocs/plans/task_137_impl.md`
- `mydocs/working/task_137_stage{N}.md`
- `mydocs/report/task_137_report.md`

## 잠정 단계

- **Stage 1 — 표시 계약 재현과 테스트 경계 확정**
  - 진행 중 상세 점수의 edit/view 큰 점수 연결, 완료 경기 fallback, active set과 swapped 변환을 현재 코드 기준으로 재현한다.
  - 기존 테스트 관례 안에서 접근 모드별 연결을 검증할 위치를 확정하고 실패하는 회귀 테스트를 먼저 추가한다.
  - Next.js 16.2.10 관련 Client Component 문서를 확인하고 구현계획서에 반영한다.
- **Stage 2 — 읽기 전용 진행 점수 연결 복구**
  - `MatchInputClient`의 진행 중 read-only 분기에 `scoreboardScore`를 전달한다.
  - 완료 경기에서는 최종 세트 결과 표시가 유지되도록 조건을 분리한다.
  - 세트 탭과 큰 점수판이 같은 데이터를 중복 의미로 쓰지 않는지 테스트로 확인한다.
- **Stage 3 — 새로고침·Realtime 수렴과 브라우저 스모크**
  - `pnpm dev -p 10137`에서 편집 링크와 조회 링크 두 브라우저를 열어 현재 포인트 `1:0`, 활성 세트 변경, 좌우 교환을 확인한다.
  - 새로고침 후 영속 snapshot과 Realtime authoritative snapshot 이후 같은 표시가 유지되는지 확인한다.
  - `pnpm build` 후 `pnpm start -p 10137`에서도 같은 핵심 흐름을 확인하고 서버를 종료한다.
- **Stage 4 — 운영 확인과 최종 정리**
  - #136 복구 후 운영 두 브라우저에서 진행 중 상세 점수의 edit/view 큰 점수 일치를 확인한다.
  - 전체 검증, 단계 산출물, 최종 보고서를 정리한다.

## 검증 계획

### 단계별 검증

- Stage 1
  - `node --env-file-if-exists=.env --test tests/domain/match/match-read-only-model.test.ts tests/ui/room-access-ui.test.ts`
  - 현재 결함을 드러내는 실패 테스트 또는 정적 연결 검증 결과 기록
  - 관련 Next.js 16.2.10 문서 확인 결과 기록
- Stage 2
  - `node --env-file-if-exists=.env --test tests/domain/match/match-read-only-model.test.ts tests/ui/room-access-ui.test.ts`
  - 진행 중 상세 점수 `edit`·`view` 큰 점수 일치 테스트
  - 활성 세트 포인트와 세트 승수 구분 테스트
  - 완료 경기 표시 회귀 테스트
  - 좌우 교환 및 활성 세트 변경 테스트
- Stage 3
  - `pnpm dev -p 10137`
  - 로컬 두 브라우저 입력·조회 수동 확인
  - 새로고침과 Realtime authoritative snapshot 반영 확인
  - `pnpm build`
  - `pnpm start -p 10137`
  - 포트 `10137` 개발·production 서버 종료 확인
- Stage 4
  - #136 복구 후 `https://ttscore.kro.kr` 운영 두 브라우저 상세 점수 edit/view 큰 점수 일치 확인
  - 운영 새로고침과 Realtime 반영 후 표시 일치 확인
  - 운영 검증이 #136 미완료로 불가능하면 미수행 사유와 남은 조건을 최종 보고서에 명시

### 통합 검증

- 진행 중 상세 점수 경기에서 읽기 전용 큰 점수가 현재 활성 세트 포인트를 표시한다.
- 현재 포인트가 `1:0`이면 세트 탭과 읽기 전용 큰 점수에서 각각 의도한 위치에 `1:0`이 표시된다.
- 편집 점수판과 읽기 전용 점수판의 현재 포인트가 일치한다.
- 세트 탭은 세트별 저장 상태를 계속 표시한다.
- 완료 경기에서는 승인된 최종 세트 결과 표시가 유지된다.
- 선수 좌우 교환과 활성 세트 변경 시 값과 방향이 올바르다.
- 새로고침과 Realtime authoritative snapshot 이후에도 같은 결과가 표시된다.
- `pnpm lint`
- `pnpm test`
- `pnpm build`
- `git diff --check`
- PR 준비 전 `git status --short`가 빈 출력이다.

## 리스크

- **완료 경기 의미 회귀**: 진행 중 포인트를 무조건 전달하면 완료 경기의 최종 세트 결과 표시가 바뀔 수 있다. 진행 중과 완료 상태 조건을 분리하고 완료 표시 회귀 테스트를 둔다.
- **좌우 교환 이중 적용**: `scoreboardPointScore`와 렌더링 컴포넌트에서 swap을 중복 적용하면 방향이 뒤집힌다. A/B 원천 점수 변환은 기존 단일 함수에 제한하고 swapped 테스트를 둔다.
- **세트 탭과 큰 점수 의미 혼합**: 세트 탭은 세트별 저장 상태, 큰 점수는 현재 활성 포인트라는 역할을 유지해야 한다. 같은 `1:0` 값이 보이더라도 검증은 위치와 의미를 분리해 기록한다.
- **정적 테스트의 한계**: 기존 UI 테스트가 주로 source 정적 검증이라 실제 렌더링 의미를 놓칠 수 있다. 필요한 경우 작은 순수 연결 모델을 분리해 값 기반 테스트를 추가하고, 브라우저 스모크로 보완한다.
- **Realtime 이슈와 원인 혼동**: #136이 미완료이면 운영에서 새로고침 없는 검증이 막힐 수 있다. 본 task의 로컬 렌더링 결함은 새로고침 후 상태로도 검증하고, 운영 Realtime 확인은 #136 복구 조건을 명시한다.
- **검증 서버 잔류**: 개발·production 서버는 계산 포트 `10137`로만 실행하고 단계 종료 전에 listener와 브라우저 세션 종료를 확인한다.

## 승인 요청 사항

- 진행 중 read-only 상세 점수판에는 `scoreboardScore`를 명시 전달하고 완료 경기의 최종 세트 결과 의미는 유지하는 설계 방향
- Node 기반 자동 테스트와 로컬 두 브라우저 스모크를 함께 필수 게이트로 사용하는 검증 전략
- #136 복구 전에는 운영 Realtime 확인을 조건부로 기록하되, 로컬 새로고침·Realtime 검증과 운영 새로고침 렌더링 확인은 본 task에서 수행하는 범위
- 저장 모델, Supabase schema, 점수 규칙, `세트 점수만` UI를 변경하지 않는 제외 범위

승인되면 `task_137_impl.md`에서 단계별 산출물, 검증 명령, 커밋 메시지를 구체화한다.
