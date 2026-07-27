# Task #190 Stage 5 완료 보고서

GitHub Issue: [#190](https://github.com/kdm1jkm/ttscore/issues/190)
구현계획서: [`task_190_impl.md`](../plans/task_190_impl.md)
Stage: 5

## 단계 목적

작업지시자의 2차 피드백에 따라 조작 영역의 보이는 제목과 설명을 완전히 제거하고, 중복 없이 남긴 뒤로가기와 모든 세트 선택 영역을 같은 컨텍스트 패널의 한 행으로 통합한다.

## 산출물

| 파일 | 변경 요약 |
|---|---|
| `src/app/r/[roomCode]/m/[matchIndex]/match-input-client.tsx` | 별도 toolbar 행을 제거하고 `돌아가기`와 전체 `세트 선택` navigation을 컨텍스트 패널 첫 행에 배치했으며, 상태 안내는 두 번째 행 전체 폭으로 유지했다. |
| `src/app/r/[roomCode]/m/[matchIndex]/match-input-layout.tsx` | 보이는 `입력 도구` 제목과 설명을 제거하고 조작 버튼만 남겼으며, section의 접근성 이름을 `점수 입력 조작`으로 변경했다. |
| `tests/ui/detailed-score-ux.test.ts` | 뒤로가기·세트 선택의 동일 행 계약, 가시 제목·설명 제거, 새 접근성 이름을 검증하는 회귀 테스트를 추가·보완했다. |
| `mydocs/feedback/task_190_feedback.md` | 2차 피드백 원문과 반영 기준을 추가했다. |
| `mydocs/plans/task_190_impl.md` | Stage 5 산출물·검증·커밋 경계를 추가했다. |
| `mydocs/working/task_190_stage5.md` | Stage 5 변경·검증 결과를 기록했다. |

## 본문 변경 정도 / 본문 무손실 여부

코드 작업이므로 문서 본문 무손실 여부는 해당 없다. 점수 입력, 세트 선택, 상태 안내, 좌우 교체, 서브 전환, 점수판 전환과 다음 세트 동작은 유지했다. 보이는 제목과 설명만 제거했으며, 조작 버튼 묶음은 `aria-label="점수 입력 조작"`인 semantic section으로 계속 제공한다.

레이아웃은 다음과 같이 보정했다.

- 첫 행: 단일 `돌아가기` 버튼 + 전체 `세트 선택` navigation
- 두 번째 행: `aria-live="polite"` 상태 안내
- 세트가 많아 남은 폭을 넘는 경우: 기존 navigation 가로 스크롤 유지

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
- OK — `pnpm test -- ...`: package script의 전체 glob을 포함한 520개 테스트가 통과했다(`pass 520`, `fail 0`). `detailed-score-ux`는 8건, `room-access-ui`는 9건이 통과했다.
- OK — `pnpm build`: Next.js 16.2.10 compile, TypeScript, static page 생성이 통과했다.
- OK — 실제 DOM에서 보이는 `입력 도구` 제목과 기존 설명은 각각 0개, `점수 입력 조작` region은 1개, `돌아가기`는 1개, `세트 선택` navigation은 1개였다.
- OK — `390×844`, `1024×768`, `1024×520`에서 뒤로가기와 세트 navigation의 상단 좌표 차이가 2px 미만으로 같은 행에 배치됐다.
- OK — `390×844`에서 세트 navigation의 `scrollWidth`와 `clientWidth`가 모두 287px로, 3개 세트가 남은 폭 안에 가로 잘림 없이 표시됐다.
- OK — 세 화면 크기에서 점수·조작 패널의 기존 반응형 배치가 유지됐고, `1024×520`에서도 주요 입력 영역이 한 화면에 들어왔다.
- OK — 브라우저 console warning/error는 0건이었다.
- OK — viewport override와 검증 탭을 정리하고, 포트 `10190` listener와 `ttscore-supabase-190` Docker 프로젝트가 남지 않았음을 확인했다.
- OK — `git diff --check`가 경고 없이 통과했다.

## 잔여 위험

- 320px 최소 폭과 200% browser zoom은 별도로 수동 확인하지 않았다. 390px 화면, 세트 navigation의 기존 가로 스크롤 계약, 자동 테스트와 최소 터치 대상 유지로 회귀 위험을 낮췄다.

## 다음 단계 영향

- 기존 최종 결과보고서의 단계 수, 변경 파일, 정량 비교, 수용 기준과 수동 검증 결과를 Stage 5 기준으로 갱신해야 한다.
- PR 게시·merge는 별도 작업지시자 승인 전까지 수행하지 않는다.

## 승인 요청

- 작업지시자의 “최종보고서까지 승인” 지시에 따라 Stage 5 산출물과 검증 결과를 확정하고 최종 결과보고서를 갱신한다.
