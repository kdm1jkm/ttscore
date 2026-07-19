# Task #69 최종 보고서 — 최소 데이터 기반 현재 서버 표시와 서버 교환

GitHub Issue: [#69](https://github.com/kdm1jkm/ttscore/issues/69)

## 작업 요약

- 대상 이슈: #69
- 단계 수: 5
- 작업 목적: 상세점수 세트에 최초 서버 하나만 저장하고, 점수·듀스 규칙으로 현재 서버를 계산해 표시하며, 서버 교환을 실시간으로 공유한다.

## 변경 파일 목록과 영향 범위

| 경로 | 변경 요약 | 영향 범위 |
|---|---|---|
| `src/domain/table-tennis-serve.ts`, `src/domain/room-scoring.ts` | 현재 서버·듀스·최초 서버 반전 pure function과 상세점수 입력 보존 | 도메인 계산, 점수 변경 |
| `src/domain/tournament-types.ts`, `src/domain/room-document.ts`, `src/domain/room-document-codec.ts` | 상세점수에만 `initialServer`를 허용하는 최소 canonical 계약과 기존 row 호환 | NoSQL JSONB 저장·codec |
| `src/server/room-application-service.ts`, `src/server/rooms.ts`, `src/app/actions/room-match-input.ts`, `src/app/actions/rooms.ts` | 0:0 최초 서버 멱등 초기화, CAS 난수 안정성, 서버 교환, 권한·입력 검증 | 저장·Server Action·Realtime |
| `src/app/r/[roomCode]/m/[matchIndex]/` 내 서버 표시·입력·동기화 모듈 | 편집·읽기 전용 현재 서버 표시, 하단 `서브 바꾸기`, 기존 `좌우 교체` 분리 | 상세점수 UI |
| `tests/*.test.ts` 관련 도메인·서비스·codec·실시간·UI 테스트 | 듀스, NoSQL 키 생략, CAS, 권한, UI 노출과 회귀 고정 | 자동 수용 검증 |
| `mydocs/plans/task_69.md`, `mydocs/plans/task_69_impl.md` | 수행계획과 5개 Stage 산출·검증 기준 기록 | 내부 작업 추적 |
| `mydocs/working/task_69_stage{1..5}.md` | 단계별 구현·검증·잔여 위험·승인 근거 기록 | 내부 작업 추적 |
| `mydocs/report/task_69_report.md` | 최종 결과 기록 | 최종 보고 |

## 문서 위치 검증

제품·사용자·기여자·외부 통합·API·아키텍처·로드맵 공식 문서는 변경하지 않았다. 수행계획서가 선택한 내부 작업 산출물 위치와 실제 파일 위치가 일치한다.

| 파일 | 계획된 위치 | 실제 위치 | 결과 | 근거 |
|---|---|---|---|---|
| `task_69.md` | `mydocs/plans/` | `mydocs/plans/task_69.md` | OK | 수행계획서의 문서 위치 판단과 일치 |
| `task_69_impl.md` | `mydocs/plans/` | `mydocs/plans/task_69_impl.md` | OK | 구현계획서·Stage 기준 문서 |
| `task_69_stage{N}.md` | `mydocs/working/` | `mydocs/working/task_69_stage{1..5}.md` | OK | 단계 보고서 템플릿과 일치 |
| `task_69_report.md` | `mydocs/report/` | `mydocs/report/task_69_report.md` | OK | 최종 보고서 템플릿과 일치 |
| 해당 없음 | `mydocs/orders/` | 없음 | OK | 최신 `origin/main`의 Task #106에서 날짜별 오늘할일 파일을 정리했으므로 게시 브랜치에 이전 보드를 되살리지 않았다. 완료 상태는 이 최종 보고서와 PR에 보존한다. |

## 변경 전·후 정량 비교

| 지표 | 변경 전 | 변경 후 |
|---|---:|---:|
| 세트별 서버 영속 필드 | 0 | 상세점수에 `initialServer` 1개 |
| 파생 서버 상태 영속 필드 | 없음 | `currentServer`·교대 횟수·듀스 상태 0개 유지 |
| 듀스 전 서버 교대 | 표시·계산 없음 | 합산 2점마다 |
| 듀스 이후 서버 교대 | 표시·계산 없음 | 매 점수마다 |
| 전체 자동 테스트 | 기존 서버 기능 없음 | 320개 통과, 실패 0개 |
| Biome 검사 | 기존 기준 | 227개 파일, 오류 0개 |

## 검증 결과

| 수용 기준 | 결과 |
|---|---|
| 상세점수 세트에 최초 서버 한 값만 저장하고 파생 서버 상태는 저장하지 않는다. | OK — codec·서비스·저장 JSON 테스트에서 `initialServer`만 허용하고 `currentServer`·교대 횟수·듀스 상태를 저장하지 않음을 확인했다. |
| 세트 점수만 경기와 winner-only 문서에는 서버 관련 키를 완전히 생략한다. | OK — winner-only strict schema·v3 writer·통합 저장 테스트가 통과했다. |
| 현재 서버 계산은 pure function으로 분리되고 일반 구간·듀스를 정확히 처리한다. | OK — 일반 2점 교대, `targetPoints - 1` 듀스 경계, 듀스 이후 1점 교대, 사용자 정의 목표 점수와 입력 불변 테스트가 통과했다. |
| 최초 서버는 서버 경계에서 무작위 지정되고 CAS 재시도에서 재사용된다. | OK — 0:0 멱등 초기화, CAS 난수 안정성, 기존 SOT 보존 테스트가 통과했다. |
| 서버 교환은 저장된 최초 서버만 반전하고 실시간으로 공유된다. | OK — 최소 입력 Server Action, 권한 검증, `match.updated` payload와 실시간 snapshot 회귀가 통과했다. |
| 점수 입력·읽기 전용 화면의 UI가 상세점수에만 표시되고 좌우 교체와 구분된다. | OK — 현재 서버 강조, 크기를 차지하지 않는 `현재 서브` overlay, 하단 `서브 바꾸기`, 읽기 전용 미노출, winner-only 미노출을 소스 회귀 테스트로 확인했다. |
| 기존 문서·점수·순위·핸디캡·실시간 흐름이 회귀하지 않는다. | OK — 기존 v1·v2·v3 codec, 점수 draft, 순위, 핸디캡, 실시간과 권한 테스트가 통과했다. |
| 최종 게시 전 기준 상태가 clean이고 build가 통과한다. | OK — `origin/main` rebase 완료, 전체 테스트 320개, TypeScript, Biome, Next.js 16.2.10 production build, `git diff --check` 통과. |

### 단계별 검증 결과

- Stage 1: [단계 보고서](../working/task_69_stage1.md) — pure serve function과 최소 `initialServer` 계약, v1·v2·v3 codec 호환 검증.
- Stage 2: [단계 보고서](../working/task_69_stage2.md) — CAS 초기화·서버 교환·권한·Server Action·Realtime 검증.
- Stage 3: [단계 보고서](../working/task_69_stage3.md) — 현재 서버 표시·교환 UI·표시 좌우 분리·client boundary 검증.
- Stage 4: [단계 보고서](../working/task_69_stage4.md) — NoSQL 키 생략·통합 회귀·production build 검증.
- Stage 5: [단계 보고서](../working/task_69_stage5.md) — 서버 카드 강조와 하단 조작 bar 재배치, 카드 크기 보존 검증.

## 잔여 위험과 후속 작업

### 잔여 위험

- in-app Browser의 로컬 호스트 연결 불안정으로 모바일·데스크톱 실제 화면, 키보드 포커스와 pending 상태를 끝까지 수동 확인하지 못했다. 관련 자동 UI·접근성 소스 테스트와 production build로 대체했다.
- 운영 Supabase와 다중 브라우저 세션을 이용한 실시간 수동 검증은 수행하지 않았다. 저장·CAS·Realtime 계약은 통합 테스트로 확인했다.

### 후속 작업 후보

- 없음. 다만 운영 배포 전 실제 브라우저에서 상세점수 화면의 서버 overlay와 하단 control bar를 한 번 확인하는 것이 권장된다.

## 작업지시자 승인 요청

- 최종 보고서와 수용 기준 검증 결과를 기준으로 `publish/task69` 게시 및 main 대상 Open PR을 생성한다.
