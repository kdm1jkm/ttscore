# Task #62 Stage 1 완료 보고서

GitHub Issue: [#62](https://github.com/kdm1jkm/ttscore/issues/62)
구현계획서: [`task_62_impl.md`](../plans/task_62_impl.md)
Stage: 1

## 단계 목적

`src/app/r/[roomCode]`에 혼재한 route 조합·공유 화면 코드와 실시간 상태 코드를 각각 `_room`, `_live` private folder로 분리한다. 동시에 실제 소비자가 하나뿐이거나 사용되지 않는 공통 UI 파일을 제거해 에디터 탐색의 첫 단계를 완성한다.

## 산출물

| 파일 | 변경 요약 |
|---|---|
| `src/app/r/[roomCode]/_room/` | route 조합, 탭, 헤더, 공유, 상태 화면과 정렬 설정 파일 11개 이동 |
| `src/app/r/[roomCode]/_live/` | 실시간 model, state, store, port와 Supabase adapter 파일 5개 이동 |
| `src/app/r/[roomCode]/page.tsx`, route·점수 입력 소비 파일 | 새 private folder를 직접 가리키도록 import 갱신 |
| `src/components/ttscore/app-chrome.tsx` | 단일 소비 `Alert`를 `Notice`에 통합하고 role·스타일 유지 |
| `src/app/r/[roomCode]/_room/room-view-switchers.tsx` | 경기방 전용 segmented control을 실제 소비 파일의 비공개 컴포넌트로 통합 |
| `src/components/ui/alert.tsx` | 통합 후 삭제 |
| `src/components/ui/card.tsx` | import가 없는 미사용 파일 삭제 |
| `src/components/ui/segmented-control.tsx` | 통합 후 삭제 |
| 관련 테스트 5개 | 이동 경로와 client entry 정렬 기대값 갱신 |

## 본문 변경 정도 / 본문 무손실 여부

- 16개 파일은 경로만 이동하고 import만 갱신했다. 공개 함수·타입, 상태 전이와 데이터 흐름은 유지했다.
- `Alert`와 segmented control은 유일한 소비 파일에 기존 role, class와 props 동작을 보존해 통합했다.
- App Router의 `"use client"` 진입점 3개는 이동 전후 동일하며 client/server module 경계 테스트가 통과했다.
- 화면 크기 판정이나 반응형 CSS는 변경하지 않았다.

## 검증 결과

실행 명령:

```bash
rg -n "components/ui/(card|alert|segmented-control)" src tests
pnpm lint
pnpm test
git diff --check
```

결과:

- OK — 삭제한 공통 UI의 이전 import 참조가 없다.
- OK — `pnpm lint`: 199개 파일 검사, 오류·수정 없음.
- OK — `pnpm test`: 216개 테스트 통과, 실패 0.
- OK — architecture 테스트에서 dependency 방향, cycle 부재, client/server 경계가 유지됐다.
- OK — `git diff --check` 경고 없음.
- OK — Stage 시작 시 `origin/main` 대비 ahead 3, behind 0으로 중간 rebase가 필요하지 않았다.

## 잔여 위험

- 화면 수동 검증과 production build는 Stage 3 통합 검증에서 수행한다.
- `[roomCode]` 루트에는 아직 `_controls`, `_matches`, `_matrix`로 이동할 직접 파일 30개가 남아 있다.

## 다음 단계 영향

- Stage 2에서 운영 파일을 `_controls`, 경기 목록·편집 파일을 `_matches`로 이동한다.
- `_room`과 `_live`에서 현재 루트 파일을 참조하는 import는 Stage 2 이동 경로에 맞춰 다시 갱신해야 한다.
- Stage 2 시작 전에 `origin/main` 전진 여부를 다시 확인하고 필요할 때만 rebase한다.

## 승인 요청

- Stage 1 산출물과 검증 결과를 승인하면 Stage 2로 진행한다.
