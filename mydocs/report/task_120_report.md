# 최종 보고서

GitHub Issue: [#120](https://github.com/kdm1jkm/ttscore/issues/120)  
수행계획서: [`task_120.md`](../plans/task_120.md)  
구현계획서: [`task_120_impl.md`](../plans/task_120_impl.md)

## 작업 요약

경기방 만들기 화면의 반응형 레이아웃, 대진 설정 안내와 실제 선택 조건, 선택 컨트롤 상태, 화면의 정보 계층과 조작 영역을 정리했다.

- 참가자 수에 따른 대진 선택 조건과 안내 문구를 일치시켰다. 5명부터 여러 경기 순서를 비교할 수 있다는 실제 동작을 테스트와 UI 문구에 반영했다.
- `/create`를 모바일 우선 단일 열로 시작하고 960px 이상에서 경기 설정·참가자 관리를 균형 잡힌 2열로 배치했다. 대진 설정과 최종 동작 영역은 다음 결정 단계로 분리했다.
- 긴 참가자 이름은 표 내부에서만 안전하게 처리하고, 문서 전체의 가로 넘침을 막았다. 주요 조작 영역은 44px 기준을 유지하고 표 보조 버튼은 정보 밀도에 맞춘 컴팩트 크기로 정리했다.
- 경기 순서 선택과 셔플 `ChoiceGroup`의 선택·포커스·비활성·접근성 상태를 semantic token과 `aria-pressed`, `fieldset`·`legend` 구조로 통일했다.

## 변경 파일 목록과 영향 범위

### 제품 코드

| 파일 | 영향 |
|---|---|
| [`src/app/create/page.tsx`](../../src/app/create/page.tsx) | `/create` 상단 폭·여백·제목 계층 정리 |
| [`src/app/create/create-room-setup.tsx`](../../src/app/create/create-room-setup.tsx) | 설정·참가자·대진 영역의 반응형 구조, 안내 문구, 표 overflow, 터치 영역 정리 |
| [`src/components/ui/choice-group.tsx`](../../src/components/ui/choice-group.tsx) | 선택·포커스·비활성 상태와 `fieldset` 비활성 전달의 공통 규칙 정리 |
| [`src/app/r/[roomCode]/_controls/room-schedule-picker.tsx`](../../src/app/r/[roomCode]/_controls/room-schedule-picker.tsx) | 기존 경기방 대진 선택 UI의 accessible name, `aria-pressed`, focus-visible 상태 보완 |

대진 생성 알고리즘, draft 직렬화, 서버 액션, 방 코드 생성, 저장·실시간 경계는 변경하지 않았다.

### 테스트와 작업 문서

| 파일 | 영향 |
|---|---|
| [`tests/create-room-flow.test.ts`](../../tests/create-room-flow.test.ts) | `/create` 안내 문구·반응형 소스 계약 검증 |
| [`tests/domain/tournament/tournament.test.ts`](../../tests/domain/tournament/tournament.test.ts) | 참가자 수별 대진 변형 개수와 5명 경계 검증 |
| [`tests/ui/room-access-ui.test.ts`](../../tests/ui/room-access-ui.test.ts) | 대진 선택·ChoiceGroup의 상태·접근성 계약 검증 |
| [`mydocs/plans/task_120.md`](../plans/task_120.md) | 수행계획서 |
| [`mydocs/plans/task_120_impl.md`](../plans/task_120_impl.md) | ui-styling 기준 구현계획서 |
| [`mydocs/working/task_120_stage1.md`](../working/task_120_stage1.md) ~ [`task_120_stage4.md`](../working/task_120_stage4.md) | 단계별 구현·검증 보고서 |

## 문서 위치 검증

이번 작업은 제품 공식 문서를 추가하지 않고 Hyper-Waterfall 작업 산출물만 수정했다. 수행·구현계획서는 `mydocs/plans/`, 단계 보고서는 `mydocs/working/`, 최종 보고서는 `mydocs/report/`에 배치해 저장소 문서 위치 규칙과 일치한다.

## 변경 전·후 정량 비교

| 항목 | 변경 전 | 변경 후 |
|---|---|---|
| 대진 안내 기준 | 3명 이상으로 표시되어 실제 복수 선택 조건과 불일치 | 실제 복수 선택이 시작되는 5명 기준으로 통일 |
| 기본 레이아웃 | 화면 영역별 폭·계층 기준이 일관되지 않음 | 모바일 1열, 960px 이상 경기 설정·참가자 관리 2열 |
| 대진·최종 동작 계층 | 상위 설정 영역과 결정·실행 영역의 구분이 약함 | 경기 설정 → 참가자 관리 → 대진 설정 → 안내·실행 순서로 고정 |
| 320px 문서 가로 넘침 | 긴 참가자 콘텐츠가 레이아웃을 압박할 수 있음 | 페이지 전체 넘침 없음, 참가자 표 래퍼만 내부 스크롤 |
| 자동 테스트 | 작업 전 기준 측정 없음 | 326개 통과, 0개 실패, 68개 suite |
| 정적 검사 | 작업 전 기준 측정 없음 | Biome 223개 파일 검사 통과, 수정 없음 |
| 빌드 | 작업 전 기준 측정 없음 | Next.js 16.2.10 빌드·TypeScript 통과, 정적 페이지 6/6 생성 |

## 검증 결과

### 자동 검증

| 명령 | 결과 |
|---|---|
| `node --env-file-if-exists=.env --test tests/**/*.test.ts` | OK — 326 pass, 0 fail, 68 suites |
| `biome check src tests scripts next.config.ts postcss.config.mjs` | OK — 223 files, no fixes |
| `next build` | OK — 컴파일·TypeScript·정적 페이지 6/6 완료 |
| `git diff --check` | OK |
| `git status --short` | 최종 보고서 작성 전 clean |

로컬 `.env`가 없어 테스트는 환경 파일 없이 실행되었으며, 테스트 자체는 통과했다.

### 수동·시나리오 검증

- 홈에서 `만들기`로 `/create`에 진입하고 초기 제목·설명·빈 참가자 상태를 확인했다.
- 참가자 6명을 추가한 뒤 위·아래 이동, 삭제·복원, 대진 순서 선택, 셔플 전환을 확인했다.
- 대진 두 번째 순서 선택 시 `aria-pressed`가 `true`로 전환되고, 셔플 전환 시 draft의 `scheduleVariant: 1`, `shuffleEnabled: true`가 유지되는 것을 확인했다.
- 320, 375, 620, 768, 960, 1280px에서 레이아웃을 확인했다. 960px 이상에서는 경기 설정과 참가자 관리가 같은 시작선에 놓이고 대진 설정은 다음 행으로 내려간다.
- 320px에서 긴 이름을 포함한 참가자 표가 의도한 내부 scroll wrapper만 사용하며 페이지 전체 `scrollWidth`가 viewport를 넘지 않는 것을 확인했다.
- 주요 버튼은 최소 44px, 참가자 표 보조 관리 버튼은 컴팩트 40px로 확인했다. 선택 버튼은 선택·포커스·비활성 상태와 접근성 이름을 앞 단계 테스트 및 통합 흐름으로 재검증했다.
- 검증에 사용한 로컬 서버와 브라우저 세션을 종료하고 10120 포트 리스너가 남지 않았음을 확인했다.

### 검증 한계

- `.env`가 없어 실제 Supabase 생성 요청의 pending·error·success 네트워크 흐름과 유효한 `/r/[roomCode]` 연결 회귀는 외부 서비스와 함께 재현하지 못했다. 관련 UI 상태 계약과 기존 자동 테스트는 통과했다.
- 브라우저 도구가 DOM 평가 영역을 읽기 전용으로 제공하고 실제 배율 에뮬레이션을 지원하지 않아, dark·blue·mono 테마 전환과 200% 확대의 최종 시각 결과는 semantic token·반응형 지표·자동화 계약 검증으로 보완했다. 배포 환경에서 한 차례 확인이 필요하다.

## 단계별 검증 결과

| 단계 | 결과 | 보고서 |
|---|---|---|
| Stage 1 — 대진 상태와 설정 화면 UI 계약 고정 | 승인 완료 | [`task_120_stage1.md`](../working/task_120_stage1.md) |
| Stage 2 — `/create` 모바일 우선 레이아웃 정돈 | 승인 완료 | [`task_120_stage2.md`](../working/task_120_stage2.md) |
| Stage 3 — 대진 선택 컨트롤 상태 정합성 보완 | 승인 완료 | [`task_120_stage3.md`](../working/task_120_stage3.md) |
| Stage 4 — 통합 UI 검증과 최종 정리 | 승인 완료 | [`task_120_stage4.md`](../working/task_120_stage4.md) |

## 잔여 위험과 후속 작업

### 잔여 위험

- 실제 Supabase 연결 환경에서 경기방 생성 성공·실패·pending 상태를 확인하지 못했다.
- 배포 브라우저에서 테마 전환, 200% 확대, reduced motion을 최종 확인하지 못했다.

### 후속 작업 후보

- 배포 검증 환경에서 `/create`의 생성 요청 상태와 유효한 경기방 진입을 한 번 확인한다.
- 실제 브라우저의 dark·blue·mono 테마, 200% 확대, 키보드 전용 탐색을 확인한다.

## 작업지시자 승인 요청

Stage 1~4 산출물과 통합 검증을 완료했으며, 본 최종 보고서와 Issue #120 연결 PR의 리뷰·병합 승인을 요청한다.
