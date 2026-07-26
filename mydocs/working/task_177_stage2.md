# Task #177 Stage 2 보고서 — 데스크톱 현황 테이블 스테이지 구현

GitHub Issue: [#177](https://github.com/kdm1jkm/ttscore/issues/177)
구현계획서: [`task_177_impl.md`](../plans/task_177_impl.md)
Stage: 2

## 단계 목적

표 자체의 폭·스크롤·정보 구조를 변경하지 않고, 데스크톱 현황 화면에서 표 주변의 넓은 공간을 의도적으로 조직하는 보조 surface를 추가했다. mobile-first 기본 구조는 유지하면서 현재 집계 열 전환점인 960px 이상에서만 시각 구성을 강화했다.

## 산출물

| 파일 | 변경 요약 |
|---|---|
| `src/app/r/[roomCode]/_room/room-view-sections.tsx` | matrix 바깥에 960px 이상에서만 활성화되는 semantic muted table stage 추가 |
| `tests/ui/room-status-layout.test.ts` | desktop stage의 breakpoint·semantic token·responsive padding 계약 추가 |

## 본문 변경 정도 / 본문 무손실 여부

`RoundRobinMatrix` 호출을 `data-slot="status-table-stage"` wrapper로 감싸고 Tailwind utility class만 추가했다. 사용자 문구, table DOM, 참가자·경기·집계 데이터, 정렬, 결과 링크, 읽기 전용 처리, 960px 미만 summary 구조는 변경하지 않았다.

## 검증 결과

실행 명령:

```bash
node --env-file-if-exists=.env --test tests/ui/room-status-layout.test.ts tests/ui/room-access-ui.test.ts tests/ui/room-tabs.test.ts tests/ui/room-view-preferences.test.ts tests/domain/room/room-matrix-view-data.test.ts tests/domain/room/room-matrix-cell-display.test.ts tests/domain/room/room-matrix-cell-tone.test.ts
pnpm lint
git diff --check
```

결과:

- OK — targeted test 24개, suite 7개, pass 24, fail 0
- OK — 960px 미만 summary와 960px 이상 aggregate 열 전환 계약 유지
- OK — matrix 자체 `overflow-x-auto`, 참가자 수 기반 width CSS 변수, sticky table header 계약 유지
- OK — `pnpm lint`: Biome 304 files, warning/error 0
- OK — `git diff --check`: 경고 없음

## 잔여 위험

- 960px에서 12px, 1280px 이상에서 20px padding이 실제 참가자 수별 table 폭과 조화를 이루는지는 브라우저에서 확인해야 한다.
- semantic muted 배경이 light 외 theme에서도 token상 호환되지만 실제 theme별 시각 비교는 앱의 theme 전환 UI 부재 영향을 받는다.

## 다음 단계 영향

- Stage 3에서 959px·960px 경계를 포함한 8개 폭을 확인해 sudden layout shift, page overflow, 중첩 card 인상을 판정한다.
- 시각 보정이 필요하면 desktop stage utility만 최소 수정하며 matrix 내부 구현과 모바일 table 폭은 건드리지 않는다.
- 작업지시자가 최종보고서까지 사전 승인했으므로 별도 대기 없이 Stage 3로 진행한다.

## 승인 요청

- Stage 1부터 최종보고서까지 사전 승인된 범위에 따라 Stage 3 실제 뷰포트·전체 회귀 검증으로 진행한다.
