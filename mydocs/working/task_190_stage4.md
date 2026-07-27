# Task #190 Stage 4 완료 보고서

GitHub Issue: [#190](https://github.com/kdm1jkm/ttscore/issues/190)
구현계획서: [`task_190_impl.md`](../plans/task_190_impl.md)
Stage: 4

## 단계 목적

최종 보고 후 작업지시자가 남긴 피드백에 따라 모바일에도 데스크톱과 같은 패널 계층을 적용하고, 중복된 뒤로가기와 분산된 점수판 전환을 정리하며 조작 영역의 이름·설명을 자연스럽게 다듬는다.

## 산출물

| 파일 | 변경 요약 |
|---|---|
| `src/app/r/[roomCode]/m/[matchIndex]/match-input-client.tsx` | 작업면·세트/상태·점수·입력 도구 패널 경계를 모바일 기본값으로 이동하고, 상단 뒤로가기만 유지했으며 점수판 callback을 입력 도구로 전달했다. |
| `src/app/r/[roomCode]/m/[matchIndex]/match-input-layout.tsx` | toolbar에서 점수판 전환을 제거하고 `입력 도구` section에 좌우·서브·점수판·다음 세트를 통합했다. |
| `tests/ui/detailed-score-ux.test.ts` | 모바일 패널 계층, 단일 뒤로가기, 입력 도구 소속 점수판 전환, breakpoint 우선순위를 검증하는 회귀 테스트를 추가·보완했다. |
| `mydocs/feedback/task_190_feedback.md` | 작업지시자의 피드백과 반영 기준을 보존했다. |
| `mydocs/plans/task_190_impl.md` | Stage 4 산출물·검증·커밋 경계를 추가했다. |
| `mydocs/working/task_190_stage4.md` | Stage 4 변경·검증 결과를 기록했다. |

## 본문 변경 정도 / 본문 무손실 여부

코드 작업이므로 문서 본문 무손실 여부는 해당 없다. 점수 입력·세트 선택·서브 전환·좌우 교체·점수판 표시의 상태와 이벤트 처리 계약은 유지했다. 뒤로가기 UI는 두 곳에서 한 곳으로 축소했지만 상단의 기존 `돌아가기` 접근성 이름과 동작은 그대로 보존했다.

조작 영역 문구는 다음과 같이 보정했다.

- 제목: `경기 조작` → `입력 도구`
- 설명: `점수 입력에 필요한 도구를 한곳에서 관리합니다.` → `좌우 배치와 서브를 바꾸고, 점수판을 열 수 있습니다.`
- 낮은 높이(`max-height: 520px`)에서는 설명을 숨겨 입력·버튼 공간을 우선한다.

## 검증 결과

실행 명령:

```powershell
pnpm lint
pnpm test -- tests/ui/detailed-score-ux.test.ts tests/ui/room-access-ui.test.ts
pnpm build
pnpm dev -p 10190
git diff --check
git status --short
```

결과:

- OK — `pnpm lint`: 310개 파일을 검사했고 오류 없이 통과했다.
- OK — `pnpm test -- ...`: package script의 전체 glob을 포함한 519개 테스트가 통과했다(`pass 519`, `fail 0`). `detailed-score-ux`는 7건, `room-access-ui`는 9건이 통과했다.
- OK — `pnpm build`: Next.js 16.2.10 compile, TypeScript, static page 생성이 통과했다.
- OK — 실제 DOM에서 `입력 도구` region 1개, `돌아가기` 1개, region 내부 `점수판으로 전환` 1개를 확인했다.
- OK — 입력 도구의 점수판 버튼으로 점수판에 진입한 뒤 `점수 입력으로 돌아가기`로 같은 입력 화면에 복귀했다.
- OK — `390×844`, `768×900`에서 세트·상태, 점수, 입력 도구가 동일한 카드형 패널 언어로 한 열 배치됐다.
- OK — `1024×768`에서 기존 2열 작업면과 20rem 입력 도구 레일을 유지했고, 표준 `sm`→`lg` breakpoint 순서로 모든 도구 버튼이 데스크톱에서 한 열 정렬됐다.
- OK — `1024×520`에서 설명이 숨겨지고 점수·4개 도구 버튼이 잘림 없이 한 화면에 유지됐다.
- OK — 브라우저 console warning/error는 0건이었다.
- OK — viewport override와 검증 탭을 정리하고, 포트 `10190` listener와 `ttscore-supabase-190` Docker 프로젝트가 남지 않았음을 확인했다.
- OK — `git diff --check`가 경고 없이 통과했다.

## 잔여 위험

- 320px 최소 폭과 200% browser zoom은 별도로 수동 확인하지 않았다. 390px 화면, mobile-first source 계약, 최소 40~44px 높이와 전체 자동 테스트로 회귀 위험을 낮췄다.

## 다음 단계 영향

- 기존 최종 결과보고서의 단계 수, 변경 파일, 정량 비교, 수용 기준과 수동 검증 결과를 Stage 4 기준으로 갱신해야 한다.
- PR 게시·merge는 별도 작업지시자 승인 전까지 수행하지 않는다.

## 승인 요청

- 작업지시자의 구체적 재작업 지시에 따라 Stage 4 산출물과 검증 결과를 확정하고 최종 결과보고서를 갱신한다.
