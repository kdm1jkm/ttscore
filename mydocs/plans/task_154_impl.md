# Task #154 구현계획서

수행계획서: [`task_154.md`](task_154.md)
GitHub Issue: [#154](https://github.com/kdm1jkm/ttscore/issues/154)

## 단계 개요

| Stage | 제목 | 주요 산출 | 검증 |
|---|---|---|---|
| 1 | 배포 smoke 기준 확정 | `mydocs/working/task_154_stage1.md` | Issue, 배포 상태, 민감값 비노출 기준, 상태별 판정 기준 대조 |
| 2 | `/create` pending/error/success smoke | `mydocs/working/task_154_stage2.md` | 배포 브라우저에서 pending, error 또는 MISS 사유, success redirect와 `/r/[roomCode]` load 관찰 |
| 3 | 배포 브라우저 접근성 기본 회귀 smoke | `mydocs/working/task_154_stage3.md` | 기본/확대/reduced motion 조건에서 `/create`와 생성 후 방 읽기 화면 핵심 UI 관찰 |
| 4 | 원인 분리와 최종 보고 | `mydocs/working/task_154_stage4.md`, `mydocs/report/task_154_report.md` | 필요 시 targeted 검증, `git diff --check`, `git status --short` |

## 문서 위치 확인

| 파일 | 수행계획서상 선택 위치 | Stage 산출물 경로 | 일치 여부 | 비고 |
|---|---|---|---|---|
| `mydocs/plans/task_154_impl.md` | `mydocs/plans/` | `mydocs/plans/task_154_impl.md` | OK | 구현계획서 |
| `mydocs/working/task_154_stage1.md` | `mydocs/working/` | `mydocs/working/task_154_stage1.md` | OK | Stage 1 완료보고서 |
| `mydocs/working/task_154_stage2.md` | `mydocs/working/` | `mydocs/working/task_154_stage2.md` | OK | Stage 2 완료보고서 |
| `mydocs/working/task_154_stage3.md` | `mydocs/working/` | `mydocs/working/task_154_stage3.md` | OK | Stage 3 완료보고서 |
| `mydocs/working/task_154_stage4.md` | `mydocs/working/` | `mydocs/working/task_154_stage4.md` | OK | Stage 4 완료보고서 |
| `mydocs/report/task_154_report.md` | `mydocs/report/` | `mydocs/report/task_154_report.md` | OK | 최종 결과보고서 |
| 제품/사용자/기여자/외부 통합/API/아키텍처/로드맵 문서 | 해당 없음 | 해당 없음 | OK | 이번 task는 배포 smoke와 내부 작업 보고만 수행한다. |

## Stage 1 — 배포 smoke 기준 확정

### 산출물

신규:

- `mydocs/working/task_154_stage1.md`

수정:

- 없음

### 변경 내용

- Issue #154, 승인된 수행계획서, Task #148 최종 보고서의 잠복 위험 문구를 대조한다.
- GitHub deployment/status 또는 승인된 배포 환경 정보를 조회해 smoke 대상 URL, 환경명, 배포 commit을 기록한다.
- `/create` 상태별 판정 기준을 고정한다.
  - pending: 제출 직후 버튼 또는 live UI가 `경기 만드는 중` 상태를 노출한다.
  - error: app UI가 `경기방을 만들지 못했습니다. 잠시 후 다시 시도해 주세요.` 또는 승인된 실패 주입의 관찰 가능한 오류 상태를 노출한다.
  - success: redirect된 `/r/[roomCode]`에서 기본 읽기 화면이 열린다.
- 민감값 비노출 기준을 `docs/deployment.md`와 대조한다. 보고서에는 token, secret, access code, room UUID, 전체 query, response body 원문을 남기지 않는다.
- 실패 상태 재현 방법을 production 훼손 없는 범위로 확정한다. 승인된 실패 환경이 없으면 Stage 2에서 MISS와 사유로 분리할 기준을 기록한다.

### 검증

```bash
gh issue view 154 --json number,title,state,body
gh api repos/:owner/:repo/deployments --paginate --jq '.[] | select(.environment == "production" or .environment == "Production") | {id, environment, ref, sha, created_at}'
git diff --check
```

브라우저 기동은 Stage 2부터 수행한다. Stage 1은 조회 결과와 기준 문서화가 검증이다.

### 커밋

```text
Task #154 Stage 1: 배포 smoke 기준 확정
```

## Stage 2 — `/create` pending/error/success smoke

### 산출물

신규:

- `mydocs/working/task_154_stage2.md`

수정:

- 기본 없음
- 실제 제품 결함이 확인되고 작업지시자 승인이 필요한 경우 Stage 2를 완료하지 않고 구현계획서 보정 또는 추가 승인을 요청한다.

### 변경 내용

- Stage 1에서 확정한 배포 URL의 `/create`를 브라우저로 연다.
- 검증용 합성 방 이름과 참가자 2명 이상을 입력한다. 합성 방 이름에는 task 식별자만 사용하고 실제 사용자 데이터는 쓰지 않는다.
- 제출 직후 pending 표시를 관찰한다.
- 성공 시 redirect URL을 원문 저장하지 않고 `/r/[roomCode]` 형식 진입 여부와 room code 형식 유효성만 기록한다.
- redirect 후 읽기 화면의 제목, 주요 현황 영역, 공유/입력 관련 기본 UI가 load되는지 확인한다.
- 실패 상태는 production 훼손 없이 가능한 방법만 사용한다.
  - 승인된 별도 배포 환경이 있으면 invalid Supabase 설정 등 비운영 환경 실패를 관찰한다.
  - production만 사용할 수 있고 비파괴 실패 주입이 UI 오류 상태를 만들지 못하면 `error=MISS`와 원인을 분리한다.
- 네트워크 요청/응답 원문, access code, token, full URL query를 기록하지 않는다.

### 검증

```bash
# Browser smoke: Stage 1 배포 URL의 /create에서 pending/error/success와 /r/[roomCode] load 관찰
git diff --check
```

### 커밋

```text
Task #154 Stage 2: create 배포 smoke 기록
```

## Stage 3 — 배포 브라우저 접근성 기본 회귀 smoke

### 산출물

신규:

- `mydocs/working/task_154_stage3.md`

수정:

- 없음

### 변경 내용

- Stage 2에서 만든 유효 room path를 원문 노출 없이 재사용하거나, 필요 시 새 합성 방을 만든다.
- 같은 배포 URL에서 다음 브라우저 조건을 확인한다.
  - 기본 상태: `/create`와 `/r/[roomCode]`의 핵심 UI가 보이고 조작 가능하다.
  - 확대 상태: viewport 또는 browser zoom을 올린 상태에서도 제출 버튼, 참가자 입력, 방 읽기 핵심 영역이 접근 가능하다.
  - reduced motion: `prefers-reduced-motion: reduce` 조건에서도 `/create` 제출과 읽기 화면 load가 막히지 않는다.
- 이번 Stage는 광범위 WCAG audit가 아니라 Issue #154 수용 기준의 기본 회귀 OK/MISS 기록에 한정한다.

### 검증

```bash
# Browser smoke: 기본/확대/reduced motion 조건에서 /create 및 /r/[roomCode] 핵심 UI 관찰
git diff --check
```

### 커밋

```text
Task #154 Stage 3: 브라우저 회귀 smoke 기록
```

## Stage 4 — 원인 분리와 최종 보고

### 산출물

신규:

- `mydocs/working/task_154_stage4.md`
- `mydocs/report/task_154_report.md`

수정:

- smoke 결과상 실제 결함이 있고 승인된 범위에서 targeted test가 필요할 때만 관련 `tests/` 또는 `src/` 파일을 구현계획서 보정 후 수정한다.

### 변경 내용

- Stage 1~3 결과를 수용 기준별 OK/MISS로 통합한다.
- MISS가 있으면 다음 중 어느 계층인지 분리해 기록한다.
  - 배포 URL/commit 불일치
  - `/create` client pending UI
  - server action / Supabase-backed room creation
  - redirect 또는 `/r/[roomCode]` read path
  - 브라우저 조건(확대/reduced motion)
  - 승인된 실패 환경 부재
- 실제 코드 결함이 재현되고 원인이 좁혀졌을 때만 targeted unit/integration test 또는 로컬 production smoke를 수행한다.
- 최종 보고서에는 Task #148 잠복 위험이 닫혔는지, 남은 위험이 별도 후속 이슈가 필요한지, 민감값 비노출을 지켰는지 기록한다.

### 검증

```bash
# 필요 시 실제 원인에 맞춘 targeted test만 실행
# 예: node --env-file-if-exists=.env --test tests/<targeted>.test.ts
# 필요 시 로컬 production 원인 분리: pnpm local:final -- 154
# 로컬 Next.js 서버 직접 사용 시 port 10154만 사용하고 종료 결과 기록
git diff --check
git status --short
```

### 커밋

```text
Task #154 Stage 4 + 최종 보고서: create 배포 smoke 완료
```

## 검증

- 각 Stage 검증은 단계 보고서 작성 전에 실행한다.
- 브라우저 smoke는 관찰한 상태와 MISS 사유를 단계 보고서에 남긴다.
- 실패한 검증은 단계 완료로 처리하지 않는다.
- 계획 변경이 필요하면 구현계획서를 먼저 갱신하고 작업지시자 승인을 받는다.
- 제품 코드 또는 테스트 파일 수정이 필요해지면 Stage 산출물과 예상 변경 파일을 보정하고 승인받은 뒤 수행한다.
- 문서 위치가 수행계획서 판단과 달라지면 구현 전에 수행계획서 또는 구현계획서를 갱신하고 작업지시자 승인을 받는다.

## 커밋

- 단계 커밋은 단계 산출물과 `mydocs/working/task_154_stage{N}.md`를 함께 묶는다.
- 커밋 메시지는 `Task #154 Stage {N}: {핵심 내용 요약}` 형식을 따른다.
- Stage 4는 최종 결과보고서를 함께 묶어 `Task #154 Stage 4 + 최종 보고서: create 배포 smoke 완료`로 커밋한다.

## 단계 의존성

- Stage 2는 Stage 1의 smoke 대상 URL, commit, 상태별 판정 기준 확정 후 진행한다.
- Stage 3은 Stage 2에서 유효 room path 또는 room 생성 실패 사유가 확보된 뒤 진행한다.
- Stage 4는 Stage 1~3 결과가 모두 커밋되고 승인된 뒤 진행한다.
- 각 Stage 완료 후 단계 보고서 커밋과 작업지시자 승인을 받은 뒤 다음 Stage로 진행한다.

## 위험과 대응

- **production 실패 주입 불가**: 운영 secret/schema를 훼손하지 않는다. 실패 상태를 관찰할 수 없으면 MISS와 조건 부재로 기록하고 후속 승인 조건을 분리한다.
- **짧은 pending 표시**: 브라우저 DOM 상태와 제출 request 타이밍을 함께 관찰한다. 관찰 실패 시 pending 미관찰로 기록하고 성공 redirect와 분리한다.
- **민감값 노출**: URL·응답·토큰 원문을 보고서에 적지 않는다. room code는 형식 유효성 또는 축약 형태만 남긴다.
- **범위 확장**: Realtime no-refresh, room model 개선, UX 개편, 운영 DB cleanup은 이번 task에서 제외한다.
- **배포 환경 변동**: Stage 1에서 배포 commit을 기록하고, smoke 중 배포가 바뀌면 Stage를 중단해 기준을 다시 확정한다.

## 승인 요청 사항

- 위 Stage 1~4 분할, 산출물, 검증 방식, 커밋 메시지로 진행하는 것을 승인해 달라.
- Stage 2의 error 상태는 production 훼손 없는 조건에서만 관찰하고, 승인된 실패 환경이 없으면 MISS와 사유로 기록하는 방식을 승인해 달라.
- 승인되면 Stage 1부터 진행하고, Stage 1 완료보고서 커밋 후 다음 단계 승인을 요청한다.
