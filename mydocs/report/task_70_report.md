# 최종 보고서

GitHub Issue: [#70](https://github.com/kdm1jkm/ttscore/issues/70)

## 작업 요약

- 대상 이슈: #70
- 단계 수: 3
- 작업 목적: 동명이인을 UUID로 구분하고 선택적 소속 정보를 참가자 생성·저장·실시간·UI 전반에 연결한다.

## 변경 파일 목록과 영향 범위

| 경로 | 변경 요약 | 영향 범위 |
|---|---|---|
| `src/domain/room-document.ts`, `src/domain/room-types.ts`, `src/domain/room-document-codec.ts` | 선택적 `affiliation` 계약, 동명이인 허용, UUID 중복 검증과 v3 round-trip을 반영했다. | 도메인·저장 codec |
| `src/domain/room-rules.ts`, `src/domain/room-messages.ts` | 소속 입력 정규화와 40자 제한을 추가하고 동명이인 거부 메시지를 제거했다. | 서버 입력 규칙 |
| `src/app/actions/room-form.ts`, `src/app/actions/rooms.ts`, `src/server/rooms.ts`, `src/server/room-application-service.ts` | 소속을 Server Action에서 application service까지 전달하고, 기존 rate limit·권한·CAS 경계를 유지했다. | 참가자 생성 서버 경계 |
| `src/server/room-snapshot-projector.ts`, `src/app/r/[roomCode]/_live/room-live-model.ts` 관련 테스트 | snapshot과 realtime member-added 경로에서 소속을 보존했다. | 실시간 참가자 상태 |
| `src/app/r/[roomCode]/_controls/room-add-member-form.tsx`, `room-participants-control.tsx` | 선택적 소속 입력과 이름 아래 보조 표시를 추가하고 반응형 grid를 조정했다. | 참가자 관리 UI |
| `docs/architecture.md` | UUIDv7 안정 식별자와 선택적 `affiliation` metadata 계약을 기록했다. | 공식 아키텍처 문서 |
| `tests/` 및 `mydocs/working/task_70_stage{1,2,3}.md` | 단계별 회귀 테스트와 구현·검증 보고서를 추가했다. | 품질 검증·작업 기록 |

## 문서 위치 검증

| 파일 | 계획된 위치 | 실제 위치 | 결과 | 근거 |
|---|---|---|---|---|
| 공식 식별·JSONB 계약 문서 | `docs/architecture.md` | `docs/architecture.md` | OK | 구현계획서의 문서 위치 판단과 실제 Stage 3 변경이 일치한다. |
| 단계 보고서 | `mydocs/working/` | `mydocs/working/task_70_stage{1,2,3}.md` | OK | 각 Stage 보고서가 중앙 템플릿 기준으로 커밋되었다. |
| 최종 보고서 | `mydocs/report/` | `mydocs/report/task_70_report.md` | OK | 최종 보고서 템플릿의 지정 위치와 일치한다. |

## 변경 전·후 정량 비교

| 지표 | 변경 전 | 변경 후 |
|---|---|---|
| 참가자 이름 중복 | 도메인·서비스에서 거부 | 서로 다른 UUID면 허용 |
| 참가자 식별 | 기존 UUIDv7 | UUIDv7 유지, 공개 번호 추가 없음 |
| `affiliation` 저장 | 없음 | v3 JSONB `members[]` 선택 필드 |
| 저장 schemaVersion·SQL metadata column | v3·기존 5개 column | 변경 없음 |
| 전체 테스트 | 기존 기준 | 최종 재-rebase 후 274건 통과 |

## 검증 결과

| 수용 기준 | 결과 |
|---|---|
| 같은 이름의 참가자를 추가해도 UUID와 snapshot identity가 분리된다. | OK — application service와 realtime mutation 테스트에서 서로 다른 UUID, 이동·부수 변경·삭제 격리를 확인했다. |
| 소속 미입력·공백·제어문자·40자 초과·정상 입력을 처리한다. | OK — 입력 parser와 service 테스트에서 빈 값 생략, 정규화, 40자 절단을 확인했다. |
| 최초 snapshot과 `member.added` realtime 결과에 같은 소속이 전달된다. | OK — snapshot projector, event, live reducer 테스트를 통과했다. |
| 기존 rate limit·권한·CAS·unknown field 보존 경계를 유지한다. | OK — 기존 application service·realtime 회귀 테스트와 전체 테스트를 통과했다. |
| UI에서 소속 없이 제출 가능하고 소속이 있을 때만 보조 표시한다. | OK — 선택 input, `organization` autocomplete, 성공 후 초기화, 조건부 보조 텍스트를 구현하고 production build를 통과했다. |
| 공식 문서가 실제 schema·codec과 일치한다. | OK — `docs/architecture.md`에 UUID 식별·선택적 소속·schemaVersion 불변 경계를 반영했다. |

### 단계별 검증 결과

- Stage 1: [단계 보고서](../working/task_70_stage1.md) — 도메인·codec 테스트 15건, lint, TypeScript, Biome 통과.
- Stage 2: [단계 보고서](../working/task_70_stage2.md) — 지정 테스트 28건, lint, TypeScript, Biome 통과.
- Stage 3: [단계 보고서](../working/task_70_stage3.md) — 전체 테스트 266건, lint, production build, diff 검사 통과.
- 최종 재-rebase 후 통합 검증 — 전체 테스트 274건, lint, production build, diff 검사 통과.

## 잔여 위험과 후속 작업

### 잔여 위험

- 실제 브라우저의 다양한 viewport에서 참가자 입력 grid와 표를 사람이 확인하는 인수 테스트는 배포 전 수행해야 한다.

### 후속 작업 후보

- 없음. 브라우저 인수 테스트에서 문제가 발견되면 별도 이슈로 등록한다.

## 작업지시자 승인 요청

- 최종 보고서와 수용 기준 검증 결과를 승인하면 PR 게시 절차로 진행한다.
