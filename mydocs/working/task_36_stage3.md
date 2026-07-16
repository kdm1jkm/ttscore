# Task #36 Stage 3 보고서 - 권한별 공유 화면 적용

GitHub Issue: [#36](https://github.com/kdm1jkm/ttscore/issues/36)  
구현계획서: [`task_36_impl.md`](../plans/task_36_impl.md)  
Stage: 3

## 단계 목적

편집용 공유 코드에는 편집·읽기 전용 링크 선택 UI를 제공하고, 읽기 전용 공유 코드에서는 모든 변경 제어를 숨기면서 현황·대진·경기 상세 조회와 실시간 갱신은 유지한다.

## 산출물

| 파일 | 변경 요약 |
|---|---|
| `src/domain/room-types.ts`, `src/server/room-snapshot-projector.ts`, `src/server/room-application-service.ts` | 편집 권한 스냅샷에만 두 공유 URL을 포함하고, 읽기 전용 스냅샷에서는 이를 직렬화하지 않도록 했다. |
| `src/app/r/[roomCode]/room-client.tsx`, `room-page-header.tsx`, `room-status-view.tsx`, `room-share.tsx`, `room-share-qr-modal.tsx` | 편집 권한에서만 공유 패널과 실행 제어를 렌더링하고, 편집·읽기 전용 URL 선택에 따라 복사·QR 코드를 전환하도록 했다. |
| `src/app/r/[roomCode]/room-matches.tsx`, `room-match-table.tsx`, `room-match-row.tsx`, `room-matrix.tsx`, `room-matrix-cell.tsx`, `room-view-sections.tsx` | 읽기 전용 화면에서 점수 수정 UI와 설정 모달을 숨기고, 진행 중 경기의 조회 링크는 `보기`로 유지했다. |
| `src/app/r/[roomCode]/m/[matchIndex]/*` | 일반 점수 입력과 승자 선택 입력에서 읽기 전용 권한을 결과 조회 화면으로 전환했다. |
| `src/app/r/[roomCode]/room-live-{state,store,model}.ts`, `src/app/r/[roomCode]/m/[matchIndex]/use-match-score-sync.ts` | 공유 코드와 무관한 `realtimeKey`로 방·경기 상세의 실시간 구독과 이벤트 필터를 통일했다. |
| `tests/room-access-ui.test.ts`, `tests/room-application-service.test.ts`, `tests/room-live-model.test.ts` | 권한별 공유 UI 경계, 읽기 전용 제어 숨김, 공통 실시간 키, 편집 코드 비노출을 검증했다. |
| `mydocs/orders/20260717.md` | Task #36 상태를 Stage 3 완료, Stage 4 승인 대기로 갱신했다. |

## 본문 변경 정도 / 본문 무손실 여부

코드 변경 단계로 문서 본문 재작성은 없다. 기존 편집 권한의 경기 운영 흐름과 공유 URL 형식은 보존했고, 읽기 전용 스냅샷에는 편집 코드와 두 URL 목록을 포함하지 않는다. `frontend-design` 지침에 따라 기존 조밀한 헤더 시각 체계를 유지하고, 공유 영역 안에 명시적인 두 상태 선택기를 추가했다.

## 검증 결과

실행 명령:

```powershell
node --env-file-if-exists=.env --test tests/room-access-ui.test.ts tests/client-component-boundaries.test.ts tests/room-tabs.test.ts tests/room-match-display.test.ts
git diff --check
pnpm lint
pnpm exec tsc --noEmit
node --env-file-if-exists=.env --test tests/room-application-service.test.ts tests/room-live-model.test.ts
```

결과:

- `room-access-ui`, 클라이언트 컴포넌트 경계, 탭, 대진 표시 테스트 17건이 모두 통과했다.
- 공유 URL 직렬화와 공통 실시간 키 모델 테스트 12건이 모두 통과했다.
- `pnpm lint`, `pnpm exec tsc --noEmit`, `git diff --check`가 모두 통과했다.
- 로컬 `.env`는 없었으나, 해당 단위·경계 테스트는 외부 서비스 없이 실행되어 통과했다.

## 잔여 위험

- 실제 Supabase 환경에서 편집·읽기 전용 링크를 별도 브라우저 세션으로 열어 상호 실시간 갱신과 읽기 전용 직접 변경 요청 거부를 확인하지 않았다. 이는 Stage 4 통합 검증에서 수행한다.
- 두 공유 URL을 제공하려면 Stage 1의 `room_access_codes` 마이그레이션이 적용된 환경이 필요하다.

## 다음 단계 영향

- Stage 4에서 전체 테스트·빌드·프로덕션 의존성 감사와 실제 링크 시나리오를 점검한다.
- 통합 점검에서 회귀가 발견될 때만 최소 범위의 코드·테스트를 보완하고, 최종 보고서와 PR 게시 절차로 진행한다.

## 승인 요청

- Stage 3 산출물과 검증 결과를 승인하면 Stage 4 통합 검증과 최종 결과 정리로 진행한다.
