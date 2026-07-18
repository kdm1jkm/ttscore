# Task #71 Stage 3 단계 보고서

GitHub Issue: [#71](https://github.com/kdm1jkm/ttscore/issues/71)
구현계획서: [`task_71_impl.md`](../plans/task_71_impl.md)
Stage: 3

## 단계 목적

세부점수 입력과 세트 이동 개선을 반응형·접근성 기준으로 통합 검증하고, 실제 방 생성부터 경기 입력까지의 사용자 흐름에서 동작·레이아웃·런타임 상태를 확인한다.

## 산출물

| 파일 | 변경 요약 |
|---|---|
| `src/app/r/[roomCode]/m/[matchIndex]/match-input-sets-model.ts` | 다음 세트 이동 가능 조건을 도메인 모델로 제공하고 불완전·과거·종료 상태를 차단 |
| `src/app/r/[roomCode]/m/[matchIndex]/match-input-client.tsx` | 세트 이동과 하단 조작 영역을 경기 입력 화면에 연결 |
| `src/app/r/[roomCode]/m/[matchIndex]/match-input-layout.tsx` | 세트 탐색, 하단 유틸리티 조작, 항상 존재하는 다음 세트 버튼의 반응형·접근성 UI 구현 |
| `src/app/r/[roomCode]/m/[matchIndex]/match-score-controls.tsx` | 점수 수정·증감 버튼의 명확한 이름과 모바일 조작 레이아웃 구현 |
| `tests/match-input-sets-model.test.ts` | 다음 세트 진행 조건과 차단 조건 검증 추가 |

## 본문 변경 정도 / 본문 무손실 여부

기존 경기 입력·저장 동작과 읽기 전용 화면의 동작은 유지했다. 입력 화면의 상단은 세트 간 자유 이동과 현재 상태 표시를 담당하고, 하단은 좌우 교체·돌아가기·전체화면·다음 세트 진행을 담당하도록 조작 영역을 정리했다. 다음 세트 버튼은 항상 표시하되 진행 불가 시 비활성화하고, 유효한 다음 세트가 있을 때만 강조한다.

## 검증 결과

실행 명령:

```bash
pnpm lint
pnpm test
pnpm build
git diff --check
git status --short
```

결과:

- OK: `pnpm lint` — Biome 200개 파일 검사 통과
- OK: `pnpm test` — 전체 235개 테스트 통과, 실패 0개
- OK: `pnpm build` — Next.js 16.2.10 프로덕션 빌드와 TypeScript 검사 통과
- OK: `git diff --check` — 공백 오류 없음
- OK: 임시 검증 로그와 생성 환경 파일 정리 후 작업 트리 깨끗함

브라우저 통합 검증:

- OK: 현재 작업 폴더 서버에서 방 생성 → 참가자 추가 → 경기 시작 → `M1 경기 입력` 진입 완료
- OK: 320×800, 740×420, 1280×720에서 가로·세로 overflow 없음
- OK: 빈 세트에서는 하단 `다음 세트`가 비활성화되고, 1세트 11:7 입력 후 2세트로 이동 가능
- OK: 세부점수 입력 대화상자 열기·취소, 좌우 교체에 따른 접근성 이름 변경·복원 확인
- OK: 최종 브라우저 콘솔 error/warn 없음

## 잔여 위험

- 실제 서로 다른 브라우저 세션 간 Supabase realtime 갱신은 기존 자동화·도메인 테스트로 보완했지만, 이번 단계에서는 단일 브라우저 smoke 범위로 확인했다.
- 전체화면 버튼의 브라우저 Fullscreen API 실행은 브라우저 권한·환경에 따라 달라 이번 검증에서 강제 실행하지 않았다.
- Browser 자동화 도구의 `Tab` 키 입력은 포커스가 다음 요소로 이동하는 결과를 확인하지 못했다. 버튼별 접근성 이름과 클릭 동작은 확인했으며, 실제 키보드 포커스 순서는 별도 수동 점검이 필요하다.

## 다음 단계 영향

- 구현과 Stage 3 통합 검증이 완료되었으므로 최종 보고서 작성, origin/main rebase, `publish/task71` push, Open PR 생성 단계로 진입할 수 있다.

## 승인 요청

- Stage 3 산출물과 검증 결과를 승인하면 최종 보고서 및 PR 게시 단계로 진행한다.
