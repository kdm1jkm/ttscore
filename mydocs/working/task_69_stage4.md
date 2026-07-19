# Task #69 Stage 4 완료 보고서 — 서버 기능 통합 검증과 회귀 보완

GitHub Issue: [#69](https://github.com/kdm1jkm/ttscore/issues/69)
구현계획서: [`task_69_impl.md`](../plans/task_69_impl.md)
Stage: 4

## 단계 목적

상세점수 경기의 최초 서버 SOT, 현재 서버 계산, 서버 교환, 듀스, 세트 전환과 실시간 저장 흐름을 전체 회귀 기준으로 확인했다. 세트 점수만 경기에는 `initialServer`를 포함한 서버 관련 키가 저장되지 않는지와 기존 문서 호환 codec·서비스 경계를 함께 검증했다.

## 산출물

| 파일 | 변경 요약 |
|---|---|
| `mydocs/working/task_69_stage4.md` | Stage 4 통합·호환 검증 결과와 수동 검증 한계 기록 |
| `mydocs/orders/20260718.md` | Stage 4 완료보고 후 origin/main rebase·최종 검증 대기 상태 반영 |

Stage 4 수용 기준을 충족하는 별도 소스 수정은 필요하지 않았다. Stage 1~3에서 추가한 순수 함수, 서비스 mutation, codec, UI와 기존 회귀 테스트가 계획한 검증 범위를 모두 통과했다.

## 본문 변경 정도 / 본문 무손실 여부

코드 변경 없음. 기존 점수 저장·실시간·승자 전용 동작은 보존되었고, Stage 4 검증을 위해 생성한 `.env.local`, 로컬 Supabase 컨테이너·네트워크와 앱 프로세스는 검증 후 정리했다.

## 검증 결과

### 자동 검증

실행 명령:

```bash
node --env-file-if-exists=.env --test tests/*.test.ts
& .\\node_modules\\.bin\\biome.cmd check
& .\\node_modules\\.bin\\next.cmd build
git diff --check
git status --short
```

결과:

- OK — 전체 테스트 278건 통과, 실패 0건.
- OK — Biome 211개 파일 검사, 수정 사항 없음.
- OK — Next.js 16.2.10 production build, TypeScript, 정적 페이지 생성 통과.
- OK — `git diff --check` 통과 및 검증 후 작업 트리 clean.
- `pnpm test`, `pnpm lint`, `pnpm build` 래퍼는 이 환경에서 출력 없이 제한 시간을 초과했다. 동일 package script가 호출하는 Node test runner, Biome, Next build 바이너리를 직접 실행해 실제 결과를 확인했다.

### 기능·호환 수용 기준

- OK — 상세점수의 세트별 `initialServer` 한 값만 저장하고 `currentServer`, 교대 횟수, 듀스 상태는 저장하지 않는다.
- OK — 서버 초기화가 CAS 충돌 뒤 동일 난수 선택을 재사용하며, 서버 교환이 점수와 분리된 최초 서버 값만 반전한다.
- OK — 일반 구간 2점 단위와 듀스 이후 1점 단위 서버 교대가 순수 함수와 표시 모델 테스트에서 통과했다.
- OK — 점수 수정·감소·0점 baseline 보존, 핸디캡 시작점수, 세트 전환 및 실시간 draft 반영 회귀가 통과했다.
- OK — winner-only 경기와 세트 점수만 문서에는 `initialServer` 및 동등한 서버 키가 저장되지 않는다.
- OK — 기존 v1·v2 문서와 서버 키가 없는 상세점수 v3 row를 읽고, 다음 유효 쓰기에서 canonical 상세점수 형태로 처리한다.

### 직접 실행·수동 화면 확인

- OK — 로컬 Supabase를 task 69 전용 Compose 프로젝트로 기동하고 production 앱을 `10069` 포트에 올린 뒤 루트 HTTP 응답 200을 확인했다.
- OK — 브라우저에서 방 생성, 상세점수 선택, 경기 방식 선택 화면과 새 경기방 URL 이동을 확인했다.
- 제한 — in-app Browser가 같은 호스트 요청을 이후 간헐적으로 `ERR_CONNECTION_REFUSED`로 전환해 참가자 추가 이후의 `서브` 표시, `서브 교환`, 세트 전환과 세트 점수만 화면 직접 조작은 완료하지 못했다. 호스트 HTTP smoke와 278건 자동 통합 검증으로 대체했고, 이 수동 화면 한계는 다음 최종 검토에서 확인할 항목으로 남긴다.

## 잔여 위험

- in-app Browser의 로컬 호스트 연결 불안정으로 실제 브라우저에서 모바일·데스크톱 레이아웃, 키보드 포커스, pending·오류 상태를 끝까지 직접 확인하지 못했다.
- 운영 Supabase나 다중 브라우저 세션을 사용한 실시간 검증은 수행하지 않았다. 기존 `match.updated` mutation·snapshot·event 회귀 테스트로 계약을 확인했다.

## 다음 단계 영향

- Stage 4 커밋 후 작업지시자가 요청한 `origin/main` fetch/rebase를 수행한다.
- rebase 충돌이 발생하면 `mydocs/orders/20260718.md`의 최신 main 행을 보존하면서 #69 진행 상태를 다시 반영한다.
- rebase 뒤 전체 테스트·lint·build·diff·clean 상태를 재확인한 뒤 최종 절차 진입 승인을 요청한다. 최종 결과보고서·게시 PR은 별도 승인 후 `task-final-report` 절차로 진행한다.

## 승인 요청

- Stage 4 산출물과 자동·호환 검증 결과를 승인하면, 승인된 후속 지시대로 origin/main rebase와 rebase 후 최종 테스트를 진행한다.
