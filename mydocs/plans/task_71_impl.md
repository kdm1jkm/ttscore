# Task #71 구현계획서 — 세부점수 입력 조작과 세트 진행 개선

수행계획서: [`task_71.md`](task_71.md)
GitHub Issue: [#71](https://github.com/kdm1jkm/ttscore/issues/71)

## 단계 개요

| Stage | 제목 | 주요 산출 | 검증 |
|---|---|---|---|
| 1 | 다음 세트 진행 판정 | `match-input-sets-model.ts`, `match-input-sets-model.test.ts` | 다음 세트 활성 경계 자동 테스트, 관련 테스트, lint |
| 2 | 입력 조작과 명시적 세트 진행 UI | `match-input-client.tsx`, `match-input-layout.tsx`, `match-score-controls.tsx` | 조작 의미·접근성 정적 확인, 관련 테스트, lint |
| 3 | 반응형·접근성·통합 검증 | UI 보정 파일, `task_71_stage3.md` | 브라우저 시나리오, 전체 테스트, lint, build |

## 기준선과 사전 확인

- 수행계획서 승인 조건에 따라 `local/task71`을 `origin/main`의 `e21a47d6` 위로 rebase했다. `mydocs/orders/20260718.md` add/add 충돌은 원격의 Task #74, #73, #62 완료 행을 모두 보존하고 Task #71 진행 행을 추가해 해결했다.
- 최신 `origin/main`에는 Task #62의 route 기능별 폴더 구조화와 점수 입력 공개 표면 단순화, Task #73의 scoring model 변경이 포함돼 있다. 이 구조와 타입을 기준으로 구현하며 되돌리지 않는다.
- 현재 worktree에는 `node_modules`가 없어 Next.js 로컬 가이드를 읽을 수 없다. Stage 1 소스 수정 전에 `pnpm install --frozen-lockfile`로 의존성을 준비하고 `node_modules/next/dist/docs/`에서 Client Component, 이벤트 처리와 CSS·접근성 관련 가이드를 찾아 읽는다. 가이드 확인 전에는 소스 코드를 수정하지 않는다.
- 현재 점수 변경 서버 경로는 유효 세트 종료 시 다음 활성 인덱스를 계산하지만, 저장 시 현재 `sets.length` 범위로 제한하므로 화면은 종료 세트에 남는다. 이번 task는 이 계약을 바꾸지 않고 사용자가 `다음 세트`를 눌러 로컬 활성 세트를 명시적으로 이동하게 한다.

## UI 설계 기준

### 대상과 단일 작업

- 대상은 경기 중 선수 양쪽의 점수를 반복 입력하는 운영자다.
- 화면의 단일 작업은 현재 세트의 점수를 빠르고 정확하게 기록하고, 세트 종료 뒤 다음 세트로 명시적으로 진행하는 것이다.
- 시각 방향은 장식적인 대시보드가 아니라 탁구 경기의 득점 조작판이다. 선수 이름, 큰 점수, 점수 동작, 세트 진행 순서가 위에서 아래로 즉시 읽혀야 한다.

### 토큰과 타이포그래피

- 새 전역 토큰이나 색을 추가하지 않고 기존 공개 디자인 파라미터를 사용한다.
  - 페이지 회색 `#f6f7f9`: 전체 배경
  - 패널 흰색 `#ffffff`: 선수별 점수 패널과 세트 카드
  - 본문 먹색 `#111827`: 선수명, 점수와 주요 라벨
  - 탁구대 초록 `#14936b`: 현재 세트, 점수 추가와 `다음 세트`의 주 강조
  - 경계 회색 `#d9e0e8`: 보조 조작과 패널 구획
  - 보조 텍스트 회색 `#667085`: 완료 점수와 부가 설명
- Pretendard Variable 하나를 유지하되 역할을 분명히 한다. 선수명·동작은 sans 굵은 글꼴, 큰 점수·세트 점수는 기존 `font-mono` 별칭과 강한 weight를 사용한다. 폰트 파일이나 전역 타이포그래피는 변경하지 않는다.

### 배치와 대표 요소

기본 세로 화면:

```text
┌ 1세트(현재) ─ 2세트 ─ 3세트 ┐
├ 안내 또는 상태                     ┤
├─────────────┬─────────────┤
│ 선수 A      │ 선수 B      │
│    11       │     8       │
│  점수 수정  │  점수 수정  │
│ [- 1점][+ 1점]│[- 1점][+ 1점]│
├ [좌우 교체] [돌아가기] [전체화면] ┤
├────────── [다음 세트] ──────────┤
└─────────────┴─────────────┘
```

- 상단에는 현재 상태와 세트 간 자유 이동만 남기고, 좌우 교체·돌아가기·전체화면과 `다음 세트`는 모바일 엄지 접근이 쉬운 하단 조작 영역에 둔다. 320px 세로 화면에서도 텍스트를 생략하지 않고, 520px 이하 가로 화면에서는 점수 영역을 덮는 고정 overlay 대신 전체 grid의 하단 행으로 유지한다.
- 대표 요소는 종료된 현재 세트와 다음 세트를 잇는 `다음 세트` 버튼이다. 버튼은 레이아웃이 출렁이지 않도록 항상 같은 하단 위치에 존재하며, 진행 불가 시 중립적인 disabled 상태, 진행 가능 시 초록색 주 강조를 사용한다. 점수 수정과 보조 조작은 기존 outline·ghost 계열로 절제한다.
- 일반적인 관리 화면처럼 카드·배지·그림자를 추가하는 방향은 배제한다. 현재 화면의 평면 패널을 유지하면서 실제 경기 순서와 조작 결과를 구조와 문구로 드러낸다.
- 움직임은 점수 입력의 안정성을 방해하므로 새 애니메이션을 추가하지 않는다. hover, focus와 기존 transition만 사용한다.

## 문서 위치 확인

수행계획서의 문서 위치 판단과 동일하게 제품·사용자·기여자·외부 통합·API·아키텍처·로드맵 문서는 변경하지 않는다. Task #71의 계획·단계·최종 결과만 `mydocs/`의 내부 작업 산출물 위치에 둔다.

| 파일 | 수행계획서상 선택 위치 | Stage 산출물 경로 | 일치 여부 | 비고 |
|---|---|---|---|---|
| 수행·구현계획서 | `mydocs/plans/` | `mydocs/plans/task_71.md`, `mydocs/plans/task_71_impl.md` | OK | 승인 범위와 Stage 계약 |
| 단계 보고서 | `mydocs/working/` | `mydocs/working/task_71_stage{N}.md` | OK | Stage별 변경과 검증 근거 |
| 최종 보고서 | `mydocs/report/` | `mydocs/report/task_71_report.md` | OK | 전체 수용 기준과 잔여 위험 |
| 오늘할일 | `mydocs/orders/` | `mydocs/orders/20260718.md` | OK | 현재 승인·진행 상태 |

## Stage 1 — 다음 세트 진행 판정

### 산출물

신규:

- `mydocs/working/task_71_stage1.md`

수정:

- `src/app/r/[roomCode]/m/[matchIndex]/match-input-sets-model.ts`
- `tests/match-input-sets-model.test.ts`
- `mydocs/orders/20260718.md`

### 변경 내용

- 의존성을 준비한 뒤 설치된 Next.js 16.2.10의 관련 로컬 가이드를 먼저 읽고 Stage 1 보고서에 확인 경로를 기록한다.
- `match-input-sets-model.ts`에 UI와 독립적인 `nextMatchInputSetIndex` 순수 함수를 둔다.
- 함수는 기존 `validSetWindow` 결과를 사용해 현재 활성 인덱스가 유효 완료 prefix의 마지막 세트인지 확인한다.
- 유효한 현재 세트가 종료됐고, 이후 입력 세트가 없으며, 경기 승자가 아직 없고, `bestOfSets` 안에 다음 슬롯이 남은 경우에만 다음 인덱스를 반환한다. 그 외에는 `null`을 반환한다.
- FT2 기준 정상 1세트 종료, 듀스 종료, 불완전·무효 점수, 과거 완료 세트 선택, 이후 진행 세트 존재, 마지막 슬롯과 경기 승패 확정을 표 기반 테스트로 고정한다.
- 서버 저장, `activeDraftSetIndex`, Realtime snapshot과 `useMatchInputSets` 상태 변경은 이 Stage에서 수정하지 않는다.

### 검증

```powershell
node --env-file-if-exists=.env --test tests/match-input-sets-model.test.ts tests/match-input-draft.test.ts tests/room-scoring.test.ts
pnpm lint
rg -n "nextMatchInputSetIndex|validSetWindow" src tests
git diff --check
```

### 커밋

```text
Task #71 Stage 1: 다음 세트 진행 조건 모델링
```

## Stage 2 — 입력 조작과 명시적 세트 진행 UI

### 산출물

신규:

- `mydocs/working/task_71_stage2.md`

수정:

- `src/app/r/[roomCode]/m/[matchIndex]/match-input-client.tsx`
- `src/app/r/[roomCode]/m/[matchIndex]/match-input-layout.tsx`
- `src/app/r/[roomCode]/m/[matchIndex]/match-score-controls.tsx`
- `mydocs/orders/20260718.md`

### 변경 내용

- `match-input-client.tsx`에서 Stage 1 판정 결과를 계산하고 `다음 세트` 버튼은 하단의 일정한 위치에 항상 렌더링한다. 판정값이 `null`이면 disabled·중립 상태, 다음 인덱스가 있으면 활성·주 강조 상태로 표시한다. 클릭은 기존 `goToSet`만 호출하며 점수 저장이나 원격 초안을 선행 변경하지 않는다.
- 기존 안내 행은 안내와 저장 오류만 담당하게 유지해 진행 조작과 의미를 섞지 않는다. 저장 오류는 점수 영역보다 먼저 읽힌다.
- 세트 카드는 `S1` 축약 대신 `1세트`처럼 읽히는 이름을 사용하고 현재 세트를 텍스트와 `aria-current` 또는 동등한 현재 상태 의미로 구분한다. 완료·미입력 세트 점수와 키보드 포커스는 유지한다.
- 좌우 교체와 돌아가기는 아이콘 옆에 동작명을 노출하고 전체화면과 함께 하단 보조 조작 행으로 옮긴다. 전체화면은 제외 범위이므로 기능과 명칭을 유지하고 위치·반응형 배치에 필요한 최소 스타일만 조정한다.
- 점수 버튼 안에 `점수 수정` 단서를 추가하고 접근 가능한 이름을 `${선수명} 점수 수정, 현재 N점` 형태로 구체화한다. 빈 점수와 0점은 서로 다르게 읽힌다.
- 증감 버튼은 `${선수명} 1점 빼기`, `${선수명} 1점 추가`를 화면과 접근 가능한 이름에 일치시키고 최소 48px 터치 높이를 유지한다.
- 새 전역 CSS, 색상, 폰트, 애니메이션과 공통 `Button` API 변경은 만들지 않는다.

### 검증

```powershell
node --env-file-if-exists=.env --test tests/match-input-sets-model.test.ts tests/match-input-draft.test.ts tests/match-score-sync-model.test.ts tests/score-keypad.test.ts tests/room-access-ui.test.ts
pnpm lint
if (rg -n 'S[{$]|aria-label=.* [+-]' 'src/app/r/[roomCode]/m/[matchIndex]/match-input-layout.tsx' 'src/app/r/[roomCode]/m/[matchIndex]/match-score-controls.tsx') { throw '축약 또는 기호 전용 표기가 남았습니다.' }
git diff --check
```

정적 검색은 축약·기호 전용 표기가 남았는지 확인하는 보조 수단으로 사용하고, JSX 문맥은 직접 검토한다.

### 커밋

```text
Task #71 Stage 2: 점수 조작과 다음 세트 UI 개선
```

## Stage 3 — 반응형·접근성·통합 검증

### 산출물

신규:

- `mydocs/working/task_71_stage3.md`

수정 후보:

- `src/app/r/[roomCode]/m/[matchIndex]/match-input-client.tsx`
- `src/app/r/[roomCode]/m/[matchIndex]/match-input-layout.tsx`
- `src/app/r/[roomCode]/m/[matchIndex]/match-score-controls.tsx`
- `tests/match-input-sets-model.test.ts`
- `mydocs/orders/20260718.md`

### 변경 내용

- 로컬 개발 서버와 브라우저를 사용해 320×800 모바일 세로, 740×420 가로, 1280×720 데스크톱에서 세트 목록, 보조 조작, 진행 행과 양쪽 점수 입력이 겹치거나 잘리지 않는지 확인한다.
- 320px에서는 텍스트 라벨을 숨겨 해결하지 않고 보조 조작 행 wrapping과 점수 패널의 최소 폭·간격을 조정한다. 520px 이하 높이에서는 점수 크기와 행 높이가 입력 가능 상태를 유지하는지 확인한다.
- 모든 상태에서 하단 `다음 세트` 위치가 유지되는지 확인하고, 정상 세트 종료 후 활성·강조와 이동, 다음 세트 점수 입력 시작 후 disabled 전환, 완료 점수 재선택·수정, 마지막 세트와 경기 완료 전환을 확인한다.
- 키보드 Tab 순서, Enter/Space 동작, visible focus, 현재 세트 상태, 선수별 점수 수정·증감의 접근 가능한 이름을 확인한다.
- 좌우 교체 뒤에도 화면 라벨과 실제 저장 대상이 일치하고, 다른 세션에서 점수 변경이 Realtime으로 반영되는 기존 흐름을 확인한다.
- 수동 검증에서 발견된 문제만 Stage 2 파일 또는 판정 테스트에 최소 보정한다. 개발 서버와 검증용 외부 프로세스는 Stage 완료 전에 종료한다.

### 검증

```powershell
pnpm lint
pnpm test
pnpm build
git diff --check
git status --short
```

수동 확인:

- 320×800, 740×420, 1280×720에서 문서 overflow·겹침·잘림 없음
- 점수 증감, 직접 수정, 좌우 교체, 돌아가기와 세트 선택
- 유효 종료·재수정·마지막 세트·승패 확정별 `다음 세트` 상태
- 키보드 탐색, visible focus와 접근 가능한 이름
- 기존 저장 응답과 다른 세션 Realtime 반영

### 커밋

```text
Task #71 Stage 3: 반응형 접근성과 통합 검증 완료
```

## 검증

- 각 Stage 검증 명령은 단계 보고서 작성 전에 실행한다.
- 실패한 검증은 단계 완료로 처리하지 않는다.
- Stage 1의 Next.js 로컬 가이드 확인이 완료되기 전에는 소스 수정을 시작하지 않는다.
- 브라우저 수동 검증에 필요한 환경을 준비할 수 없으면 자동 검증으로 대체해 통과 처리하지 않고 검증 한계와 필요한 후속 조건을 보고한다.
- 계획 변경이 필요하면 구현계획서를 먼저 갱신하고 작업지시자 승인을 받는다.
- 문서 위치가 수행계획서 판단과 달라지면 구현 전에 계획서를 갱신하고 작업지시자 승인을 받는다.

## 커밋

- 단계 커밋은 단계 소스, `mydocs/orders/20260718.md` 상태 갱신과 `mydocs/working/task_71_stage{N}.md`를 함께 묶는다.
- 커밋 메시지는 다음 형식을 고정한다.
  - `Task #71 Stage 1: 다음 세트 진행 조건 모델링`
  - `Task #71 Stage 2: 점수 조작과 다음 세트 UI 개선`
  - `Task #71 Stage 3: 반응형 접근성과 통합 검증 완료`

## 단계 의존성

- Stage 1은 Next.js 로컬 가이드 확인 후 다음 세트 판정과 자동 테스트를 확정한다.
- Stage 2는 Stage 1 완료보고서 승인 후 판정 결과를 UI에 연결하고 조작 의미를 개선한다.
- Stage 3은 Stage 2 완료보고서 승인 후 실제 viewport·키보드·저장·Realtime 흐름을 검증하고 최소 보정한다.
- 각 Stage 완료 후 `task-stage-report` 절차로 보고서와 변경을 커밋하고 다음 Stage 승인을 기다린다.

## 위험과 대응

- **유효 세트 판정 중복**: 입력 화면 전용 규칙을 새로 만들지 않고 `validSetWindow`의 완료 prefix와 경기 완료 결과를 소비한다.
- **완료 점수 수정 오판**: 활성 인덱스가 완료 prefix의 마지막 세트인 경우에만 다음 인덱스를 반환하고 과거 선택·이후 입력을 테스트한다.
- **저장 응답과 버튼 상태 경합**: 확정된 `sets`와 활성 인덱스로 파생하고 낙관적 세트 추가나 서버 저장 계약 변경을 하지 않는다.
- **좁은 화면의 텍스트 밀집**: 의미 라벨을 숨기지 않고 하단 조작 행 wrapping과 기존 높이 media variant를 사용해 320px·740×420에서 검증한다.
- **주 강조 남용**: 초록색 주 버튼은 `다음 세트` 한 곳에 집중하고 직접 수정·보조 조작은 outline·ghost 표현을 유지한다.
- **Task #62·#73 회귀**: 최신 기능별 폴더와 scoring union 타입을 유지하고 architecture, scoring, match input 관련 테스트와 전체 빌드를 실행한다.
- **로컬 의존성 부재**: Stage 1 시작 시 lockfile 고정 설치를 수행하고 로컬 Next.js 문서 확인과 검증 환경을 먼저 확보한다.

## 승인 요청 사항

- 다음 세트 판정, UI 연결, 반응형·접근성 통합 검증의 3개 Stage 분할
- `validSetWindow`를 재사용하고 서버 저장·Realtime 계약은 변경하지 않는 책임 경계
- 상단은 세트 간 자유 이동, 하단은 보조 조작과 정상 진행으로 역할을 나누고 `다음 세트`는 항상 표시하되 가능한 때만 주 강조하는 UI 설계 기준
- Stage별 산출물, 검증 명령과 커밋 메시지
- 의존성과 Next.js 16.2.10 로컬 가이드를 먼저 준비·확인한 뒤에만 Stage 1 소스를 수정하는 선행 게이트
