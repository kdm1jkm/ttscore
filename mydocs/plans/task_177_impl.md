# Task #177 구현계획서 — 데스크톱 현황 테이블 주변 여백 개선

수행계획서: [`task_177.md`](task_177.md)
GitHub Issue: [#177](https://github.com/kdm1jkm/ttscore/issues/177)

## 단계 개요

| Stage | 제목 | 주요 산출 | 검증 |
|---|---|---|---|
| 1 | 현황 레이아웃 보존 계약 고정 | `tests/ui/room-status-layout.test.ts` | matrix 내부 scroll·폭 계산·960px 전환 targeted test |
| 2 | 데스크톱 테이블 스테이지 구현 | `room-view-sections.tsx`, `room-status-layout.test.ts` | desktop surface 계약, 관련 UI·domain test, lint |
| 3 | 실제 뷰포트 및 전체 회귀 검증 | 브라우저 검증 기록, Stage 3·최종 보고서 | 768~1440px 시각 확인, 전체 test·build·cleanup |

## 문서 위치 확인

수행계획서의 문서 위치 판단과 실제 산출물 경로가 일치한다. 공식 제품 문서는 변경하지 않고 Task 계획·단계·결과 문서만 Hyper-Waterfall 작업 산출물 위치에 둔다.

| 파일 | 수행계획서상 선택 위치 | Stage 산출물 경로 | 일치 여부 | 비고 |
|---|---|---|---|---|
| 구현계획서 | `mydocs/plans/` | `mydocs/plans/task_177_impl.md` | OK | 승인된 수행계획을 구체화한다. |
| 단계 보고서 | `mydocs/working/` | `mydocs/working/task_177_stage1.md`~`stage3.md` | OK | 단계별 구현·검증 기록이다. |
| 최종 보고서 | `mydocs/report/` | `mydocs/report/task_177_report.md` | OK | 전체 수용 기준과 검증 결과를 기록한다. |
| 공식 제품 문서 | 변경 없음 | 변경 없음 | OK | 사용자 동작과 외부 계약이 바뀌지 않는다. |

## Stage 1 — 현황 레이아웃 보존 계약 고정

### 산출물

신규:

- `tests/ui/room-status-layout.test.ts`
- `mydocs/working/task_177_stage1.md`

수정:

- 없음

### 변경 내용

- 현재 현황 matrix가 자체 `overflow-x-auto`를 소유하고 table을 참가자 수 기반 comfort/minimum 폭으로 가운데 배치하는 계약을 source test로 고정한다.
- 960px 미만에서 모바일 집계표가 노출되고 960px 이상에서 matrix 집계 열로 전환되는 기존 경계를 고정한다.
- sticky 선수 열과 table semantic을 변경하지 않는 후속 구현 경계를 테스트 이름과 assertion으로 명시한다.

### 검증

```bash
node --env-file-if-exists=.env --test tests/ui/room-status-layout.test.ts tests/ui/room-access-ui.test.ts tests/domain/room/room-matrix-view-data.test.ts
pnpm lint
git diff --check
```

### 커밋

```text
Task #177 Stage 1: 현황 레이아웃 보존 계약 고정
```

## Stage 2 — 데스크톱 테이블 스테이지 구현

### 산출물

- `src/app/r/[roomCode]/_room/room-view-sections.tsx`
- `tests/ui/room-status-layout.test.ts`
- `mydocs/working/task_177_stage2.md`

### 변경 내용

- `RoundRobinMatrix`를 감싸는 현황 전용 stage wrapper를 추가한다. 기본·태블릿·모바일에서는 wrapper가 시각적 간섭을 만들지 않고, 960px 이상에서만 semantic `muted`·`border` token 기반의 낮은 대비 보조 표면과 responsive padding·radius를 적용한다.
- 내부 matrix card를 중심 표면으로 유지하고 상위 stage는 넓은 빈 공간을 조직하는 배경 역할만 하도록 shadow와 경계 강도를 제한한다.
- matrix의 참가자 수 기반 폭 계산, 자체 가로 scroll, sticky 열, table DOM 순서와 모바일 `RoundRobinSummary` 위치를 변경하지 않는다.
- source test에 desktop stage의 breakpoint·semantic token·padding 계약과 모바일 비간섭 계약을 추가한다.

### 검증

```bash
node --env-file-if-exists=.env --test tests/ui/room-status-layout.test.ts tests/ui/room-access-ui.test.ts tests/ui/room-tabs.test.ts tests/ui/room-view-preferences.test.ts tests/domain/room/room-matrix-view-data.test.ts tests/domain/room/room-matrix-cell-display.test.ts tests/domain/room/room-matrix-cell-tone.test.ts
pnpm lint
git diff --check
```

### 커밋

```text
Task #177 Stage 2: 데스크톱 현황 테이블 스테이지 구현
```

## Stage 3 — 실제 뷰포트 및 전체 회귀 검증

### 산출물

- 필요 시 Stage 2 산출물의 최소 시각 보정
- `mydocs/working/task_177_stage3.md`
- `mydocs/report/task_177_report.md`

### 변경 내용

- 실제 경기방 fixture를 사용해 768px, 959px, 960px, 1024px, 1280px, 1440px와 대표 모바일 폭에서 현황 화면을 확인한다.
- desktop stage가 표를 과도하게 좁히거나 이중 card처럼 보이지 않는지, matrix 내부 scroll과 문서 전체 overflow가 구분되는지 확인한다.
- sticky 선수 열, 정렬, 결과 링크, 읽기 전용 상태와 light 기준 시각 밀도를 확인하고 기존 theme semantic token·focus-visible source 계약을 점검한다.
- 전체 lint·test·production build를 실행하고 Task 포트 10177 서버와 로컬 Supabase·임시 환경값을 종료한다.

### 검증

```bash
pnpm lint
pnpm test
pnpm build
git diff --check
```

브라우저 검증:

```text
Task 포트: 10177
뷰포트: 320, 375, 768, 959, 960, 1024, 1280, 1440px
확인: desktop surface 위계, matrix 내부 scroll, page overflow, sticky 열, 결과 링크, 읽기 전용 상태
종료: Next.js listener·로컬 Supabase·임시 환경값 정리 확인
```

### 커밋

```text
Task #177 Stage 3 + 최종 보고서: 현황 여백 개선 검증 완료
```

## 검증

- 각 Stage 검증 명령은 단계 보고서 작성 전에 실행한다.
- 실패한 검증은 단계 완료로 처리하지 않는다.
- 실제 시각 보정이 승인 범위를 벗어나거나 모바일 table 폭 결함 수정이 필요해지면 구현을 멈추고 별도 승인을 요청한다.
- 공식 제품 문서 위치가 필요해지면 수행계획서를 먼저 갱신한다.

## 커밋

- 단계 커밋은 단계 산출물과 `mydocs/working/task_177_stage{N}.md`를 함께 묶는다.
- Stage 1·2는 각각 `Task #177 Stage {N}: ...`, 최종 Stage와 최종 보고서는 `Task #177 Stage 3 + 최종 보고서: ...` 형식을 사용한다.

## 단계 의존성

- Stage 2는 Stage 1에서 고정한 내부 scroll·폭·960px 전환 계약을 통과한 뒤 진행한다.
- Stage 3은 Stage 2의 targeted test와 lint가 통과한 뒤 실제 브라우저·전체 회귀 검증을 수행한다.
- 작업지시자가 최종보고서까지 승인했으므로 각 단계 보고 후 별도 대기 없이 다음 단계로 진행하되, 범위 확대나 검증 실패가 있으면 중단한다.

## 위험과 대응

- **중첩 card 인상**: 상위 stage는 `muted` 저대비 배경과 얇은 border만 사용하고 내부 matrix shadow를 유지해 역할을 분리한다.
- **좁은 데스크톱 폭 손실**: 960px에서는 작은 padding부터 적용하고 넓은 화면에서만 padding을 늘려 matrix 유효 폭 감소를 제한한다.
- **source test 과결합**: 구현 class 전체 문자열 대신 필수 breakpoint·token·overflow 계약만 assertion한다.
- **브라우저 fixture 의존성**: 기존 로컬 실행 계약과 Task 포트 10177을 사용하고 실행 종료 시 listener·Compose·환경값을 명시적으로 확인한다.

## 승인 요청 사항

- 작업지시자가 수행계획부터 최종보고서까지 승인했으므로 위 3개 Stage, 산출물, 검증 명령과 커밋 메시지로 연속 진행한다.
- 원격 push, `publish/task177` 생성, PR 게시와 merge는 승인 범위에 포함하지 않는다.
