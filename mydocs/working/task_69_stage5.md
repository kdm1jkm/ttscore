# Task #69 Stage 5 완료 보고서 — 서버 표시와 하단 조작 UI 개선

GitHub Issue: [#69](https://github.com/kdm1jkm/ttscore/issues/69)
구현계획서: [`task_69_impl.md`](../plans/task_69_impl.md)
Stage: 5

## 단계 목적

현재 서버 정보가 이름 옆 작은 배지에 묻히고 서버 교환 조작이 점수 중앙에 있어 직관성이 떨어지는 문제를 개선했다. 현재 서버를 점수 카드 자체로 강조하고, 카드 크기를 바꾸지 않는 테두리 overlay 레이블을 사용하며, 서버 변경을 기존 하단 control bar 안으로 이동해 `좌우 교체`와 분리했다.

## 산출물

| 파일 | 변경 요약 |
|---|---|
| `src/app/r/[roomCode]/m/[matchIndex]/match-input-client.tsx` | 중앙 서버 교환 조작 제거 및 하단 서버 변경 callback 연결 |
| `src/app/r/[roomCode]/m/[matchIndex]/match-input-layout.tsx` | 하단 control bar에 `서브 바꾸기` 버튼 추가, pending 비활성화와 반응형 배치 |
| `src/app/r/[roomCode]/m/[matchIndex]/match-score-controls.tsx` | 기존 카드 크기를 유지하는 현재 서버 강조와 `현재 서브` overlay 적용 |
| `src/app/r/[roomCode]/m/[matchIndex]/match-read-only-screen.tsx` | 읽기 전용 화면에도 동일한 크기 보존형 현재 서버 overlay 적용 |
| `tests/room-access-ui.test.ts` | 조작 위치·읽기 전용 노출·현재 서버 레이블 회귀 검증 보완 |
| `mydocs/plans/task_69_impl.md` | Stage 5 계획과 검증 기준 기록 |
| `mydocs/orders/20260718.md` | Stage 5 완료 및 최종 절차 승인 대기 상태 반영 |

## 본문 변경 정도 / 본문 무손실 여부

화면 조작과 표시만 변경했다. `initialServer` 최소 저장 계약, 현재 서버·듀스 pure function, Server Action 입력·권한·실시간 이벤트와 NoSQL 저장 구조는 변경하지 않았다. 세부점수가 없는 winner-only 경기에는 서버 조작을 추가하지 않았고, 읽기 전용 화면에는 서버 변경 버튼을 노출하지 않는다.

## 검증 결과

실행 명령:

```bash
node --env-file-if-exists=.env --test tests/room-access-ui.test.ts tests/match-serve-display.test.ts tests/client-component-boundaries.test.ts
& .\\node_modules\\.bin\\tsc.cmd --noEmit
node --env-file-if-exists=.env --test tests/*.test.ts
& .\\node_modules\\.bin\\biome.cmd check
& .\\node_modules\\.bin\\next.cmd build
git diff --check
```

결과:

- OK — 대상 UI·서버 표시·client boundary 테스트 8건 통과.
- OK — TypeScript `--noEmit` 통과.
- OK — 전체 테스트 286건 통과, 실패 0건.
- OK — Biome 215개 파일 검사, 수정 사항 없음.
- OK — Next.js 16.2.10 production build, TypeScript 및 정적 페이지 생성 통과.
- OK — `git diff --check` 통과.
- 제한 — in-app Browser의 이전 로컬 호스트 연결 불안정으로 이번 Stage에서 모바일·데스크톱 실제 화면과 키보드 포커스를 별도 재확인하지 못했다. 해당 항목은 최종 검토의 수동 확인 대상으로 남긴다.

## 잔여 위험

- 실제 브라우저에서 좁은 화면의 하단 4개 조작 버튼, 서버 pending 비활성화 상태, 키보드 포커스가 기대한 시각적 순서인지 수동 확인이 필요하다.
- 운영 Supabase나 다중 브라우저 세션을 사용한 실시간 수동 검증은 수행하지 않았다. 서버 교환 저장·CAS·실시간 계약은 기존 통합 테스트로 확인했다.

## 다음 단계 영향

- Stage 5 커밋 후 작업지시자의 최종 결과보고서·PR 게시 승인 대기 상태로 전환한다.
- 최종 절차에서는 origin/main 최신 상태를 다시 확인하고 전체 검증을 재실행한 뒤 `task-final-report` 절차를 적용한다.
- 최종 수동 검토에서 현재 서버 강조, 하단 `서브 바꾸기` 위치와 읽기 전용 미노출을 확인한다.

## 승인 요청

- Stage 5 산출물과 검증 결과를 승인하면 최종 결과보고서·PR 게시 절차로 진행한다.
