# Task #190 Stage 2 완료 보고서

GitHub Issue: [#190](https://github.com/kdm1jkm/ttscore/issues/190)
구현계획서: [`task_190_impl.md`](../plans/task_190_impl.md)
Stage: 2

## 단계 목적

Stage 1의 데스크톱 2열 골격 안에서 세트 선택, 양측 점수 입력, 경기 보조 조작을 각각 응집된 패널로 정돈하고, 데스크톱 정보 밀도를 높이면서 기존 입력 접근성을 유지한다.

## 산출물

| 파일 | 변경 요약 |
|---|---|
| `src/app/r/[roomCode]/m/[matchIndex]/match-input-layout.tsx` | 데스크톱 세트 카드 폭을 조정하고, 경기 조작을 제목·설명·세로 버튼군이 있는 semantic section으로 재구성했다. |
| `src/app/r/[roomCode]/m/[matchIndex]/match-score-controls.tsx` | 데스크톱 점수 카드, 점수 수정 영역, 증감 버튼의 크기·간격·둥근 모서리를 조정했다. |
| `tests/ui/detailed-score-ux.test.ts` | 조작 section, 데스크톱 세로 도구군, 점수 카드 크기, 포커스·버튼 높이 계약을 검증했다. |
| `mydocs/working/task_190_stage2.md` | Stage 2 변경·검증 결과를 기록했다. |

## 본문 변경 정도 / 본문 무손실 여부

코드 작업이므로 문서 본문 무손실 여부는 해당 없다. 좌우 교체, 서브 바꾸기, 돌아가기, 다음 세트의 순서·레이블·이벤트를 유지했고, 기존 세트 선택의 `aria-current`·`aria-pressed`, icon-only 버튼 이름, 점수 수정 및 증감 버튼의 `aria-label`, focus-visible ring을 제거하지 않았다. 모바일의 3열 보조 버튼과 기존 44px 높이를 기본값으로 유지하고 데스크톱에서만 48px로 확장했다.

## 검증 결과

실행 명령:

```powershell
pnpm test -- tests/ui/detailed-score-ux.test.ts tests/ui/room-access-ui.test.ts tests/ui/winner-only-ux-acceptance.test.ts
git diff --check
```

결과:

- OK — 전체 518개 테스트가 통과했다(`pass 518`, `fail 0`). `detailed-score-ux` 6개, `room-access-ui` 9개, `winner-only-ux-acceptance` 6개 테스트가 모두 통과했다.
- OK — 데스크톱 점수 카드와 조작 section의 구조·크기·포커스 계약 회귀 테스트가 통과했다.
- OK — `git diff --check`가 경고 없이 통과했다.

## 잔여 위험

- 소스 기반 테스트는 실제 폰트 렌더링, 브라우저 zoom, 특정 viewport의 오버플로를 직접 확인하지 못한다.
- 오른쪽 도구 레일의 높이와 점수 카드 비율은 실제 1024px 이상 화면 및 낮은 landscape에서 확인할 필요가 있다.

## 다음 단계 영향

- Stage 3에서 lint·전체 test·production build를 실행하고 포트 `10190`에서 실제 브라우저 화면을 확인한다.
- 실제 화면에서 과도한 빈 공간이나 잘림이 발견되면 승인된 Stage 1·2 대상 파일에 최소 보정을 적용하고 회귀 테스트를 갱신한다.

## 승인 요청

- 작업지시자의 “최종보고서까지 승인” 지시에 따라 Stage 2 산출물과 검증 결과를 확정하고 Stage 3로 진행한다.
