# Task #78 최종 결과보고서 — 공유 링크의 현재 접속 origin 적용

GitHub Issue: [#78](https://github.com/kdm1jkm/ttscore/issues/78)

## 작업 요약

- 대상 이슈: #78
- 단계 수: 3
- 작업 목적: 복사 링크와 QR 코드가 서버가 추정한 프로토콜이 아니라 사용자가 현재 접속한 브라우저 origin을 사용하도록 수정

## 변경 파일 목록과 영향 범위

| 경로 | 변경 요약 | 영향 범위 |
|---|---|---|
| `src/lib/room-share-url.ts` | 공유 URL의 path·query·hash를 보존하고 입력 origin으로 origin을 교체하는 순수 함수 추가 | 브라우저 공유 URL 조립 |
| `src/app/r/[roomCode]/_room/room-share.tsx` | 복사·QR 버튼 이벤트에서 `window.location.origin`을 읽고 공통 함수로 최종 URL 생성 | 편집용·읽기 전용 공유 UI |
| `tests/room-share-url.test.ts` | HTTP·HTTPS·포트 및 URL 구성요소 보존 단위 테스트 추가 | URL 규칙 회귀 검증 |
| `tests/room-access-ui.test.ts` | 복사·QR 공통 함수 사용과 이벤트 시점 origin 접근 계약 추가 | 공유 UI 구조 회귀 검증 |
| `mydocs/plans/task_78.md` | 수행계획서 | 작업 추적 |
| `mydocs/plans/task_78_impl.md` | 3개 Stage 구현계획서 | 작업 추적 |
| `mydocs/working/task_78_stage{1,2,3}.md` | 단계별 구현·검증 보고서 | 작업 추적 |
| `mydocs/orders/20260718.md` | #78 완료 상태 반영 | 작업 보드 |

서버의 `requestOriginFromHeaders`, 서버 metadata용 URL, QR 모달과 QR 라이브러리는 변경하지 않았다.

## 문서 위치 검증

제품 문서는 수정하지 않았다. 수행계획서의 판단대로 구현·검증 문서는 기존 `mydocs/plans/`, `mydocs/working/`, `mydocs/report/` 위치에 기록했다.

| 파일 | 계획된 위치 | 실제 위치 | 결과 | 근거 |
|---|---|---|---|---|
| 공식 제품 문서 | 해당 없음 | 해당 없음 | OK | 사용자 조작법과 외부 계약은 바뀌지 않고 공유 URL 내부 동작만 수정 |
| 수행·구현 계획서 | `mydocs/plans/` | `mydocs/plans/` | OK | 승인된 계획 문서와 실제 Stage 범위 일치 |
| 단계·최종 보고서 | `mydocs/working/`, `mydocs/report/` | 동일 | OK | 중앙 템플릿과 저장소 문서 구조 준수 |

## 변경 전·후 정량 비교

| 지표 | 변경 전 | 변경 후 |
|---|---|---|
| 브라우저 공유 origin 결정 | 서버가 생성한 URL의 origin을 그대로 사용 | 복사·QR 이벤트 시점의 `window.location.origin`으로 교체 |
| 공통 URL 조립 규칙 | 없음 | `roomShareUrlAtOrigin` 1개 함수로 통일 |
| URL 규칙 단위 테스트 | 없음 | 3개 추가 |
| 전체 자동 테스트 | 기준 동작 | 271개 통과 |

## 검증 결과

| 수용 기준 | 결과 |
|---|---|
| HTTP 현재 접속 origin이 공유 URL에 반영됨 | OK — `http://localhost:3000` 및 포트 테스트와 이벤트 시점 `window.location.origin` 적용 |
| HTTPS 현재 접속 origin이 공유 URL에 반영됨 | OK — HTTPS origin 교체 단위 테스트 통과 |
| 복사와 QR이 같은 origin·접근 코드를 사용함 | OK — 두 이벤트가 공통 함수를 호출하고 동일한 완성 URL을 QR 모달에 전달 |
| path·query·hash와 접근 코드가 보존됨 | OK — 절대·상대 URL, path·query·hash 테스트 통과 |
| SSR·hydration 안전성 유지 | OK — 렌더·state 초기화에서 `window`를 읽지 않고 production build 통과 |
| 서버 origin·metadata와 QR 생성 정책 유지 | OK — 관련 서버·QR 모달 파일 diff 없음 |
| 저장소 전체 회귀 없음 | OK — `pnpm lint`, `pnpm test`(271개), `pnpm build` 통과 |

### 단계별 검증 결과

- [Stage 1](../working/task_78_stage1.md) ([`cf3077c`](https://github.com/kdm1jkm/ttscore/commit/cf3077c2c3cd73b03edbf6fae702c899a2a90be9)): 순수 URL 함수와 3개 단위 테스트, lint 통과
- [Stage 2](../working/task_78_stage2.md) ([`87d5512`](https://github.com/kdm1jkm/ttscore/commit/87d55127242bf7cfbd87976b2d1f3627deb3dc18)): 복사·QR 통합과 관련 테스트 6개, lint 통과
- [Stage 3](../working/task_78_stage3.md) ([`ca44f80`](https://github.com/kdm1jkm/ttscore/commit/ca44f80d8c2bdbbe9770bc7e12f5e0ca75297265)): 전체 검증 통과; 최신 main rebase 후 271개 테스트, lint, production build 재검증 통과

## 잔여 위험과 후속 작업

### 잔여 위험

- 실제 배포 프록시를 거친 HTTP·HTTPS 브라우저 수동 시나리오는 실행하지 않았다. 자동 테스트와 production build로 구현 계약과 번들 경계는 검증했다.
- 테스트 실행 시 `.env not found. Continuing without it.` 안내가 있었으나 환경파일 없이 전체 테스트가 성공했다. production build는 `.env.local` 환경에서 성공했다.

### 후속 작업 후보

- 없음

## 작업지시자 승인 요청

- 최종 결과보고서와 수용 기준 검증 결과를 승인하면 `publish/task78` 게시 및 `main` 대상 Open PR 생성 절차로 진행한다.
