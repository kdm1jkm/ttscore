# 단계 보고서

GitHub Issue: [#120](https://github.com/kdm1jkm/ttscore/issues/120)  
구현계획서: [`task_120_impl.md`](../plans/task_120_impl.md)  
Stage: 4

## 단계 목적

Stage 1~3에서 정리한 경기방 만들기 화면의 상태 계약, 모바일 우선 레이아웃, 대진 선택 컨트롤을 하나의 실제 흐름으로 검증한다. 참가자 0명부터 6명까지의 입력 흐름과 설정 변경, 대진 순서·셔플 상태, 주요 뷰포트 및 기존 경기방 화면 회귀에 영향을 주는 UI 계약을 확인하고 단계 산출물을 정리한다.

## 산출물

| 파일 | 변경 요약 |
|---|---|
| `mydocs/working/task_120_stage4.md` | Stage 4 통합 검증 결과와 잔여 위험 기록 |

Stage 4에서는 추가 소스 수정 없이 Stage 1~3 구현을 통합 검증했다. 검증 대상은 `src/app/create/page.tsx`, `src/app/create/create-room-setup.tsx`, `src/components/ui/choice-group.tsx`, `src/app/r/[roomCode]/_controls/room-schedule-picker.tsx` 및 관련 UI 계약 테스트다.

## 본문 변경 정도 / 본문 무손실 여부

코드 동작 및 API 변경 없음. Stage 4 단계 보고서만 추가하며, 앞 단계에서 고정한 경기방 설정·참가자 관리·대진 선택 상태 계약은 변경하지 않았다.

## 검증 결과

실행 명령:

```bash
pnpm test
pnpm lint
pnpm build
git diff --check
git status --short
```

결과:

- `pnpm test`: 326개 테스트 통과, 실패 0건, 68개 suite.
- `pnpm lint`: 223개 파일 검사 통과, 수정 사항 없음.
- `pnpm build`: Next.js 16.2.10 Turbopack 컴파일·TypeScript·정적 페이지 6/6 생성 완료.
- `git diff --check`: 공백 오류 없음.
- 검증 전 작업 트리: `local/task120` 기준 변경 사항 없음.
- 브라우저 통합 흐름: `/`에서 `만들기`로 진입하고 `/create` 초기 상태를 확인했다. 참가자 6명을 추가한 뒤 이동 위·아래, 삭제·복원을 수행했으며 5명과 6명 상태에서 대진 선택지가 2개 유지되는 것을 확인했다.
- 대진 상태: 두 번째 대진 순서를 선택해 `aria-pressed="true"` 전환을 확인하고, 셔플 `켜기` 전환 후 draft 상태의 `scheduleVariant: 1`, `shuffleEnabled: true`를 확인했다.
- 반응형 뷰포트: 320, 375, 620, 768, 960, 1280px에서 레이아웃을 확인했다. 960px 이상에서는 경기 설정과 참가자 관리가 같은 행에 정렬되고 대진 설정이 다음 행으로 내려간다. 320px에서는 페이지 본문 폭이 뷰포트 폭을 넘지 않고, 긴 대진 문자열은 의도한 참가자 목록 내부 가로 스크롤 영역에만 남는다.
- 조작 영역: 초기 화면의 주요 버튼 최소 높이 44px을 확인했으며, 참가자 목록의 보조 이동·삭제 버튼은 컴팩트 40px로 유지된다.
- 접근성 계약: 대진 선택 버튼의 `aria-label`, `aria-pressed`, fieldset/legend 구조와 선택·포커스·비활성 상태 계약을 앞 단계 테스트 및 브라우저 상태 확인으로 재검증했다.
- 종료 정리: 브라우저 세션을 종료하고 개발 서버 포트 10120의 리스너 및 시작 프로세스를 확인해 남아 있지 않도록 정리했다.

## 잔여 위험

- 현재 검증 환경에는 `.env`가 없어 실제 Supabase 생성 요청의 pending/error/success 네트워크 흐름과 유효한 `/r/[roomCode]` 데이터 회귀를 외부 서비스와 연결해 재현하지 못했다. 관련 UI 상태 계약과 기존 테스트는 통과했다.
- 브라우저 도구의 DOM 평가 영역이 읽기 전용이고 실제 브라우저 배율 에뮬레이션을 제공하지 않아, `data-theme`/`.dark` 전환 및 200% 확대의 시각 결과는 소스 토큰·반응형 지표·자동화 계약 검증으로 대체했다. 배포 환경에서 실제 테마 전환과 200% 확대를 한 차례 확인할 필요가 있다.

## 다음 단계 영향

- Stage 5에서 최종 보고서 작성, 최종 커밋·PR 게시 및 Issue #120 연결 절차를 진행할 수 있다.
- Stage 5 진입 전 작업지시자의 Stage 4 보고서 승인 필요.

## 승인 요청

- Stage 4 산출물과 검증 결과를 승인하면 최종 보고서·PR 단계로 진행한다.
