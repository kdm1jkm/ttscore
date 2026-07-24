# Task #153 최종 보고서

GitHub Issue: [#153](https://github.com/kdm1jkm/ttscore/issues/153)

## 작업 요약

- 대상 이슈: #153
- 단계 수: 4
- 작업 목적: 운영 `https://ttscore.kro.kr` 두 브라우저 Realtime smoke MISS 재현 여부를 비밀값 없이 재확인하고, Supabase/배포 설정 확인 가능 경계와 smoke 최종 OK/MISS를 분리 기록한다.

Task #153의 최신 운영 smoke 결과는 상세 점수 OK, `세트 점수만` MISS다. Task #140의 상세 점수 MISS는 현재 같은 사용자 경로에서 재현되지 않았지만, `세트 점수만`은 저장과 새로고침 후 영속 상태가 성공하고 열린 조회 화면 no-refresh 갱신이 실패하는 경계로 다시 분리됐다. 이번 task에서 제품 코드, Supabase migration, 운영 SQL, 공식 운영 문서는 변경하지 않았다.

## 변경 파일 목록과 영향 범위

| 경로 | 변경 요약 | 영향 범위 |
|---|---|---|
| `mydocs/plans/task_153.md` | 수행계획서 작성 | Task #153 범위, 문서 위치 판단, 수용 기준 고정 |
| `mydocs/plans/task_153_impl.md` | 구현계획서 작성 | Stage 1~4 실행 순서, 검증 명령, 커밋 기준 고정 |
| `mydocs/working/task_153_stage1.md` | 이전 MISS 근거와 접근 가능한 운영 설정 표면 확인 기록 | Supabase/배포 설정 확인 가능·불가 경계 기록 |
| `mydocs/working/task_153_stage2.md` | 운영 상세 점수와 `세트 점수만` 두 브라우저 smoke 결과 기록 및 상세 점수 false negative 정정 | 운영 smoke 증거 기록 |
| `mydocs/working/task_153_stage3.md` | 상세 점수 MISS 판정 경계 분리와 코드/설정 변경 없음 결정 기록 | 실패 경계·보정 필요 여부 기록 |
| `mydocs/report/task_153_report.md` | 최종 OK/MISS, 잔여 위험, PR 전 승인 요청 기록 | 장기 보관용 최종 산출물 |

## 문서 위치 검증

| 파일 | 계획된 위치 | 실제 위치 | 결과 | 근거 |
|---|---|---|---|---|
| `mydocs/plans/task_153.md` | `mydocs/plans/` | `mydocs/plans/task_153.md` | OK | 수행계획서의 문서 위치 판단과 일치 |
| `mydocs/plans/task_153_impl.md` | `mydocs/plans/` | `mydocs/plans/task_153_impl.md` | OK | 구현계획서 위치와 일치 |
| `mydocs/working/task_153_stage{N}.md` | `mydocs/working/` | `mydocs/working/task_153_stage1.md` ~ `task_153_stage3.md` | OK | Stage 보고서 표준 위치와 일치 |
| `mydocs/report/task_153_report.md` | `mydocs/report/` | `mydocs/report/task_153_report.md` | OK | 최종 보고서 표준 위치와 일치 |
| `docs/deployment.md` | 조건부 수정 | 변경 없음 | OK | 운영 절차 오류나 누락이 확인되지 않아 공식 문서 변경 조건이 발생하지 않음 |

## 변경 전·후 정량 비교

| 지표 | 변경 전 | 변경 후 |
|---|---|---|
| 제품 코드 변경 파일 | 0 | 0 |
| Supabase migration/SQL 변경 파일 | 0 | 0 |
| 공식 운영 문서 변경 파일 | 0 | 0 |
| Task 산출물 문서 | 0 | 6 |
| 로컬 Next.js 서버 사용 | 없음 | 없음 |
| 운영 합성 smoke 방 | 없음 | 생성됨, 식별값 비기록 |

## 검증 결과

| 수용 기준 | 결과 |
|---|---|
| smoke 결과가 OK/MISS로 기록된다. | OK — 상세 점수 최종 OK, `세트 점수만` 최종 MISS로 기록했다. |
| MISS면 실패 경계가 분리된다. | OK — `세트 점수만` MISS는 저장/refresh persistence OK, no-refresh delivery MISS로 분리했다. 상세 점수의 중간 MISS는 narrow text matching false negative로 분리했다. |
| 저장 성공과 Realtime delivery 실패가 별도 판정으로 남는다. | OK — 각 smoke에서 no-refresh delivery와 refresh persistence를 분리했다. 상세 점수는 저장/영속 OK 및 no-refresh delivery OK, `세트 점수만`은 저장/영속 OK 및 no-refresh delivery MISS다. |
| 운영 secret, JWT, access code, room UUID, project ref, 전체 URL query, response body 원문이 산출물에 남지 않는다. | OK — 문서에는 sanitized 상태, 상대 경로, 분류 결과만 남겼다. |
| 코드/설정 변경이 있을 경우 관련 테스트와 운영 smoke 재실행이 변경 효과를 확인한다. | OK — 코드/설정 변경이 없어 `pnpm lint`, `pnpm build`, 관련 테스트는 구현계획서 기준으로 생략했다. 운영 smoke는 Stage 2와 Stage 4에서 재실행했다. |
| `git diff --check`가 경고 없이 통과한다. | OK — Stage 1, Stage 2, Stage 3, Stage 4에서 통과했다. |
| `git status --short`가 PR 준비 전 빈 출력이다. | OK — Stage 4 최종 점검에서 `staged 0, unstaged 0, untracked 0` 확인. |

### 단계별 검증 결과

- Stage 1: [`mydocs/working/task_153_stage1.md`](../working/task_153_stage1.md) — 저장소 Auth/Realtime/env 계약 OK, GitHub production migration secret/gate OK, 운영 앱 공개 접근 OK, Supabase Dashboard와 Vercel runtime env 실제값 확인은 BLOCKED.
- Stage 2: [`mydocs/working/task_153_stage2.md`](../working/task_153_stage2.md) — 운영 상세 점수 OK, `세트 점수만` OK. 첫 상세 점수 MISS 판정은 narrow text matching false negative로 정정.
- Stage 3: [`mydocs/working/task_153_stage3.md`](../working/task_153_stage3.md) — 상세 점수 저장, no-refresh delivery, refresh persistence, client 적용 모두 OK. 코드/설정 보정 없음.
- Stage 4: 운영 상세 점수 두 브라우저 smoke OK. 운영 `세트 점수만`은 PR merge 직전 `origin/main` 병합 후 재검증에서 저장/refresh persistence OK, no-refresh delivery MISS로 재분류했다. `git diff --check`, `git status --short --branch`, `git log --oneline origin/main..HEAD` 확인 완료.

### Stage 4 최종 smoke 요약

| 시나리오 | 저장/영속 | no-refresh delivery | 결과 | 비고 |
|---|---|---|---|---|
| 상세 점수 | OK | OK | OK | 편집 세션 점수 추가 후 열린 읽기 전용 match 화면과 새로고침 후 화면이 같은 점수 표시 |
| `세트 점수만` | OK | MISS | MISS | 승자 선택 후 같은 읽기 전용 match 화면은 no-refresh로 바뀌지 않았고, 새로고침 뒤 승자 상태가 표시됨 |

Teardown:

- Browser tab `finalSmoke`와 PR merge 직전 재검증 tab `postMergeSmoke` 종료 완료.
- 각 viewer browser context는 smoke script 안에서 `viewer.close()`와 `context.close()`를 실행했다.
- QR decode용 임시 파일 `tmp_jsqr_for_browser.min.js`는 최종 커밋 전 삭제 대상이며 저장소에 stage하지 않는다.
- 로컬 Next.js 서버와 port `10153`은 사용하지 않았다.

## 잔여 위험과 후속 작업

### 잔여 위험

- Supabase Dashboard Auth/Realtime 실제 설정과 Vercel production runtime env/secret 실제값은 이 세션 권한으로 직접 확인하지 못했다. Stage 1에서 BLOCKED로 남겼다.
- GitHub production migration secret 존재는 확인했지만 앱 runtime `SUPABASE_SECRET_KEY` 값이나 Vercel 배포 반영 여부를 증명하지 않는다.
- Task #140 당시 MISS와 현재 상세 점수 OK 사이의 원인은 단정하지 않는다. 가능한 원인은 기존 배포 갱신, 운영 설정 보정, 일시 장애, 또는 당시 smoke 판정 차이다.
- `세트 점수만` no-refresh MISS는 현재 운영에서 재분류됐다. 저장은 성공하므로 DB persistence 장애가 아니라 Realtime delivery 또는 client 적용 경계다.
- 운영 합성 smoke 방이 남을 수 있다. 식별값은 문서화하지 않았다.

### 후속 작업 후보

- Supabase Dashboard/Vercel 권한이 준비되면 Anonymous Auth, private/public Realtime, `room:%` Broadcast receive-only policy, production runtime env/secret 적용 상태를 원문 secret 없이 재확인.
- 운영 smoke 자동화가 정식 스크립트로 필요하면 QR 추출과 viewer subscription ready 대기를 명시한 별도 task로 구현.

## 작업지시자 승인 요청

- 최종 보고서와 수용 기준 검증 결과를 승인하면 PR 게시 절차로 진행한다.
