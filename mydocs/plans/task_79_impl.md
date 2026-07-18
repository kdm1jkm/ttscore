# Task #79 구현계획서 — 공유 팝업의 링크 권한을 읽기 전용 체크박스로 선택

수행계획서: [`task_79.md`](task_79.md)
GitHub Issue: [#79](https://github.com/kdm1jkm/ttscore/issues/79)

## 단계 개요

| Stage | 제목 | 주요 산출 | 검증 |
|---|---|---|---|
| 1 | 선행 PR 병합과 최종 공유 팝업 구조 동기화 | `mydocs/working/task_79_stage1.md` | PR #80 병합·Issue #67 종료·최신 `origin/main` 반영 확인 |
| 2 | 읽기 전용 체크박스와 권한별 공유 동작 구현 | `room-share.tsx`, 공유 메뉴 래퍼, UI 테스트, Stage 2 보고서 | 관련 테스트, lint, diff 검사 |
| 3 | 통합 검증과 인간 직접 인수 테스트 | Stage 3 보고서와 검증 기록 | 전체 test·lint·build 및 모바일·데스크톱 직접 확인 |

## 문서 위치 확인

수행계획서의 문서 위치 판단과 일치한다. 제품·사용자·API 문서는 변경하지 않고 코드·테스트와 내부 Hyper-Waterfall 작업 산출물만 수정한다.

| 파일 | 수행계획서상 선택 위치 | Stage 산출물 경로 | 일치 여부 | 비고 |
|---|---|---|---|---|
| 구현계획서 | `mydocs/plans/` | `mydocs/plans/task_79_impl.md` | OK | 승인된 수행계획을 구체적인 단계로 고정한다. |
| 단계 보고서 | `mydocs/working/` | `mydocs/working/task_79_stage{N}.md` | OK | 단계별 변경과 검증·승인 근거를 기록한다. |
| 제품 공식 문서 | 해당 없음 | 해당 없음 | OK | 공유 URL·권한 정책과 사용자 문서의 의미를 변경하지 않는다. |

## Stage 1 — 선행 PR 병합과 최종 공유 팝업 구조 동기화

### 산출물

신규:

- `mydocs/working/task_79_stage1.md`

수정:

- 제품 소스 없음

### 변경 내용

- PR [#80](https://github.com/kdm1jkm/ttscore/pull/80)이 `main`에 병합됐는지 확인한다.
- Issue #67이 `CLOSED`인지 확인하고, 병합된 커밋이 `origin/main`에 존재하는지 확인한다.
- `origin/main`을 fetch한 뒤 `local/task79`를 최신 기준에 rebase한다. 이 시점까지는 현재 브랜치의 계획 문서만 보존하고 제품 소스를 수정하지 않는다.
- 병합된 `src/app/r/[roomCode]/_room/room-share.tsx`와 `src/components/ui/dropdown-menu.tsx`의 실제 API를 읽고, PR #80의 네 직접 실행 항목을 #79의 체크박스·복사·QR 구조로 바꿀 정확한 파일과 테스트 계약을 확정한다.
- 코드 작성 전에 `node_modules/next/dist/docs/`의 Client Component 및 현재 공유 UI에 해당하는 가이드를 읽고 Next.js 16.2.10 규칙을 확인한다. 의존성이나 가이드가 준비되지 않으면 소스 수정 없이 보고한다.

### 검증

```powershell
gh pr view 80 --repo kdm1jkm/ttscore --json state,mergedAt,mergeCommit,headRefName,baseRefName
gh issue view 67 --repo kdm1jkm/ttscore --json state,closedAt,url
git fetch origin
git rev-parse HEAD
git rev-parse origin/main
git status --short
```

Stage 1은 PR #80이 병합되고 Issue #67이 닫힌 뒤에만 완료한다. 두 조건 중 하나라도 충족되지 않으면 Stage 1 보고서를 완료 보고로 커밋하지 않고 작업지시자에게 대기 상태를 보고한다.

### 커밋

```text
Task #79 Stage 1: 선행 공유 메뉴 병합 상태와 구현 기준 확인
```

## Stage 2 — 읽기 전용 체크박스와 권한별 공유 동작 구현

### 산출물

수정:

- `src/app/r/[roomCode]/_room/room-share.tsx`
- `src/components/ui/dropdown-menu.tsx` — 기존 래퍼에 체크박스 항목 export가 없을 때만 최소 추가
- `tests/room-access-ui.test.ts`
- `mydocs/working/task_79_stage2.md`

### 변경 내용

- #67의 네 직접 실행 항목을 공유 팝업의 `읽기 전용` 체크박스 하나와 선택된 링크의 `URL 복사`, `QR 표시` 동작으로 재구성한다.
- 하위 실행 항목의 화면 문구는 권한 prefix 없이 `링크 복사`, `QR 표시`로 고정한다. 현재 권한은 체크박스 상태와 복사 완료 피드백·QR 대화상자 라벨로 전달한다.
- 체크 해제는 편집 링크, 체크는 읽기 전용 링크로 매핑하고 기본값은 기존 편집 링크 흐름과 호환되도록 해제 상태로 둔다.
- 체크박스는 사용자가 보는 문구를 `읽기 전용`으로 고정하고, 내부 `edit`·`view` 값은 URL 매핑에만 사용한다.
- 체크 상태 변경이 팝업 안에서 명확히 보이고, 체크박스와 라벨이 키보드·보조 기술로 함께 인식되도록 기존 Radix 메뉴 접근성 계약을 유지한다.
- 복사·QR 실행은 현재 체크 상태의 동일한 URL을 사용한다. 복사 성공 피드백과 QR 모달의 권한별 라벨은 유지하고, QR 모달 자체의 props·닫기 동작은 변경하지 않는다.
- 체크 상태를 바꾼 뒤 복사 또는 QR을 실행해도 직전 권한의 URL·라벨이 남지 않도록 단일 상태 원천에서 파생한다.
- 자동 테스트는 체크박스 렌더링, 기본 편집 상태, 체크 상태의 읽기 전용 매핑, 복사·QR 대상과 읽기 전용 화면의 공유 제어 비노출을 소스 계약으로 고정한다.
- 기존 팔레트·서체·버튼 크기와 공유 팝업의 조밀한 계층을 유지하고, 이 task에서 전역 스타일이나 QR 모달을 재설계하지 않는다.

### 검증

```powershell
node --env-file-if-exists=.env --test tests/room-access-ui.test.ts
pnpm lint
git diff --check
```

### 커밋

```text
Task #79 Stage 2: 공유 팝업에 읽기 전용 체크박스 연결
```

## Stage 3 — 통합 검증과 인간 직접 인수 테스트

### 산출물

- `mydocs/working/task_79_stage3.md`
- `mydocs/orders/20260718.md` — Stage 완료 상태 반영 시 필요한 경우 갱신

### 변경 내용

- 전체 테스트·lint·프로덕션 빌드를 실행해 #67 병합 결과와 #79 변경의 통합 회귀를 확인한다.
- 실제 편집 가능한 경기방에서 공유 팝업을 열고 체크박스 해제 상태의 편집 링크 복사·QR을 확인한다.
- 같은 팝업에서 체크박스를 선택하고 읽기 전용 링크 복사·QR을 확인한다.
- 모바일·데스크톱에서 팝업이 잘리지 않는지, 체크박스가 눌리고 키보드 포커스가 보이는지 확인한다.
- 읽기 전용 경기방에서는 공유 제어와 편집 링크가 노출되지 않는지 확인한다.
- 인간 직접 인수 테스트의 수행자, 환경, 항목별 결과와 작업지시자의 명시적 승인 결과를 보고서에 기록한다. 자동 검증만으로 완료 처리하지 않는다.

### 검증

```powershell
pnpm test
pnpm lint
pnpm build
git diff --check
git status --short
```

직접 인수 테스트:

- 데스크톱: 공유 버튼 → 팝업 → 체크 해제 편집 링크 복사·QR
- 데스크톱: 공유 버튼 → 팝업 → 체크 선택 읽기 전용 링크 복사·QR
- 모바일: 동일 흐름과 팝업 경계·터치 조작성
- 키보드: 공유 버튼, 체크박스, 복사·QR 실행, Escape 닫기와 포커스 복귀
- 읽기 전용 링크: 공유 제어·편집 링크 비노출

### 커밋

```text
Task #79 Stage 3: 공유 권한 체크박스 통합 검증 완료
```

## 검증

- 각 Stage의 명령은 해당 단계 보고서를 작성하기 전에 실행한다.
- Stage 1 선행 조건이 충족되지 않은 상태에서 제품 코드나 Stage 완료 보고서를 작성하지 않는다.
- 실패한 검증은 단계 완료로 처리하지 않고 원인과 복구 방향을 먼저 확인한다.
- 계획과 실제 병합 후 파일 구조가 달라지면 제품 코드 수정 전에 이 문서를 갱신하고 승인을 받는다.
- 최종적으로 `git status --short`가 PR 준비 전 빈 출력이어야 하며 `git diff --check`가 경고 없이 통과해야 한다.

## 단계 의존성

- Stage 2는 PR #80 병합, Issue #67 종료, Stage 1 보고서 커밋과 승인 후 진행한다.
- Stage 3은 Stage 2 코드 검증과 Stage 2 보고서 승인 후 진행한다.
- 최종 보고와 PR 준비는 Stage 3의 인간 직접 인수 테스트 승인 후 진행한다.

## 위험과 대응

- **선행 PR 미병합**: #67이 열린 상태에서는 최종 팝업 구조가 확정되지 않았으므로 제품 코드 수정을 시작하지 않는다. PR #80과 Issue #67의 live 상태를 Stage 1에서 다시 확인한다.
- **Radix 체크박스 항목 동작 차이**: 체크 상태 변경 시 메뉴가 닫히거나 포커스가 사라질 수 있다. 설치된 `radix-ui` API와 실제 키보드 조작을 확인하고 필요한 최소 래퍼만 수정한다.
- **권한별 URL 혼동**: 체크 상태와 URL 매핑이 분리되면 두 링크가 뒤바뀔 수 있다. 하나의 상태·매핑을 복사와 QR에 공통으로 사용하고 테스트에서 두 URL을 각각 고정한다.
- **기존 #67 구조와의 충돌**: 병합 후 파일 경로나 공유 래퍼가 계획과 다르면 구현 전 계획을 갱신하고 승인을 받는다.
- **수동 검증 누락**: 자동 테스트가 통과해도 실제 모바일·데스크톱 동작을 대체하지 못한다. Stage 3 보고서에 수행자와 명시적 승인 없이는 완료 처리하지 않는다.

## 승인 요청 사항

- PR #80 병합을 Stage 2 진입의 선행 조건으로 두는 단계 의존성
- 공유 팝업을 `읽기 전용` 체크박스 + 선택 권한의 URL 복사·QR 동작으로 구성하는 설계
- 기존 Radix 메뉴 접근성, QR 모달, URL·권한 정책과 디자인 토큰을 유지하는 범위
- 자동 검증과 인간 직접 인수 테스트를 모두 완료 조건으로 두는 3단계 진행과 커밋 메시지

승인되면 PR #80 병합 확인 후 Stage 1 완료 보고서를 작성하고, 그 다음 제품 코드 구현으로 진행한다.
