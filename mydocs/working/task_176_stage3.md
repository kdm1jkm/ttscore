# Task #176 Stage 3 보고서 — 모바일 현황 복귀 회귀 검증 완료

GitHub Issue: [#176](https://github.com/kdm1jkm/ttscore/issues/176)
구현계획서: [`task_176_impl.md`](../plans/task_176_impl.md)
Stage: 3

## 단계 목적

Stage 2의 최소 CSS 수정과 회귀 테스트를 전체 lint·test·production build로 검증하고, 대표 모바일 portrait·breakpoint·landscape에서 직접 진입·세부 입력 복귀·새로고침의 document width, Shell gutter, matrix 내부 scroll 계약을 통합 확인한다. production `local:final` 흐름의 앱 기동과 정리 상태도 확인한다.

## 산출물

| 파일 | 변경 요약 |
|---|---|
| `mydocs/working/task_176_stage3.md` | 전체 자동 검증, viewport별 geometry, production smoke와 검증 한계를 기록했다. |

Stage 3에서 제품 소스와 테스트는 추가 수정하지 않았다. Stage 2의 `src/app/globals.css`, `tests/ui/room-mobile-layout.test.ts`가 최종 구현 산출물이다.

## 본문 변경 정도 / 본문 무손실 여부

코드 변경이 없는 통합 검증 단계다. 기존 UI·도메인·점수 저장·Realtime·navigation 계약은 전체 테스트와 detailed/winner-only 브라우저 경로로 확인했다.

## 검증 결과

### 자동 검증

실행 명령:

```bash
pnpm lint
pnpm test
pnpm build
git diff --check
```

결과:

- OK — `pnpm lint`: 304 files checked, 오류 없음
- OK — `pnpm test`: 494 tests, 83 suites, 494 pass, 0 fail
- OK — 신규 `ui / room mobile layout`: 3 tests 모두 통과
- OK — `pnpm build`: Next.js 16.2.10 production compile·TypeScript·page data·6개 static page 생성 완료
- OK — dynamic room routes `/r/[roomCode]`, `/r/[roomCode]/[tab]`, `/r/[roomCode]/m/[matchIndex]` build 완료
- OK — `git diff --check`: 경고 없음

### 개발 서버 브라우저 통합 검증

고정 포트 `10176`, 5명 풀리그 detailed 경기방에서 실제 matrix 링크 진입과 내부 `돌아가기`를 사용했다.

| viewport | document client/scroll | 직접 진입·복귀·새로고침 | Shell·matrix gutter |
|---|---|---|---|
| 320×700 | 305 / 305 | `scrollX=0` 동일 | left 10, right 294.8 동일 |
| 375×812 | 375 / 375 | 동일 | left 10, right 365.2 동일 |
| 390×844 | 390 / 390 | 동일 | left 10, right 380.4 동일 |
| 620×844 | 605 / 605 | 동일 | left 16, right 588.8 동일 |
| 621×844 | 606 / 606 | 동일 | left 16, right 590.4 동일 |
| 667×375 landscape | 652 / 652 | 동일 | left 16, right 636 동일 |
| 768×1024 | 753 / 753 | 동일 | left 16, right 736.8 동일 |

추가 확인:

- 320px에서 document 가로 scroll을 시도해도 `scrollX=0`을 유지했다.
- 320px matrix wrapper는 `clientWidth=283`, `scrollWidth=404`, `scrollLeft=120.8`로 내부 가로 scroll을 유지하면서 document는 움직이지 않았다.
- 390px detailed와 winner-only 세부 입력의 내부 `돌아가기` 모두 현황 Shell과 matrix wrapper gutter를 유지했다.
- 640px 화면을 200% 확대했을 때와 같은 320 CSS pixel content 조건을 320×700 viewport로 검증했다. 별도 브라우저 UI zoom 조작은 수행하지 않았다.
- keyboard focus·table semantics·sticky 선수 열의 소스 계약은 변경하지 않았고 관련 전체 UI 테스트가 통과했다.

### production `local:final` 검증

실행:

```bash
pnpm local:final -- 176
```

확인 결과:

- OK — production build 단계 성공
- OK — `ttscore-local-final-176` 격리 Supabase 기동
- OK — `pnpm start -p 10176` 앱 HTTP 200 응답
- OK — production 앱에서 5인 detailed 경기방 생성과 현황 route 진입 성공
- LIMIT — 7개 viewport의 production geometry를 한 브라우저 작업으로 반복하던 중 브라우저 제어 세션 시간 제한으로 수치 출력이 보존되지 않았다. 같은 소스의 개발 서버에서는 위 7개 viewport 전체 수치를 확보했고 production build·runtime smoke는 별도로 통과했다.
- OK — 시간 제한 후 남은 production 앱 PID `42116`을 확인해 종료
- OK — 포트 `10176` LISTENING 없음
- OK — `ttscore-local-final-176` 컨테이너와 network 없음

## 잔여 위험

- production runtime에서 7개 viewport 전체 geometry 출력은 브라우저 도구 시간 제한으로 보존하지 못했다. 개발 runtime의 동일 경로 실측, production build·HTTP·경기방 생성 smoke, 정적 계약 테스트를 결합해 수용 기준을 확인했다.
- 실제 모바일 Safari/Chrome 기기별 scrollbar·visual viewport 차이는 자동화 환경에서 직접 측정하지 않았다. 수정은 특정 browser 보정이 아니라 root document overflow 원인을 제거하므로 브라우저별 우회 코드는 없다.

## 다음 단계 영향

- 구현계획서의 Stage 1~3이 모두 완료됐다.
- 최종보고서에는 수정 전 15.2px document overflow와 수정 후 0px, 자동 테스트 494/494, production 검증 한계를 함께 기록한다.
- 제품 소스 추가 수정 없이 최종 통합 검증과 보고서 작성으로 진행한다.
- PR 게시·push·merge는 작업지시자의 별도 명시 승인을 받기 전 수행하지 않는다.

## 승인 요청

- 작업지시자가 2026-07-27 최종보고서까지 연속 진행을 승인했다.
- Stage 3 자동·수동 검증 결과와 명시한 production 브라우저 검증 한계를 기준으로 최종보고서 작성으로 진행한다.
