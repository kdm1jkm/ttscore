# Task #50 Stage 1 완료 보고서 — 공통 UI와 홈 화면 정돈

GitHub Issue: [#50](https://github.com/kdm1jkm/ttscore/issues/50)
구현계획서: [`task_50_impl.md`](../plans/task_50_impl.md)
Stage: 1

## 단계 목적

공통 버튼·입력의 시각적 복잡성을 줄이고, 홈의 브랜드 설명과 경기방 생성 폼을 하나의 짧은 읽기 흐름으로 정돈하는 단계다. 기존 서버 액션과 폼 데이터 계약은 유지하면서 모바일·태블릿·데스크톱에서 생성이라는 단일 목적이 명확하게 보이도록 했다.

## 산출물

| 파일 | 변경 요약 |
|---|---|
| `src/app/page.tsx` | 두 열 또는 넓게 분리되던 홈을 최대 720px 단일 열로 정돈하고, 제목·설명·생성 순서의 정보 위계를 고정했다. |
| `src/app/new-room-form.tsx` | 얇은 primary 구분선, 간결한 제목·설명, 선택 입력 안내, 일관된 pending 문구와 `aria-live` 오류 알림을 적용했다. |
| `src/components/ui/button.tsx` | 기본·outline 그림자와 눌림 이동을 제거하고, 전환을 색상으로 제한했으며 기본 높이와 포커스 링을 정돈했다. |
| `src/components/ui/input.tsx` | 평면 panel 배경, 절제된 굵기와 2px 포커스·오류 링으로 입력 상태를 단순화했다. |
| `mydocs/working/task_50_stage1.md` | Stage 1 변경·검증·잔여 위험과 Stage 2 전달 사항을 기록했다. |

## 본문 변경 정도 / 본문 무손실 여부

코드 작업이므로 문서 본문 무손실 여부는 해당하지 않는다. 경기방 생성 Server Action, 입력 필드 이름 `name`, 폼 제출 방식, 오류 상태 데이터 구조는 변경하지 않았다. 홈의 설명 문구는 유지했고, 화면 문구는 동작에 맞게 `경기방 만들기`, `방 만드는 중`으로 일관되게 정돈했다.

## 검증 결과

실행 명령:

```powershell
node --env-file-if-exists=.env --test tests/room-form.test.ts tests/client-component-boundaries.test.ts
pnpm lint
git diff --check
```

결과:

- OK — `room-form.test.ts`, `client-component-boundaries.test.ts`의 5개 테스트가 모두 통과했다.
- OK — `pnpm lint`가 198개 파일을 검사하고 오류나 수정 없이 통과했다.
- OK — `git diff --check`가 경고 없이 통과했다.
- 참고 — 테스트 실행 시 `.env`가 없다는 안내가 있었으나 해당 테스트는 환경값 없이 정상 실행됐고 실패·skip이 없었다.

수동 검증:

- OK — Next.js 16.2.10 개발 서버에서 `/` 응답 200과 변경 후 재컴파일을 확인했다.
- OK — 320×800에서 문서와 viewport의 가로 폭이 모두 320px이고, 콘텐츠 폭 300px·제출 버튼 높이 44px로 겹침이나 가로 넘침이 없었다.
- OK — 768×900과 1280×900에서 홈 콘텐츠가 최대 720px 단일 열로 가운데 정렬되고, 기존 태블릿의 과도한 상하 분리가 제거됐다.
- OK — 입력 포커스에 primary 테두리와 2px 링이 표시되고, DOM에서 textbox와 제출 버튼의 접근 가능한 이름을 확인했다.
- OK — 브라우저 콘솔의 error·warning 로그가 없었고, 검증 후 임시 viewport를 복원하고 로컬 개발 서버를 종료했다.

## 잔여 위험

- 공통 버튼 기본 높이가 36px에서 40px로 바뀌어 경기방 헤더와 밀집 제어에 영향이 있을 수 있다. Stage 2에서 실제 경기방 화면의 줄바꿈·높이·터치 영역을 확인하고 필요한 사용처만 크기 변형으로 조정한다.
- 공통 입력의 panel 배경과 포커스 링이 경기방 설정 폼에도 적용된다. Stage 2에서 disabled·숫자 입력·좁은 표 내부 입력을 함께 확인한다.
- 프로덕션 빌드는 구현계획에 따라 Stage 3 통합 검증에서 실행한다. Stage 1에서는 개발 서버 컴파일과 관련 자동 테스트로 컴포넌트 경계를 검증했다.

## 다음 단계 영향

- Stage 2는 Stage 1의 평면 버튼·입력과 1px 구분선 기준을 경기방 헤더·탭·설정·참가자·현황표에 적용한다.
- 공통 컴포넌트에 추가 변형을 만들기 전에 현재 `default`, `outline`, `ghost`, `sm`, `icon-sm` 사용처로 해결 가능한지 우선 확인한다.
- 편집·읽기 전용 권한 분기와 공유 링크 동작은 최신 `main`의 구현을 그대로 유지하고, 시각적 배치만 변경한다.

## 승인 요청

- Stage 1 산출물과 검증 결과를 승인하면 Stage 2 경기방 운영 화면 정돈으로 진행한다.
