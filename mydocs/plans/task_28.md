# 수행계획서 — Task #28

GitHub Issue: [#28](https://github.com/kdm1jkm/ttscore/issues/28)

## 목적

하나의 공유 경기방에서 예선과 토너먼트를 연속된 대회 단계로 구성하고, 각 단계의 경기 결과에 따라 진출자와 다음 대진 및 최종 순위를 일관되게 갱신할 수 있게 한다.

기존 단일 풀리그 경기방의 사용 흐름과 저장 데이터를 유지하면서 대회 모드를 추가하고, 참가자와 운영자가 동일한 공유 화면에서 현재 단계, 경기 진행 상태, 진출 결과와 최종 결과를 확인할 수 있게 한다.

## 배경

현재 TTScore의 경기방 aggregate는 참가자, 단일 풀리그 대진, 점수와 순위를 `rooms.data` JSONB 문서 하나에 저장하며 revision 기반 CAS와 private Realtime으로 공유한다. `src/domain/tournament-*`는 풀리그 대진, 점수 검증과 순위 계산을 담당하지만, 여러 단계의 구성, 단계 전환, 진출자 결정과 토너먼트 bracket 진행 상태는 표현하지 않는다.

이 task는 검증된 경기방 저장·접근·Realtime 경계를 재사용하면서 대회 단계 모델을 확장한다. 이슈 #28의 범위에 따라 참가비, 외부 대회 시스템, 시설 예약과 영상 중계는 다루지 않는다.

## 범위

### 포함

- 경기방 생성 시 기존 단일 리그와 예선·토너먼트 대회 방식을 구분하는 기본 설정
- 한 개 이상의 예선 조와 조별 풀리그 대진 구성 및 결과 집계
- 조별 진출 인원, 순위와 동률 규칙에 따른 토너먼트 진출자 결정
- 단일 탈락 토너먼트 bracket 생성, 부전승 처리, 라운드별 승자 진출과 결승 결과 반영
- `설정 -> 예선 -> 토너먼트 -> 완료` 단계 상태와 미완료 경기·잘못된 전환 차단
- 대회 전체 현황, 현재 단계, 진출 상태, 토너먼트 대진과 최종 순위 표시
- 기존 단일 풀리그 경기방 데이터와 URL의 읽기·수정 호환
- 대회 구성·단계·대진·결과 변경의 revision 기반 저장과 Realtime 동기화
- 도메인, 저장 계약, 애플리케이션 서비스, UI와 통합 시나리오 검증

### 제외

- 참가비 결제와 환불
- 협회·외부 대회 시스템 연동
- 경기장 및 테이블 예약
- 라이브 영상 중계
- 복식, 패자부활전, 더블 엘리미네이션과 사용자 정의 bracket
- 예선·토너먼트 외 리그 종류와 복잡한 시드 배정 최적화
- 계정, 조직별 권한과 별도 운영자 관리 기능
- 새 상태 관리, 메시지 브로커 또는 테스트 프레임워크 도입

## 설계 방향

- 별도 대회 백엔드나 저장 테이블을 만들지 않고 기존 경기방 aggregate, 공유 코드, 접근 모드, revision CAS와 private Realtime 경계를 확장한다. 대회 전체 구성과 단계 상태는 한 번의 저장으로 일관성을 보장한다.
- 기존 단일 풀리그 방은 계속 지원한다. 최신 문서 계약에는 경기 방식과 단계별 데이터를 판별 가능한 구조로 추가하고, 기존 저장 문서는 dual-read/single-write 방식으로 최신 구조에 정규화한다.
- 대회 단계는 명시적인 상태 기계로 관리한다. 예선의 필수 경기가 완료되지 않았거나 진출자 수가 bracket 조건을 만족하지 않으면 토너먼트 전환을 거부하며, 완료된 이전 단계의 구성과 결과는 임의로 다시 쓰지 않는다.
- 예선은 조별 풀리그를 기본 단위로 삼고 기존 순위 계산 규칙을 재사용한다. 진출자 선정과 토너먼트 시드는 동일 입력에 항상 같은 결과를 내는 순수 도메인 함수로 구현하며, 정확한 동률 우선순위와 조 간 시드 배치 규칙은 구현계획서에서 고정한다.
- 토너먼트는 단일 탈락 방식으로 제한한다. 안정 ID를 가진 라운드·대진·슬롯을 저장하고, 승자가 확정될 때 다음 라운드 슬롯을 도메인 전이로 채운다. 부전승은 경기 결과를 위조하지 않고 별도 진출 상태로 표현한다.
- 기존 세트 점수, 경기 상태와 결과 검증 구조를 재사용하되, 단계·조·bracket 위치를 식별하는 필드와 전환 불변조건을 추가한다. 배열 위치나 참가자 이름을 식별자로 사용하지 않는다.
- 서버 mutation은 입력 검증 후 애플리케이션 서비스에서 전환 규칙을 적용하고, 저장 성공 뒤 확정된 revision과 typed change만 발행한다. 읽기 전용 링크는 대회 설정·전환·점수 변경을 계속 차단한다.
- 화면은 기존 `/r/[roomCode]` 라우트에 공존 배치한다. 설정, 예선 현황과 토너먼트 bracket을 단계에 맞게 보여 주며, 모바일에서도 현재 경기와 진출 상태를 먼저 파악할 수 있도록 구성한다.
- 새 런타임 의존성은 추가하지 않고 현재 Next.js, React, Zod와 Node test 기반을 사용한다. 구현 전에는 `node_modules/next/dist/docs/`의 관련 App Router, Server Action과 데이터 보안 문서를 확인한다.

## 문서 위치 판단

대회 aggregate와 단계 상태가 프로젝트의 장기 아키텍처 계약을 바꾸므로 기존 공식 문서 루트의 `docs/architecture.md`를 갱신한다. 이 task의 계획, 단계별 결과와 최종 결과는 Hyper-Waterfall 작업 산출물이므로 `mydocs/`의 정해진 폴더에 둔다. 별도 사용자 가이드나 API 문서는 이번 범위에서 만들지 않는다.

| 파일 | 분류 | 대상 독자 | 선택 위치 | 대안 위치 | 선택 이유 |
|---|---|---|---|---|---|
| `docs/architecture.md` | 공식 아키텍처 문서 | 기여자·에이전트 | `docs/architecture.md` | `mydocs/tech/` | 기존 aggregate·저장·의존 경계의 공식 진실 원천을 같은 위치에서 갱신해야 한다. |
| `mydocs/plans/task_28*.md` 및 단계·최종 보고서 | 작업 산출물 | 작업지시자·내부 작업자 | `mydocs/`의 표준 산출물 폴더 | `docs/` | 승인 근거와 수행 기록은 제품 공식 문서가 아니라 task 작업 기억이다. |

## 예상 변경 파일

신규:

- `src/domain/competition-types.ts`
- `src/domain/competition-qualification.ts`
- `src/domain/competition-knockout.ts`
- `src/domain/competition-transitions.ts`
- `src/app/r/[roomCode]/room-competition-setup.tsx`
- `src/app/r/[roomCode]/room-qualification-view.tsx`
- `src/app/r/[roomCode]/room-knockout-view.tsx`
- `tests/competition-document.test.ts`
- `tests/competition-qualification.test.ts`
- `tests/competition-knockout.test.ts`
- `tests/competition-transitions.test.ts`
- `tests/room-competition-ui.test.ts`

수정:

- `src/domain/room-types.ts`
- `src/domain/room-document.ts`
- `src/domain/room-events.ts`
- `src/domain/room-model.ts`
- `src/domain/tournament-standings.ts`
- `src/server/room-snapshot-projector.ts`
- `src/server/room-application-service.ts`
- `src/app/actions/room-form.ts`
- `src/app/actions/room-action-mutators.ts`
- `src/app/actions/rooms.ts`
- `src/app/new-room-form.tsx`
- `src/app/r/[roomCode]/room-client.tsx`
- `src/app/r/[roomCode]/room-view-sections.tsx`
- `src/app/r/[roomCode]/room-tabs.ts`
- `tests/room-document.test.ts`
- `tests/room-events.test.ts`
- `tests/room-application-service.test.ts`
- `tests/room-realtime-mutations.test.ts`
- `docs/architecture.md`

구현계획서 작성 과정에서 책임별 파일 분할을 확정하며, 기존 경계를 유지하는 범위에서 파일 수를 줄이거나 테스트 파일을 재배치할 수 있다. Supabase 테이블과 RPC 계약 변경 필요성이 확인되면 `supabase/schema.sql`과 로컬 통합 검증을 해당 단계에 명시하고 별도로 보고한다.

이번 task 산출물:

- `mydocs/orders/20260717.md`
- `mydocs/plans/task_28.md`
- `mydocs/plans/task_28_impl.md`
- `mydocs/working/task_28_stage{N}.md`
- `mydocs/report/task_28_report.md`

## 잠정 단계

- **Stage 1 — 대회 aggregate와 저장 계약 확장**
  - 기존 단일 리그 호환을 포함한 대회·단계·조·bracket 타입, 런타임 검증과 최신 문서 정규화
  - 잘못된 문서와 상태 조합 거부, 기존 문서 호환 검증
- **Stage 2 — 예선 집계와 토너먼트 전이 규칙 구현**
  - 예선 대진·순위·진출자 결정, 시드 배치, 부전승과 라운드별 승자 전진 순수 도메인 규칙
  - 동률, 미완료 경기, 비정상 전환과 최종 순위 검증
- **Stage 3 — 서버 mutation·저장·Realtime 통합**
  - 생성 설정, 단계 시작·전환, 경기 결과 반영과 typed Realtime change의 애플리케이션 서비스 연결
  - CAS 충돌, 읽기 전용 접근, 중복·순서 역전 이벤트와 복구 검증
- **Stage 4 — 대회 화면과 통합 흐름 완성**
  - 대회 설정, 예선 현황, 토너먼트 bracket, 단계 전환 제어와 전체·최종 결과 UI
  - 반응형 화면, 접근성, 생성부터 완료까지의 통합 시나리오와 아키텍처 문서 갱신

## 검증 계획

### 단계별 검증

- Stage 1
  - `node --env-file-if-exists=.env --test tests/competition-document.test.ts tests/room-document.test.ts`
  - 기존 단일 리그 fixture와 신규 대회 문서의 dual-read/single-write 호환 확인
- Stage 2
  - `node --env-file-if-exists=.env --test tests/competition-qualification.test.ts tests/competition-knockout.test.ts tests/competition-transitions.test.ts`
  - 예선 동률, 진출 인원 경계, 부전승, 라운드 승자 전진과 미완료 경기 차단 확인
- Stage 3
  - `node --env-file-if-exists=.env --test tests/room-application-service.test.ts tests/room-events.test.ts tests/room-realtime-mutations.test.ts`
  - `node --env-file-if-exists=.env --test tests/architecture-boundaries.test.ts tests/client-component-boundaries.test.ts`
- Stage 4
  - `node --env-file-if-exists=.env --test tests/room-competition-ui.test.ts`
  - 로컬 브라우저에서 대회 생성, 예선 결과 입력, 진출 확정, 토너먼트 각 라운드 진행과 최종 결과 확인
  - 편집 링크와 읽기 전용 링크를 동시에 열어 단계·대진·결과의 Realtime 동기화 확인

### 통합 검증

- 하나의 대회에 예선과 토너먼트를 구성하고 예선 결과에서 토너먼트 진출자를 결정할 수 있다.
- 토너먼트 각 라운드 결과에 따라 다음 대진과 최종 순위가 정확히 갱신된다.
- 참가자와 운영자가 현재 단계, 남은 경기, 진출 상태와 최종 결과를 확인할 수 있다.
- 미완료 경기와 잘못된 단계 전환이 서버와 UI 양쪽에서 차단된다.
- 기존 단일 풀리그 경기방을 조회하고 수정해도 동작과 결과가 유지된다.
- `pnpm lint`
- `pnpm test`
- `pnpm build`
- `pnpm verify`
- 저장·Realtime 스키마가 변경된 경우 `pnpm supabase:verify`
- `git status --short`가 PR 준비 전 빈 출력이다.
- `git diff --check`가 경고 없이 통과한다.

## 리스크

- **기존 데이터 호환**: 단계 구조 추가가 현재 v1·v2 문서 읽기를 깨뜨릴 수 있다. 명시적 최신 schema와 변환 fixture로 이전 문서를 계속 읽고 최초 실제 mutation에서만 최신 형식으로 저장한다.
- **진출 규칙의 모호성**: 동률과 조 간 시드 배치가 정해지지 않으면 결과가 사용자 기대와 달라질 수 있다. 구현계획서에서 우선순위, 추첨 여부와 안정 tie-break를 고정하고 테스트 예시를 승인받는다.
- **단계 전환 원자성**: 예선 완료와 bracket 생성이 분리되면 중복 대진이나 잘못된 진출자가 생길 수 있다. 하나의 도메인 전이와 CAS 저장으로 처리하고 재시도·동시 요청을 검증한다.
- **Realtime 이벤트 확대**: 새 단계 change가 누락되거나 순서가 뒤집히면 화면 일부만 갱신될 수 있다. 판별 가능한 event, revision 공백 감지와 DB snapshot 복구 경로를 유지한다.
- **UI 정보 밀도**: 조별 순위와 bracket을 한 화면에 무리하게 표시하면 모바일 사용성이 나빠질 수 있다. 단계 중심 탐색과 요약 우선 배치로 나누고 실제 좁은 화면에서 검증한다.
- **작업 범위 크기**: 저장 계약, 도메인, 서버와 UI가 함께 바뀌므로 단계 경계를 엄격히 유지하고 각 단계 보고·승인 뒤 다음 단계로 진행한다.

## 승인 요청 사항

- 기존 경기방 aggregate와 공유·저장·Realtime 경계를 확장하고, 기존 단일 리그 방을 호환하는 방향
- 예선은 조별 풀리그, 본선은 단일 탈락 토너먼트로 제한하며 복잡한 대회 형식은 제외하는 범위
- `설정 -> 예선 -> 토너먼트 -> 완료` 상태 전환과 미완료 경기 차단을 서버 도메인 규칙으로 강제하는 방향
- 대회 구조를 최신 RoomDocument 계약에 포함하고 dual-read/single-write 호환을 적용하는 방향
- 잠정 4개 Stage와 `docs/architecture.md` 공식 문서 갱신 위치

승인되면 `task_28_impl.md`에서 단계별 산출물, 세부 진출·시드 규칙, 검증 명령과 커밋 메시지를 구체화한다.
