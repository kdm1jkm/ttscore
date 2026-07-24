# Task #154 수행계획서

GitHub Issue: [#154](https://github.com/kdm1jkm/ttscore/issues/154)

## 목적

배포 환경에서 `/create` 경기방 생성 경로가 사용자에게 관찰 가능한 대기, 실패, 성공 상태를 올바르게 드러내는지 smoke로 확인한다. 성공 시 생성된 유효 room code로 `/r/[roomCode]`에 진입해 기본 읽기 화면이 열리는지 확인하고, 배포 브라우저에서 테마, 확대, reduced motion 기본 회귀를 OK/MISS로 기록한다.

이번 task는 Task #148에서 남은 Task #120 계열 잠복 위험을 실제 배포 브라우저에서 재검증하는 작업이다. 운영 DB cleanup, 방 생성 UX 전면 재설계, unrelated room model 변경, 운영 secret 원문 문서화는 수행하지 않는다.

## 배경

Task #148 최종 보고서는 Task #120 / PR #130의 `.env` 부재로 인해 실제 Supabase 생성 요청의 pending/error/success 네트워크 흐름, 유효한 `/r/[roomCode]` 연결, 배포 브라우저 테마·확대·reduced motion 확인이 남아 있다고 분류했다. Issue #154는 이 잠복 위험을 production 또는 승인된 배포 환경에서 smoke로 닫기 위해 등록됐다.

현재 `/create`는 `CreateRoomSetup`에서 React `useActionState`의 `pending`으로 제출 버튼 문구를 `경기 만드는 중`으로 바꾸고, `createRoomWithSetupAction`이 Supabase-backed room 생성 실패를 `경기방을 만들지 못했습니다. 잠시 후 다시 시도해 주세요.` 메시지로 반환하며, 성공 시 `/r/${code}`로 redirect한다. 따라서 검증은 브라우저에서 이 세 상태와 redirect 후 room page load를 직접 관찰하는 방식으로 진행한다.

참고 대상은 Issue #154, [`mydocs/report/task_148_report.md`](../report/task_148_report.md), [`docs/deployment.md`](../../docs/deployment.md), [`README.md`](../../README.md), `src/app/create/create-room-setup.tsx`, `src/app/actions/rooms.ts`다.

## 범위

### 포함

- production 또는 작업지시자가 승인한 배포 환경의 `/create` browser smoke
- `/create` 제출 직후 pending 상태 표시 확인
- Supabase-backed 생성 실패 경로에서 사용자에게 보이는 오류 메시지 확인
- 생성 성공 후 `/r/[roomCode]` redirect와 기본 읽기 화면 load 확인
- 배포 브라우저에서 기본 테마 렌더링, 확대 상태, reduced motion 상태의 회귀를 OK/MISS로 정리
- smoke 결과, 실패 원인 분리, 민감값 비노출 여부를 `mydocs/working/`과 최종 보고서에 기록

### 제외

- 방 생성 UX 전면 재설계
- unrelated room model 변경
- destructive DB cleanup 또는 운영 데이터 초기화
- 운영 Supabase secret, 사용자 JWT, access code, room UUID, 전체 URL query, response body 원문 문서화
- 운영 DB schema 변경, SQL Editor/Table Editor 직접 수정, migration 작성 또는 적용
- Realtime 상세 점수 no-refresh smoke. 이 범위는 Issue #153 계열이다.

## 설계 방향

- 이번 task의 1차 산출물은 배포 smoke 결과와 실패 원인 분리 기록이다. 제품 코드 변경은 smoke가 실제 결함을 재현하고 원인을 좁힌 뒤 승인된 구현계획서 범위에서만 수행한다.
- production 환경은 성공/pending 관찰의 우선 대상이다. 실패 상태는 production secret/schema를 훼손하지 않는 방식만 사용하며, 승인된 별도 배포 환경이나 브라우저/네트워크 수준의 비파괴 오류 주입으로 관찰 가능한지 먼저 확정한다.
- 실패 상태가 승인된 환경에서 재현 불가능하면 이를 성공으로 포장하지 않고 MISS와 사유로 기록한 뒤, 필요한 후속 조건을 분리한다.
- 생성된 검증용 합성 방은 destructive DB cleanup 없이 남기는 것을 기본값으로 하며, 보고서에는 식별 가능한 room UUID, access code, 전체 URL을 남기지 않고 축약된 room code 판정만 기록한다.
- 배포 브라우저 회귀는 동일 배포 URL에서 기본 렌더링, 확대/zoom, reduced motion 설정을 바꿔 `/create`와 생성 후 `/r/[roomCode]`의 주요 UI가 접근 가능한지만 smoke한다. 새 디자인 변경이나 광범위 a11y audit로 확장하지 않는다.
- Next.js HTTP 서버를 로컬로 검증해야 할 때는 Issue 번호 기준 port `10000 + 154 = 10154`만 사용한다. 배포 smoke가 주 검증이므로 로컬 서버는 원인 분리 또는 targeted test가 필요할 때만 사용한다.

## 문서 위치 판단

| 파일 | 분류 | 대상 독자 | 선택 위치 | 대안 위치 | 선택 이유 |
|---|---|---|---|---|---|
| `mydocs/plans/task_154.md` | 작업 산출물 | 내부 작업자 | `mydocs/plans/` | `docs/` | Hyper-Waterfall 수행계획서이며 제품 사용자 문서가 아니다. |
| `mydocs/plans/task_154_impl.md` | 작업 산출물 | 내부 작업자 | `mydocs/plans/` | `docs/` | 승인 후 단계별 실행·검증·커밋 계획을 기록하는 내부 산출물이다. |
| `mydocs/working/task_154_stage{N}.md` | 작업 산출물 | 내부 작업자 | `mydocs/working/` | `docs/` | 배포 smoke 단계별 관찰 결과와 민감값 비노출 판정을 남기는 내부 작업 기록이다. |
| `mydocs/report/task_154_report.md` | 작업 산출물 | 내부 작업자 | `mydocs/report/` | `docs/` | Issue #154 수용 기준의 최종 OK/MISS와 잔여 위험을 보고하는 내부 최종 보고서다. |
| 제품/사용자/기여자/외부 통합/API/아키텍처/로드맵 문서 | 해당 없음 | 해당 없음 | 해당 없음 | `docs/` | 이번 task는 배포 smoke와 내부 작업 보고가 목적이며 공식 제품 문서 변경은 계획하지 않는다. |

## 예상 변경 파일

신규:

- `mydocs/plans/task_154.md`
- 승인 후 `mydocs/plans/task_154_impl.md`
- 단계별 완료 후 `mydocs/working/task_154_stage{N}.md`
- 최종 완료 후 `mydocs/report/task_154_report.md`

수정:

- 기본 없음
- smoke에서 실제 제품 결함이 확인되고 작업지시자 승인을 받은 경우에만 관련 `src/` 또는 `tests/` 파일을 구현계획서에서 구체화한다.

이번 task 산출물:

- `mydocs/plans/task_154.md`
- `mydocs/plans/task_154_impl.md`
- `mydocs/working/task_154_stage{N}.md`
- `mydocs/report/task_154_report.md`

## 잠정 단계

- **Stage 1 — 배포 smoke 기준 확정**
  - production 또는 승인된 배포 URL, 현재 배포 commit, 민감값 비노출 기준, `/create` 상태별 관찰 기준을 확정한다.
  - 검증 관점: Task #148 잠복 위험의 세 항목이 각각 어떤 브라우저 관찰로 OK/MISS 처리되는지 고정한다.
- **Stage 2 — `/create` pending/error/success smoke**
  - `/create`에서 참가자 2명 이상을 입력해 제출하고 pending 문구, 실패 메시지 또는 실패 원인, 성공 redirect를 관찰한다.
  - 검증 관점: 성공 시 생성 room code가 `/r/[roomCode]`에 진입 가능한지 확인하고, 실패 상태는 production 훼손 없이 재현 또는 MISS 사유로 분리한다.
- **Stage 3 — 배포 브라우저 접근성 기본 회귀 smoke**
  - 기본 테마 렌더링, 확대/zoom 상태, reduced motion 상태에서 `/create`와 생성 후 방 읽기 화면의 핵심 UI를 확인한다.
  - 검증 관점: 화면 접근 불가, 레이아웃 파손, motion 설정 무시처럼 사용 경로를 막는 회귀를 OK/MISS로 기록한다.
- **Stage 4 — 원인 분리, targeted 검증, 최종 보고**
  - 관찰된 MISS가 있으면 서버 action, Supabase 응답, 배포 환경 설정, 브라우저 조건 중 어디에 속하는지 가능한 범위에서 분리한다.
  - 검증 관점: 필요한 경우 targeted unit/integration test 또는 로컬 `pnpm local:final -- 154` 확인을 수행하고, 최종 보고서에 수용 기준별 결과를 남긴다.

## 검증 계획

### 단계별 검증

- Stage 1
  - `gh issue view 154 --json number,title,state,body`
  - GitHub deployment/status 또는 승인된 배포 환경 정보로 smoke 대상 URL과 commit을 기록한다.
  - 민감값 비노출 기준을 `docs/deployment.md`의 배포 후 검증 규칙과 대조한다.
- Stage 2
  - 배포 브라우저에서 `/create` 제출 직후 버튼 문구 `경기 만드는 중` 관찰
  - 배포 브라우저에서 생성 실패 메시지 `경기방을 만들지 못했습니다. 잠시 후 다시 시도해 주세요.` 또는 실패 재현 불가 사유 관찰
  - 배포 브라우저에서 성공 redirect `/r/[roomCode]`와 기본 읽기 화면 load 관찰
- Stage 3
  - 배포 브라우저 기본 상태에서 `/create`와 `/r/[roomCode]` 핵심 UI 관찰
  - 배포 브라우저 확대 상태에서 동일 핵심 UI 관찰
  - 배포 브라우저 reduced motion 상태에서 동일 핵심 UI와 제출 동작 관찰
- Stage 4
  - 필요 시 `node --env-file-if-exists=.env --test {targeted-test}`
  - 필요 시 `pnpm local:final -- 154` 또는 `pnpm start -p 10154` smoke. 사용 시 port `10154`와 서버 종료 결과를 기록한다.
  - `git diff --check`
  - `git status --short`

### 통합 검증

- `/create` pending 상태가 관찰 가능한 기준으로 기록된다.
- `/create` Supabase-backed error 상태가 관찰되거나, 관찰 불가 원인이 production/배포환경/비파괴 주입 한계로 분리된다.
- `/create` success 후 `/r/[roomCode]` 진입 가능 여부가 기록된다.
- 배포 브라우저 기본 테마, 확대, reduced motion 회귀가 OK/MISS로 정리된다.
- 운영 secret, 사용자 JWT, access code, room UUID, 전체 URL query, response body 원문이 보고서와 커밋에 남지 않는다.
- `git status --short`가 PR 준비 전 빈 출력이다.
- `git diff --check`가 경고 없이 통과한다.

## 리스크

- **실패 상태 재현 한계**: production을 훼손하지 않고 실제 Supabase 실패를 만들 수 없을 수 있다. 이 경우 성공처럼 처리하지 않고 실패 주입 조건 부재를 MISS로 기록하거나 승인된 별도 배포 환경을 요청한다.
- **민감값 노출**: 배포 URL, room code, 네트워크 로그에는 access code나 token이 포함될 수 있다. 보고서에는 상태, HTTP class, 축약 식별자만 남기고 원문을 기록하지 않는다.
- **합성 방 잔존**: destructive DB cleanup은 제외되어 검증용 방이 남을 수 있다. 방 이름을 task 식별 가능한 합성 이름으로 만들고, 삭제가 필요한 경우 별도 승인 없이는 운영 DB를 직접 정리하지 않는다.
- **브라우저 smoke의 비결정성**: 배포 지연, 네트워크 지연, remote 환경 상태에 따라 pending 표시 관찰 시간이 짧을 수 있다. 동영상/trace 대신 버튼 상태와 request 타이밍을 함께 관찰해 근거를 보강한다.
- **범위 확장 위험**: Realtime 상세 점수 수렴, room model 개선, UX 개편은 별도 이슈 범위다. 이번 task는 `/create` 생성 상태와 생성 후 기본 읽기 진입에 한정한다.

## 승인 요청 사항

- 위 범위, 문서 위치 판단, 4단계 잠정 단계로 진행하는 것을 승인해 달라.
- 실패 상태는 production 훼손 없이 승인된 배포 환경 또는 비파괴 오류 주입으로만 확인하고, 재현 불가 시 MISS와 사유로 기록하는 방식을 승인해 달라.
- 승인되면 `mydocs/plans/task_154_impl.md`에서 단계별 산출물, 검증 명령, 커밋 메시지를 구체화한다.
