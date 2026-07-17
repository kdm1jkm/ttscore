# Task #62 Stage 3 완료 보고서

GitHub Issue: [#62](https://github.com/kdm1jkm/ttscore/issues/62)
구현계획서: [`task_62_impl.md`](../plans/task_62_impl.md)
Stage: 3

## 단계 목적

현황표·순위 구현을 `_matrix`에 모으고 점수 입력의 불필요한 공개 표면을 줄여, 에디터에서 `[roomCode]` route의 진입점과 기능 영역을 즉시 구분할 수 있게 한다. 전체 검증으로 대규모 경로 이동의 누락과 기존 동작 회귀가 없는지 확인한다.

## 산출물

| 파일 | 변경 요약 |
|---|---|
| `src/app/r/[roomCode]/_matrix/` | 현황표, 순위, cell 표시와 집계 파일 9개 이동 |
| `_room`, `_matches`, `m/[matchIndex]`와 관련 테스트 | `_matrix`와 Stage 2 이동 경로를 직접 가리키도록 import 갱신 |
| `match-input-client.tsx` | 작은 안내 계산의 수동 `useMemo` 제거, 한 소비자 안내 JSX 인라인 |
| `match-input-layout.tsx` | 인라인된 `MatchInputGuidance` 제거 |
| `match-score-controls.tsx` | 외부 소비가 없는 `ScoreStepButtons`를 비공개 함수로 전환 |

## 본문 변경 정도 / 본문 무손실 여부

- matrix 파일 9개는 `_matrix`로 이동하고 import 경로만 갱신했다.
- 점수 입력 안내의 class, 텍스트 fallback과 배치 위치는 유지하면서 호출 간접 계층만 제거했다.
- draft, validation, sets, sync 모델과 CSS의 `max-height: 520px` 대응은 독립 책임과 테스트 가치가 있어 유지했다.
- 프로덕션 빌드가 찾아낸 Stage 2 이동 후 잔여 상대 경로 2건을 교정했다.
- 공개 동작, server action, 도메인 계약, JSX 구조와 반응형 style은 변경하지 않았다.
- 새 의존성, 하위 폴더와 barrel export를 추가하지 않았다.

## 최종 탐색 구조

| 위치 | 직접 파일 수 | 역할 |
|---|---:|---|
| `[roomCode]` 루트 | 1 | `page.tsx` route 진입점 |
| `_room` | 11 | route 조합, 탭, 헤더와 공유 화면 |
| `_live` | 5 | 실시간 상태와 adapter |
| `_controls` | 9 | 경기 설정과 참가자 관리 |
| `_matches` | 10 | 경기 목록과 세트 편집 |
| `_matrix` | 9 | 현황표, 순위와 집계 |

루트 직접 파일은 작업 전 47개에서 `page.tsx` 1개로 감소했다. URL route 디렉터리 `[...roomRest]`, `[tab]`, `m`은 그대로 유지했다.

## 검증 결과

실행 명령:

```bash
Get-ChildItem -LiteralPath 'src/app/r/[roomCode]' -File
rg -n --glob '*.{ts,tsx,js,jsx,css}' "innerWidth|outerWidth|matchMedia|ResizeObserver|screen\.width|clientWidth|offsetWidth|addEventListener\(['\"]resize" src
rg -n "MatchInputGuidance|export function ScoreStepButtons" src tests
pnpm lint
pnpm test
pnpm build
git diff --check
```

결과:

- OK — `[roomCode]` 루트 직접 파일은 `page.tsx` 하나다.
- OK — JS 기반 viewport·요소 크기 판정이 없다. 반응형 처리는 기존 CSS breakpoint와 높이 media variant를 유지한다.
- OK — 제거한 안내 컴포넌트와 공개 export의 잔여 참조가 없다.
- OK — `pnpm lint`: 200개 파일 검사, 오류·수정 없음.
- OK — `pnpm test`: 231개 테스트 통과, 실패 0.
- OK — architecture 테스트에서 dependency 방향, cycle 부재와 client/server 경계가 유지됐다.
- OK — `pnpm build`: Next.js 16.2.10 production compile, TypeScript 검사와 route 생성 통과.
- OK — `git diff --check` 경고 없음.
- 환경 파일이 없어 실제 room 데이터를 사용하는 브라우저 수동 검증은 수행하지 못했다. 대신 기존 JSX·class·ARIA를 보존하고, 모바일·태블릿·데스크톱 breakpoint 및 520px 이하 높이 variant가 이동 전과 동일함을 diff로 확인했다.

## rebase 및 통합 영향

- Stage 3 착수 전에 최신 `origin/main`으로 rebase했다.
- rebase 과정에서 Task #73의 최신 scoring model 변경을 보존하고 Task #62의 이동·통합만 다시 적용했다.
- rebase 후 관련 테스트 20개와 전체 테스트 231개가 모두 통과했다.

## 잔여 위험

- `.env`가 준비된 실행 환경에서 실제 room을 생성한 뒤 주요 화면 폭과 점수 입력 흐름을 확인하는 수동 검증은 최종 PR 전 보완할 수 있다.
- 최종 보고 절차에서 `origin/main` 전진 여부를 다시 확인하고 필요한 경우 rebase 후 전체 검증을 반복해야 한다.

## 다음 단계 영향

- 구현 Stage는 모두 완료됐다.
- 작업지시자 승인 후 `task-final-report` 절차로 최종 보고서, 최종 rebase·검증, publish branch와 PR을 준비한다.

## 승인 요청

- Stage 3 산출물과 통합 검증 결과를 승인하면 최종 보고 절차로 진행한다.
