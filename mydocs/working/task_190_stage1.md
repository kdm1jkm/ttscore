# Task #190 Stage 1 완료 보고서

GitHub Issue: [#190](https://github.com/kdm1jkm/ttscore/issues/190)
구현계획서: [`task_190_impl.md`](../plans/task_190_impl.md)
Stage: 1

## 단계 목적

모바일 세부입력 흐름을 유지하면서 데스크톱 화면을 최대 폭이 제한된 작업면으로 재구성하고, 세트·상태 안내, 점수 입력, 경기 조작의 상위 배치 관계를 명확하게 만든다.

## 산출물

| 파일 | 변경 요약 |
|---|---|
| `src/app/r/[roomCode]/m/[matchIndex]/match-input-client.tsx` | 데스크톱 최대 폭 72rem 작업면과 2열 입력 골격, 컨텍스트·점수·조작 패널 경계를 추가했다. |
| `tests/ui/detailed-score-ux.test.ts` | 데스크톱 작업면의 최대 폭, 2열 grid, 조작 영역 배치를 방어하는 회귀 테스트를 추가했다. |
| `mydocs/working/task_190_stage1.md` | Stage 1 변경·검증 결과를 기록했다. |

## 본문 변경 정도 / 본문 무손실 여부

코드 작업이므로 문서 본문 무손실 여부는 해당 없다. 점수 입력·세트 이동·서브 변경·좌우 교체·뒤로가기·점수판 전환의 상태와 이벤트 처리는 변경하지 않았다. 기존 `aria-live="polite"`, safe-area padding, semantic section과 버튼 계약을 유지하고 Tailwind 레이아웃 클래스와 상위 wrapper만 조정했다.

## 검증 결과

실행 명령:

```powershell
pnpm test -- tests/ui/detailed-score-ux.test.ts
git diff --check
```

결과:

- OK — 의존성 설치 및 pnpm 캐시 링크 읽기 권한을 갖춘 최종 실행에서 전체 517개 테스트가 통과했다(`pass 517`, `fail 0`). 지정한 `detailed-score-ux` 5개 테스트도 모두 통과했다.
- OK — `git diff --check`가 경고 없이 통과했다.
- 환경 조치 — 최초 실행은 worktree의 `node_modules` 부재로 실패했고, `pnpm install --frozen-lockfile --offline`로 잠금파일·로컬 캐시만 사용해 설치했다. 샌드박스의 pnpm 캐시 링크 읽기 제한도 확인되어 최종 테스트는 동일 명령을 승인된 외부 실행으로 재검증했다.

## 잔여 위험

- Stage 1은 상위 골격만 구성했으므로 20rem 조작 패널 안의 하위 버튼 배치는 Stage 2에서 데스크톱 전용 구조로 정돈해야 한다.
- 실제 브라우저 해상도별 시각 확인은 Stage 3에 남아 있다.

## 다음 단계 영향

- Stage 2에서는 `match-input-layout.tsx`와 `match-score-controls.tsx`를 조정해 오른쪽 조작 패널과 점수 카드 내부 밀도를 상위 2열 골격에 맞춘다.
- 모바일 기본 클래스와 44px 최소 버튼 높이, 기존 ARIA 이름·상태는 계속 유지한다.

## 승인 요청

- 작업지시자의 “최종보고서까지 승인” 지시에 따라 Stage 1 산출물과 검증 결과를 확정하고 Stage 2로 진행한다.
