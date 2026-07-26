# Task #174 최종 보고서 — 홈·현황·경기·세부입력 UIUX 정돈

GitHub Issue: [#174](https://github.com/kdm1jkm/ttscore/issues/174)

## 작업 요약

- 대상 이슈: #174
- 단계 수: 5
- 작업 목적: 설정 외 경기방 주요 화면의 기존 의도와 기능을 보존하면서 홈 고급 메뉴, 현황·경기 표면, 세부 점수 입력과 점수판 UX를 정돈한다.

홈은 경기방 만들기를 유일한 기본 action으로 유지하고 행사·대회 만들기를 기본 닫힘 고급 메뉴로 이동했다. `/create`의 중복 안내를 한 문장으로 줄였고, 현황·경기는 semantic table·matrix를 보존한 채 경계와 touch area를 보정했다. 세부입력은 compact score control과 의도별 toolbar·action 영역으로 재구성했으며 점수판은 현재 point·set·serve를 한 board에 표시한다.

행사·대회 콘솔, 도메인 계산, Server Action, Realtime·저장 계약과 공식 문서는 변경하지 않았다.

## 변경 파일 목록과 영향 범위

| 경로 | 변경 요약 | 영향 범위 |
|---|---|---|
| `src/app/resource-launcher.tsx` | 행사·대회 form을 native disclosure로 이동하고 내부 용어 제거 | 홈 고급 진입 |
| `src/app/create/page.tsx`, `src/app/create/create-room-setup.tsx` | 방 번호·공유 링크 안내를 단일 문장으로 정돈 | 경기방 설정 copy |
| `src/app/r/[roomCode]/_matrix/*`, `src/app/r/[roomCode]/_matches/*`, `src/app/r/[roomCode]/_room/room-view-sections.tsx` | 표 surface·sticky 경계·간격과 결과 action hit area 보정 | 현황·경기 읽기·진입 |
| `src/app/r/[roomCode]/m/[matchIndex]/match-input-client.tsx` | 입력 화면을 toolbar·rail·상태·score·action으로 분리 | 상세 점수 입력 composition |
| `src/app/r/[roomCode]/m/[matchIndex]/match-input-layout.tsx` | set rail과 utility 분리, 입력·점수판 toolbar와 하단 action 정돈 | 상세 입력·winner-only 공통 shell |
| `src/app/r/[roomCode]/m/[matchIndex]/match-score-controls.tsx` | 최대 112px compact 숫자 입력부와 인접 ±1 control | 상세 점수 조작 |
| `src/app/r/[roomCode]/m/[matchIndex]/match-read-only-screen.tsx` | point·set·serve·세트별 점수를 단일 board로 통합 | edit 점수판·view access·완료 fallback |
| `src/app/r/[roomCode]/m/[matchIndex]/winner-only-match-layout.tsx` | 분리된 toolbar·rail과 safe-area 적용 | winner-only layout 회귀 대응 |
| `tests/create-room-flow.test.ts`, `tests/ui/*.test.ts` | 홈·copy·touch·상세입력·점수판·theme·motion 계약 보강 | UI 회귀 검증 |
| `mydocs/plans/task_174*.md`, `mydocs/working/task_174_stage*.md` | 승인 범위, 구현계획과 5개 단계 결과 기록 | 하이퍼-워터폴 작업 문서 |

## 문서 위치 검증

제품·사용자·기여자·외부 통합·API·아키텍처·로드맵 공식 문서는 변경하지 않았다. Task 수행계획·구현계획은 `mydocs/plans/`, 단계 보고서는 `mydocs/working/`, 최종 보고서는 `mydocs/report/`에 둔다는 수행계획과 실제 산출물이 일치한다.

| 파일 | 계획된 위치 | 실제 위치 | 결과 | 근거 |
|---|---|---|---|---|
| Task 계획서 | `mydocs/plans/` | `mydocs/plans/task_174.md`, `task_174_impl.md` | OK | 계획·구현계획 문서 정책 일치 |
| Stage 보고서 | `mydocs/working/` | `mydocs/working/task_174_stage1.md`~`task_174_stage5.md` | OK | 5개 단계별 커밋 완료 |
| 최종 보고서 | `mydocs/report/` | `mydocs/report/task_174_report.md` | OK | 중앙 최종 보고서 템플릿 적용 |
| 공식 제품 문서 | 해당 없음 | 변경 없음 | OK | UI 구현 task이며 공식 문서 생성·수정 불필요 |

## 변경 전·후 정량 비교

| 지표 | 변경 전 | 변경 후 |
|---|---|---|
| 홈 행사·대회 form 기본 노출 | 2개 form 항상 노출 | 1개 기본 닫힘 disclosure 안에 2개 form |
| `/create` 방 번호·공유 링크 안내 | 2회 | 1회 |
| 상세 score 숫자 입력부 | 선수 영역 전체 4:3 card | 최대 112×112px, 낮은 landscape 112×56px |
| 경기 결과 primary action 높이 | 28px | 44px |
| 점수판 주요 surface | 양 선수 독립 card 2개 | 통합 scoreboard 1개 |
| 추가 UI 계약 test 파일 | 없음 | `home-advanced-menu`, `detailed-score-ux` 2개 |
| 최종 자동 테스트 | 기준선 targeted 23개 통과 | 전체 491개 통과 |
| 제품·test diff | 0 | 19 files, +365/-215 lines |
| 전체 task diff | 0 | 최종 보고서 전 26 files, +1371/-215 lines |

## 검증 결과

| 수용 기준 | 결과 |
|---|---|
| 홈에서 경기방 만들기가 기본 action이고 행사·대회는 필요한 사용자만 진입한다. | OK — native `<details>` 기본 닫힘, `개발 중` 진입 표시, 4개 viewport overflow 0 |
| 홈의 개발 내부 용어와 `/create` 중복 안내를 제거한다. | OK — 제거 문구 source test와 visible copy 검색 통과, 안내 1회 browser 확인 |
| 현황·경기의 기존 semantic 구조·정보 순서·상태·입력 링크를 보존하며 가볍게 정돈한다. | OK — 6명·긴 이름 fixture, 내부 scroll·sticky·30개 결과 링크·44px action 확인 |
| 상세 입력의 control 의도를 분리하고 desktop·landscape 겹침을 없앤다. | OK — 직접 입력·±1·서브·좌우·세트 진행·재진입 실행, 5개 viewport clipped·overlap·page overflow 0 |
| 점수판은 편집 control 없이 선수·point·set·serve 중심의 실제 board로 표시한다. | OK — 통합 board와 편집 control 0개, 진행 point·set 동시 표시 확인 |
| view access·완료 경기 fallback과 winner-only를 보존한다. | OK — 진행 view point, 완료 view 2:0 fallback, winner-only 2세트 완료·수정 흐름 확인 |
| 행사·대회 콘솔과 업무 흐름을 변경하지 않는다. | OK — 지정 콘솔·route `origin/main...HEAD` diff 0, 관련 전체 test 통과 |
| 과한 새 설명문을 추가하지 않는다. | OK — 승인된 최소 문구와 필수 상태·오류 외 visible copy 추가 없음 |
| 전체 자동 검증과 production build가 통과한다. | OK — 491/491, Biome 303 files, Next.js 16.2.10 build 성공 |
| 검증 자원을 로컬에서 폐기한다. | OK — browser tabs, 10174 listener, Compose project·tmpfs data, `.env.local`, 임시 로그 제거 확인 |

### 단계별 검증 결과

- Stage 1: [task_174_stage1.md](../working/task_174_stage1.md) — UX 감사·보존 계약 고정, baseline 23/23
- Stage 2: [task_174_stage2.md](../working/task_174_stage2.md) — 홈 고급 메뉴·설정 문구 정돈, targeted 9/9와 홈·설정 viewport 확인
- Stage 3: [task_174_stage3.md](../working/task_174_stage3.md) — 현황·경기 경량 정돈, targeted 30/30·보강 23/23
- Stage 4: [task_174_stage4.md](../working/task_174_stage4.md) — 세부입력·점수판 재설계, targeted 41/41과 실제 상세 점수 흐름 확인
- Stage 5: [task_174_stage5.md](../working/task_174_stage5.md) — 전체 491/491, production build와 통합 browser·scope·cleanup 확인

## 잔여 위험과 후속 작업

### 잔여 위험

- in-app browser가 합성 Enter·Space를 native `<summary>`에 적용하지 않아 실제 물리 키보드 toggle은 수동 확인이 남는다. native semantic·focus·click·source contract는 통과했다.
- 실제 200% browser zoom과 coarse-pointer mobile fullscreen은 자동화 capability 한계로 실행하지 못했다. 640×450 등가 reflow 및 더 작은 viewport와 fullscreen unit contract로 대체 검증했다.
- 앱에 theme 전환 UI가 없고 browser DOM mutation이 제한돼 theme별 실제 스크린샷은 만들지 못했다. blue·mono·dark token override와 reduced-motion CSS는 자동 계약으로 고정했다.

### 후속 작업 후보

- 실제 모바일 기기 또는 수동 QA 세션에서 native disclosure keyboard, 200% zoom, coarse-pointer fullscreen과 theme별 시각 비교를 한 번 확인할 수 있다.
- 이번 task의 구현 범위 밖인 행사·대회 콘솔 UX는 별도 task로 다룬다.

## 작업지시자 승인 요청

- 작업지시자가 승인한 범위인 Stage 1~5와 최종 보고서 작성·로컬 커밋까지 완료한다.
- 원격 push, `publish/task174` 생성, PR 게시와 merge는 이번 승인 범위에 포함되지 않으므로 별도 명시 지시 전에는 진행하지 않는다.
