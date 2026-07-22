# Task #137 최종 결과보고서

GitHub Issue: [#137](https://github.com/kdm1jkm/ttscore/issues/137)

## 작업 요약

- 대상 이슈: #137
- 단계 수: 3
- 작업 목적: 진행 중 상세 점수 경기의 읽기 전용 큰 점수판이 현재 활성 세트 포인트를 표시하도록 복구한다.

## 변경 파일 목록과 영향 범위

| 경로 | 변경 요약 | 영향 범위 |
|---|---|---|
| `src/app/r/[roomCode]/m/[matchIndex]/match-input-client.tsx` | 진행 중 read-only 조회일 때 `readOnlyScoreboardScore`를 `MatchReadOnlyScreen`에 전달한다. 완료 상태와 final match는 `undefined`를 전달해 기존 세트 승수 fallback을 유지한다. | 상세 점수 경기 입력/조회 화면의 큰 점수 표시 연결 |
| `tests/domain/match/match-read-only-model.test.ts` | 현재 활성 세트 point와 세트 승수 fallback이 다른 의미임을 값 기반 테스트로 고정했다. | read-only score 모델 계약 |
| `tests/ui/room-access-ui.test.ts` | 진행 중 read-only 분기가 active point score를 전달하고 scoreboardActive 분기와 같은 계약을 쓰는지 source-level 테스트를 추가했다. | 접근 모드별 렌더링 연결 회귀 방지 |
| `mydocs/plans/task_137.md` | 수행계획서 작성 | 작업 산출물 |
| `mydocs/plans/task_137_impl.md` | 구현계획서와 Stage 분할 작성·보정 | 작업 산출물 |
| `mydocs/working/task_137_stage1.md` | Stage 1 구현·검증 보고 | 작업 산출물 |
| `mydocs/working/task_137_stage2.md` | Stage 2 로컬 스모크 보고 | 작업 산출물 |
| `mydocs/working/task_137_stage3.md` | Stage 3 통합 검증 보고 | 작업 산출물 |
| `mydocs/report/task_137_report.md` | 최종 결과보고서 | 작업 산출물 |

## 문서 위치 검증

제품/사용자/기여자/외부 통합/API/아키텍처/로드맵 문서는 생성, 이동, 수정하지 않았다. 작업 산출물은 수행계획서의 문서 위치 판단대로 `mydocs/` 아래에만 작성했다.

| 파일 | 계획된 위치 | 실제 위치 | 결과 | 근거 |
|---|---|---|---|---|
| `mydocs/plans/task_137.md` | `mydocs/plans/` | `mydocs/plans/task_137.md` | OK | 수행계획서 |
| `mydocs/plans/task_137_impl.md` | `mydocs/plans/` | `mydocs/plans/task_137_impl.md` | OK | 구현계획서 |
| `mydocs/working/task_137_stage{N}.md` | `mydocs/working/` | `mydocs/working/task_137_stage1.md`~`stage3.md` | OK | 단계 보고서 |
| `mydocs/report/task_137_report.md` | `mydocs/report/` | `mydocs/report/task_137_report.md` | OK | 최종 결과보고서 |
| 해당 없음 | 공식 제품 문서 변경 없음 | 해당 없음 | OK | diff 기준 공식 문서 변경 없음 |

## 변경 전·후 정량 비교

| 지표 | 변경 전 | 변경 후 |
|---|---|---|
| read-only 진행 큰 점수 표시 | 현재 point `1:0` 저장 후 fallback 세트 승수 `0:0` 표시 | 진행 중 view에 `scoreboardScore`를 전달해 큰 점수 `1:0` 표시 |
| 관련 targeted 테스트 | 기존 모델/UI 테스트에 read-only 진행 연결 회귀 없음 | targeted Node 테스트 12개 통과, 새 모델 테스트 1개와 UI 연결 테스트 1개 추가 |
| 전체 테스트 | 기존 전체 테스트 | `corepack pnpm test` 345개 통과, 실패 0 |
| diff 통계 | 기준 `origin/main` | 7개 파일, +485/-0 |

## 검증 결과

| 수용 기준 | 결과 |
|---|---|
| 진행 중 상세 점수 경기에서 읽기 전용 큰 점수가 현재 활성 세트 포인트를 표시한다. | OK — dev 브라우저 read-only `/m/1`에서 `Alice 1 : Bob 0`, 세트 탭 `1세트 현재 1:0` 확인. production SSR도 같은 내용 반환. |
| 현재 포인트가 `1:0`이면 세트 탭과 읽기 전용 큰 점수에서 각각 의도한 위치에 `1:0`이 표시된다. | OK — Stage 2 dev 브라우저와 production SSR에서 세트 탭 `1:0`, 큰 점수 `1:0` 확인. |
| 편집 점수판과 읽기 전용 점수판의 현재 포인트가 일치한다. | OK — edit 점수판 `Alice 1 : Bob 0`, view 점수판 `Alice 1 : Bob 0` 확인. |
| 세트 탭은 세트별 저장 상태를 계속 표시한다. | OK — Stage 2에서 세트 탭 `1세트 현재 1:0`, 2·3세트 `-:-` 유지 확인. |
| 완료 경기에서는 승인된 최종 세트 결과 표시가 유지된다. | OK — `readOnlyScoreboardScore`를 완료 상태와 final match에는 전달하지 않도록 조건화했고, UI source-level 테스트가 final fallback 보존을 확인한다. |
| 선수 좌우 교환과 활성 세트 변경 시 값과 방향이 올바르다. | OK — `scoreboardPointScore` swapped 값 기반 테스트가 `1:0` → `0:1` 방향을 확인한다. 활성 세트 값은 `sets[activeSetIndex]` 계약을 유지한다. |
| 새로고침과 Realtime authoritative snapshot 이후에도 같은 결과가 표시된다. | 부분 OK — 새로고침 후 영속 snapshot에서 edit/view `1:0` 확인. Local Supabase `supabase:verify`는 receive-only Realtime을 통과했지만, direct Broadcast publisher `CHANNEL_ERROR`가 관측돼 브라우저 간 새로고침 없는 Realtime 확인은 검증 한계로 분리한다. |
| 접근 모드와 경기 상태별 렌더링 연결을 검증하는 자동 테스트가 추가된다. | OK — `tests/ui/room-access-ui.test.ts`에 read-only 진행 연결 테스트 추가. |
| `pnpm lint` | OK — `corepack pnpm lint` 통과, 230개 파일 확인. |
| `pnpm test` | OK — `corepack pnpm test` 통과, 345개 테스트 실패 0. |
| `pnpm build` | OK — `corepack pnpm build` 통과. |
| `git diff --check` | OK — Stage 1~2 실행 시 출력 없음. 최종 커밋 직전 재실행 대상. |

### 단계별 검증 결과

- Stage 1: [Stage 1 보고서](../working/task_137_stage1.md) — targeted Node 테스트 12개 통과, `corepack pnpm lint` 통과, `git diff --check` 통과.
- Stage 2: [Stage 2 보고서](../working/task_137_stage2.md) — local Supabase, dev 브라우저, production SSR 확인. production Chromium hydration/CSP 위험은 검증 한계로 기록.
- Stage 3: [Stage 3 보고서](../working/task_137_stage3.md) — `corepack pnpm test` 345개 통과, `corepack pnpm build` 통과.

## 잔여 위험과 후속 작업

### 잔여 위험

- production JavaScript 활성 Chromium에서 dynamic route가 `This page couldn’t load`를 표시했고 콘솔에 CSP inline style 차단이 관측됐다. 본 task는 CSP를 변경하지 않았고, production SSR과 dev 브라우저에서 점수 연결은 확인했다. 별도 CSP/hydration 이슈로 분리하는 것이 안전하다.
- 운영 `https://ttscore.kro.kr`의 새로고침 없는 Realtime 확인은 #136 복구와 운영 접근 가능성에 종속된다. 본 task에서는 새로고침 후 영속 snapshot 기준 렌더링 결함을 복구했다.
- 기본 `pnpm` 9.15.3은 이 저장소에서 `packages field missing or empty`로 실패한다. 검증은 `packageManager`에 맞춰 `corepack pnpm` 11.7.0으로 실행했다.

### 후속 작업 후보

- production CSP/hydration 오류를 별도 이슈로 등록해 `style-src` nonce 정책과 Next.js 16 production client hydration을 검증한다.
- #136 복구 후 운영 두 브라우저에서 Realtime authoritative snapshot으로 view 큰 점수 `1:0` 수렴을 재확인한다.

## 작업지시자 승인 요청

- 최종 보고서와 수용 기준 검증 결과를 정리했다.
- 작업지시자가 "PR 직전까지 승인"을 명시했으므로 이 커밋 후 clean 상태를 확인하고 PR 게시 직전에서 멈춘다.
