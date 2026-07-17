# Task #36 최종 결과 보고서 - 경기방 편집용·읽기 전용 공유 코드 분리

GitHub Issue: [#36](https://github.com/kdm1jkm/ttscore/issues/36)

## 작업 요약

- 대상 이슈: #36
- 단계 수: 4
- 작업 목적: 하나의 공유 코드를 편집용·읽기 전용 코드로 분리하고, 읽기 전용 링크는 서버와 화면 양쪽에서 변경을 차단한다.

## 변경 파일 목록과 영향 범위

| 경로 | 변경 요약 | 영향 범위 |
|---|---|---|
| `supabase/schema.sql`, `src/domain/room-access.ts`, `src/domain/room-types.ts` | 접근 코드 저장 모델, 편집·읽기 전용 권한, 공통 실시간 키를 정의했다. | 데이터 스키마와 방 접근 계약 |
| `src/server/room-application-service.ts`, `src/server/room-document-store.ts`, `src/server/room-mutation-publisher.ts`, `src/app/actions/rooms.ts` | 모든 변경 경로가 편집 권한을 먼저 검증하고, 두 공유 코드를 재검증하며 공통 실시간 키로 발행하도록 했다. | 서버 변경 권한, 저장, 재검증, Realtime |
| `src/app/r/[roomCode]/**` | 편집 링크에만 두 공유 URL 선택·복사·QR UI와 변경 제어를 보이고, 읽기 전용 링크에서는 현황·대진·경기 상세 조회만 제공한다. | 경기방·경기 상세 사용자 경험 |
| `tests/room-access*.test.ts`, `tests/room-write-access.test.ts`, `tests/room-live-model.test.ts` | 코드 비노출, 읽기 전용 직접 변경 거부, UI 경계, 공통 실시간 키를 회귀 테스트로 고정했다. | 권한·실시간 회귀 방지 |
| `mydocs/plans/task_36*.md`, `mydocs/working/task_36_stage*.md`, `mydocs/orders/20260717.md` | 수행·구현 계획, 단계별 완료 근거, 작업 상태를 기록했다. | 하이퍼-워터폴 추적성 |

## 문서 위치 검증

제품·사용자·기여자·외부 통합·API·아키텍처·로드맵 문서는 생성하거나 수정하지 않았다. 추가 문서는 작업 절차 산출물이므로 `mydocs/plans/`, `mydocs/working/`, `mydocs/report/`, `mydocs/orders/`의 기존 위치 정책을 따른다.

| 파일 | 계획된 위치 | 실제 위치 | 결과 | 근거 |
|---|---|---|---|---|
| 제품 문서 | 해당 없음 | 해당 없음 | OK | 수행계획서 범위가 공유 권한 구현·검증이며 제품 문서를 추가하지 않았다. |
| `task_36_stage1.md`~`task_36_stage4.md` | `mydocs/working/` | `mydocs/working/` | OK | 구현계획서와 단계 보고서 규칙에 일치한다. |
| `task_36_report.md` | `mydocs/report/` | `mydocs/report/` | OK | 최종 보고서 템플릿과 문서 구조 규칙에 일치한다. |

## 변경 전·후 정량 비교

| 지표 | 변경 전 | 변경 후 |
|---|---|---|
| 공유 링크 권한 | 단일 공유 코드 | 편집·읽기 전용 코드 2개 |
| 서버 변경 권한 경계 | 공유 코드 해석 후 별도 권한 구분 없음 | 모든 방·점수 변경 경로에서 `edit` 권한 선검증 |
| 통합 자동 테스트 | Task #36 전용 권한 검증 없음 | `origin/main` rebase 후 전체 181건 통과, 권한·UI·실시간 회귀 포함 |

## 검증 결과

| 수용 기준 | 결과 |
|---|---|
| 방 생성 시 편집·읽기 전용 코드가 서로 다르게 발급된다. | OK — 접근 코드 저장 모델과 충돌 재시도 테스트가 통과했다. |
| 편집 링크에서만 두 공유 URL을 선택해 복사·QR 코드로 제공한다. | OK — 편집 스냅샷의 URL 직렬화와 UI 경계 테스트가 통과했다. |
| 읽기 전용 링크에서 변경 UI가 보이지 않고, 직접 서버 변경 요청도 거부된다. | OK — UI 경계와 모든 변경 서비스의 직접 호출 거부 테스트가 통과했다. |
| 두 링크가 동일 방의 변경을 실시간으로 수신한다. | OK — 공통 `realtimeKey` 발행·구독 모델 테스트가 통과했다. |
| 읽기 전용 스냅샷과 오류 응답이 편집 코드를 노출하지 않는다. | OK — 스냅샷 직렬화·쓰기 권한 테스트가 통과했다. |
| 코드 품질·빌드·의존성 보안 검증이 통과한다. | OK — rebase 후 린트, 전체 181개 테스트, 프로덕션 빌드, `pnpm audit --prod`를 통과했다. |
| 별도 브라우저 세션의 실제 Supabase 링크 시나리오를 확인한다. | MISS — 이 환경에서 Docker 로컬 포트 바인딩이 Windows 소켓 권한 오류로 실패했다. |

### 단계별 검증 결과

- Stage 1: [`task_36_stage1.md`](../working/task_36_stage1.md) — 접근 코드 모델·생성·스냅샷 직렬화 테스트를 통과했다.
- Stage 2: [`task_36_stage2.md`](../working/task_36_stage2.md) — 읽기 전용 직접 변경 거부와 편집 권한 회귀 테스트를 통과했다.
- Stage 3: [`task_36_stage3.md`](../working/task_36_stage3.md) — 권한별 UI·공유 선택·공통 실시간 구독 테스트를 통과했다.
- Stage 4: [`task_36_stage4.md`](../working/task_36_stage4.md) — `origin/main` rebase 후 전체 181개 테스트, 린트, 빌드, 의존성 감사를 통과했고 로컬 수동 검증 한계를 기록했다.

## 잔여 위험과 후속 작업

### 잔여 위험

- 실제 Supabase가 연결된 환경의 별도 브라우저 세션에서 편집 링크의 변경이 읽기 전용 링크에 즉시 반영되는지와, 읽기 전용 직접 변경 요청 거부를 확인하지 못했다. 기본·대체 포트 모두 Windows 소켓 권한 오류가 발생했고, 생성한 컨테이너·네트워크·`.env.local`은 정리했다.
- 배포 전 대상 Supabase에 `room_access_codes` 스키마를 적용해야 한다. 기존 데이터 마이그레이션은 이슈 범위에서 제외됐다.

### 후속 작업 후보

- 포트 바인딩이 허용된 환경에서 편집·읽기 전용 링크를 새 브라우저 세션으로 열어 실시간 갱신과 직접 변경 거부를 수동 확인한다.
- 운영 환경에 기존 경기방 데이터가 있다면, 읽기 전용 코드 발급·마이그레이션 범위를 별도 이슈로 결정한다.

## 작업지시자 승인 요청

- Stage 4의 수동 검증 한계를 수용하는 작업지시자 승인을 받아 본 최종 보고서를 작성했다. 이제 `publish/task36` 원격 브랜치 게시 및 `main` 대상 Open PR 생성을 진행한다.
