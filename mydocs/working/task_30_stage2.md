# Task #30 Stage 2 완료 보고서 - 임시 토글과 경기 시작 연결

GitHub Issue: [#30](https://github.com/kdm1jkm/ttscore/issues/30)
구현계획서: [`task_30_impl.md`](../plans/task_30_impl.md)
Stage: 2

## 단계 목적

설정 패널의 클라이언트 임시 토글을 `경기 시작` Server Action으로 안전하게 전달하고, 기존 수동 `순서 섞기` 조작 경로를 제거한다. 토글 선택은 방 데이터에 저장하지 않으며, 대진 생성 요청에만 반영한다.

## 산출물

| 파일 | 변경 요약 |
|---|---|
| `src/app/actions/room-form.ts` | `shuffleEnabled`가 정확히 `on`일 때만 `true`를 반환하는 화이트리스트 파서를 추가했다. |
| `src/app/actions/rooms.ts` | `경기 시작` 액션에서 검증된 셔플 값을 Stage 1의 대진 생성 서비스에 전달하고, 수동 셔플 액션을 제거했다. |
| `src/server/rooms.ts` | 수동 셔플 서버 래퍼를 제거했다. |
| `src/server/room-application-service.ts` | 더 이상 노출되지 않는 수동 참가자 재정렬 메서드를 제거하고, Stage 1의 요청 단위 셔플만 남겼다. |
| `src/app/r/[roomCode]/room-controls.tsx` | 기본값 `끔`의 키보드 조작 가능한 참가자 셔플 선택지와 임시 선택·잠김 안내를 추가했다. |
| `src/app/r/[roomCode]/room-run-controls.tsx` | 셔플을 켠 경우에만 시작 폼에 숨은 `shuffleEnabled=on` 값을 포함하도록 했다. |
| `src/app/r/[roomCode]/room-participants-control.tsx` | 기존 `순서 섞기` 버튼과 관련 import를 제거했다. |
| `tests/room-form.test.ts` | 허용값·누락값·예상 밖 값에 대한 셔플 폼 파서를 검증했다. |
| `mydocs/working/task_30_stage2.md` | Stage 2 구현·검증·잔여 위험을 기록했다. |
| `mydocs/orders/20260716.md` | Stage 2 완료 및 Stage 3 승인 대기 상태로 갱신했다. |

## 본문 변경 정도 / 본문 무손실 여부

방 문서 스키마, 스냅샷, Supabase 데이터, 기존 대진과 참가자 목록의 표시 순서는 변경하지 않았다. `RoomControlPanel`의 React 상태는 컴포넌트가 유지되는 동안만 남고, 새로고침·재접속 시 기본값 `끔`으로 초기화된다.

## 검증 결과

실행 명령:

```powershell
node --env-file-if-exists=.env --test tests/room-form.test.ts tests/room-application-service.test.ts
pnpm lint
git diff --check
```

결과:

- OK — 대상 테스트 11개가 모두 통과했다. 셔플 값은 `on`일 때만 활성화되고, 누락·`true` 같은 예상 밖 값은 비활성으로 처리됨을 확인했다.
- OK — 기존 셔플 켬·끔과 CAS 재시도 테스트를 포함한 대진 생성 서비스 테스트가 통과했다.
- OK — `pnpm lint`가 193개 파일을 검사해 오류 없이 통과했다.
- OK — `git diff --check`가 경고 없이 통과했다.
- OK — 설치된 Next.js 16 Forms·Server Actions 가이드를 확인했다. Server Action은 신뢰할 수 없는 POST 진입점이라는 기준에 따라 `FormData` 값을 명시적으로 화이트리스트 검증했으며, 새 비밀값·DB 쿼리·영구 저장 경로를 추가하지 않았다.

## 잔여 위험

- 키보드 조작, 토글의 현재 선택 표시, 대진 생성 후 잠김 안내는 Stage 3의 브라우저 수동 검증에서 확인해야 한다.
- 로컬 Supabase 환경이 준비되지 않은 경우 실제 방 생성·대진 생성 흐름은 Stage 3 보고서에 검증 한계로 기록해야 한다.

## 다음 단계 영향

- Stage 3은 전체 lint·테스트·프로덕션 빌드를 실행하고, 가능한 환경에서 토글 켬·끔의 실제 대진 배치와 새로고침 후 초기화를 확인한다.
- 수동 검증에서 범위 내 결함이 발견되면 Stage 3 안에서 수정·재검증하고 보고서에 결과를 남긴다.

## 승인 요청

- Stage 2 산출물과 검증 결과를 승인하면 Stage 3의 수용 기준·통합 검증으로 진행한다.
