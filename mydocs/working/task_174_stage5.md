# Task #174 Stage 5 보고서 — 전체 화면 통합 UI 검증

GitHub Issue: [#174](https://github.com/kdm1jkm/ttscore/issues/174)
구현계획서: [`task_174_impl.md`](../plans/task_174_impl.md)
Stage: 5

## 단계 목적

홈·설정·현황·경기·세부 점수 입력·점수판을 하나의 local production 흐름으로 확인하고, 행사·대회 콘솔 무변경, access·winner-only·완료 fallback과 responsive·theme·motion 계약을 최종 회귀 검증했다.

## 산출물

| 파일 | 변경 요약 |
|---|---|
| `tests/ui/color-tokens.test.ts` | blue·mono·dark theme override와 reduced-motion CSS 계약 검증 추가 |
| `mydocs/working/task_174_stage5.md` | 전체 자동·browser·scope·cleanup 검증 결과 기록 |

제품 소스는 Stage 5에서 변경하지 않았다.

## 통합 검증 결과

### 홈·설정

- 320×568, 375×667, 640×450, 1280×900에서 행사·대회 고급 메뉴 기본 닫힘, summary 높이 44px, page horizontal overflow 0을 확인했다.
- disclosure click open과 행사·대회 form·기존 action 노출을 확인했다.
- summary click 후 active element가 native `SUMMARY`인 사실을 확인했다.
- `/create` 375×667에서 방 번호·공유 링크 안내 1회와 horizontal overflow 0을 확인했다.

### 현황·경기

- 6명과 긴 이름 fixture에서 320·375px은 matrix·경기 table 내부 scroll, 768·1024·1280px은 내부 overflow 0을 확인했다.
- 모든 viewport에서 page horizontal overflow 0, sticky 선수·매치 열의 computed position `sticky`를 확인했다.
- matrix 결과 링크 30개와 경기 결과 action 높이 44px을 확인했다.

### 세부 점수 입력·점수판

- 직접 점수 입력, ±1, 서브 교체, 좌우 교체, 세트 완료 자동 진행, 저장 후 재진입을 실행했다.
- 입력 → 점수판 → 입력 복귀에서 점수·세트·서브·좌우 preference가 유지됐다.
- 320×568, 375×667, 568×320, 768×900, 1280×900에서 입력·점수판 clipped control 0, overlap 0, page horizontal overflow 0을 확인했다.
- 점수판의 편집 control은 0개였고 선수명·현재 point·현재 세트·set score·세트별 점수·현재 서브가 단일 board에서 읽혔다.
- view access 진행 경기는 현재 point와 set score를 함께 표시했다.
- 11:0, 11:0으로 완료한 view access 경기는 주 점수 2:0과 세트별 11:0·11:0 fallback을 표시하고 서브를 숨겼다.

### winner-only·범위

- `세트 점수만` room에서 1세트 승자 선택 → 2세트 승자 선택 → 경기 완료와 완료 후 수정 가능 상태를 확인했다.
- winner-only에는 synthetic point·서브·상세 점수판 control이 추가되지 않았다.
- `src/app/event-console.tsx`, `src/app/competition-console.tsx`, `src/app/e/[eventCode]/page.tsx`, `src/app/c/[competitionCode]/page.tsx`는 `origin/main...HEAD` diff가 0이다.
- visible copy 검색에서 제거 대상 내부 문구와 `read/write` 노출이 없고, 숨김 placeholder `안내` 외 새 설명문이 없음을 확인했다.

### theme·motion·확대

- `tests/ui/color-tokens.test.ts`에서 light semantic alias, `[data-theme="blue"]`, `[data-theme="mono"]`, `.dark` override와 reduced-motion의 transition·animation 제한을 고정했다.
- in-app browser는 DOM theme mutation을 허용하지 않아 theme variant를 런타임으로 강제 전환하지 않았다. 색상별 source contract와 전체 color-token test를 근거로 검증했다.
- browser 합성 zoom keypress가 배율을 바꾸지 않아 물리 200% zoom은 실행하지 못했다. 1280px의 200% reflow 등가인 640×450과 더 작은 568×320·320×568에서 overflow·clipping 0을 확인했다.
- native `<summary>`는 click·focus·semantic contract를 통과했지만 browser 합성 Enter가 open 상태를 변경하지 않았다. 실제 키보드 event는 browser 자동화 한계로 남겼다.

## 자동 검증

실행 명령:

```bash
pnpm test
pnpm lint
pnpm build
git diff --check
git diff --exit-code origin/main...HEAD -- ':(literal)src/app/event-console.tsx' ':(literal)src/app/competition-console.tsx' ':(literal)src/app/e/[eventCode]/page.tsx' ':(literal)src/app/c/[competitionCode]/page.tsx'
git status --short
```

결과:

- OK — `pnpm test`: 491 tests, 82 suites, pass 491, fail 0
- OK — `pnpm lint`: Biome 303 files, warning/error 0
- OK — `pnpm build`: Next.js 16.2.10 compile·TypeScript·static generation 성공
- OK — `git diff --check`: 경고 없음
- OK — 행사·대회 콘솔·route 대상 diff 0
- OK — browser console error 0
- OK — Stage 5 시작 전 clean, 검증 테스트·보고서 외 제품 source 변경 0

## 본문 변경 정도 / 본문 무손실 여부

Stage 5는 제품 source와 공식 문서를 수정하지 않았다. 기존 theme·reduced-motion CSS를 검증하는 test assertion과 단계 보고서만 추가했다.

## 정리 결과

- in-app browser 검증 탭 finalize 완료
- 10174 listener 종료 확인
- `ttscore-local-final-174` container·network·tmpfs 경기 데이터 제거 확인
- 검증용 `.env.local`과 Task 174 임시 로그 제거 확인

## 잔여 위험

- 실제 물리 키보드의 Enter·Space native disclosure toggle은 자동화 runtime이 합성 key event를 적용하지 않아 수동 확인이 남는다.
- 실제 브라우저 200% zoom과 coarse-pointer mobile fullscreen은 자동화 capability 한계로 실행하지 못했다. 각각 등가 reflow viewport·fullscreen unit contract로 대체 검증했다.
- theme별 실제 스크린샷 비교는 전환 UI와 DOM mutation capability가 없어 수행하지 못했다. theme token·semantic alias·reduced-motion source contract는 자동 검증으로 고정했다.

## 다음 단계 영향

- Task #174의 승인된 Stage 1~5 구현과 검증이 끝났다.
- 작업지시자가 최종 보고서까지 사전 승인했으므로 `task-final-report` 절차 중 최종 보고서와 로컬 최종 커밋까지만 진행한다. 원격 push·PR 생성·merge는 이번 승인 범위에 포함하지 않는다.
