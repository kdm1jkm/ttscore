# Task #156 Stage 1 완료보고서

GitHub Issue: [#156](https://github.com/kdm1jkm/ttscore/issues/156)
구현계획서: [`task_156_impl.md`](../plans/task_156_impl.md)
Stage: 1

## 단계 목적

Stage 1은 production CSP·hydration 및 no-refresh Realtime 재확인을 시작하기 전에 재현 기준, 확인 문서, smoke 대상 경로를 고정하는 단계다. 소스 코드는 수정하지 않고 Stage 2에서 같은 기준으로 관측할 dynamic route, hydration, CSP, Realtime 판정 항목을 분리했다.

## 산출물

| 파일 | 변경 요약 |
|---|---|
| `mydocs/working/task_156_stage1.md` | Issue #156의 근거, Next.js 문서 설치 상태, production smoke 대상 URL·경로·판정 항목, Stage 2 인계 조건을 기록했다. |

## 본문 변경 정도 / 본문 무손실 여부

문서 신규 작성만 수행했다. 제품 소스, 설정, 테스트, 운영 DB, migration, 공식 제품/운영 문서는 수정하지 않았다. 운영 secret 원문은 조회하거나 기록하지 않았다.

## Stage 1 확인 결과

### 근거 문서

- Issue #156은 production dynamic route load/hydration 확인, CSP inline style 차단 영향 분리, no-refresh Realtime 재확인을 목표로 한다.
- [Task #137 최종 결과보고서](../report/task_137_report.md)는 production JavaScript 활성 Chromium에서 dynamic route가 `This page couldn’t load`를 표시했고 CSP inline style 차단이 console에 관측됐다고 기록했다.
- [Task #137 Stage 2 보고서](task_137_stage2.md)는 local dev browser와 production SSR에서는 진행 중 read-only 큰 점수 `1:0` 확인이 OK였지만, JavaScript 활성 production Chromium smoke는 CSP/hydration 위험으로 분리했다.
- [Task #148 최종 보고서](../report/task_148_report.md)는 Task #137 계열을 잠복 위험으로 분류하고 Issue #156 후속 범위로 production CSP/hydration 및 운영 Realtime 재확인을 연결했다.

### Next.js 문서 설치 상태

- `node_modules/next/dist/docs/` 조회 결과: 경로 없음.
- `node_modules` 조회 결과: 경로 없음.
- 결론: 현재 worktree에는 의존성이 설치되어 있지 않아 repository-local Next.js 16.2.10 문서를 Stage 1에서 읽지 못했다.
- Stage 3에서 Next.js 코드 또는 설정을 수정하기 전에는 `pnpm install --frozen-lockfile` 또는 동등한 의존성 준비 후 `node_modules/next/dist/docs/`의 관련 문서를 다시 확인해야 한다. 설치 후에도 docs가 없으면 공식 Next.js 문서 대체 확인 결과를 코드 수정 전 보고서에 기록한다.

### production smoke 대상

- Production base URL: `https://ttscore.kro.kr/`
- Stage 1 정적 접근 확인: `read https://ttscore.kro.kr/`가 HTML을 반환했고 홈 문구 `방을 만들고 링크로 공유하세요. 모든 결과는 실시간 집계됩니다.`를 확인했다.
- 생성 경로: `/create`
- 방 상세 dynamic route: `/r/{roomCode}`
- 상세 점수 dynamic route: `/r/{roomCode}/m/{matchIndex}`. Task #137 재현 맥락과 맞추기 위해 첫 상세 경기 `/m/1`을 우선 대상으로 둔다.
- Realtime smoke 역할:
  - 세션 A: 편집 권한 링크로 방 생성, 참가자 2명 이상 추가, 상세 점수 경기 생성, 점수 저장.
  - 세션 B: 공유/조회 링크로 같은 방 또는 상세 경기 route를 열고 새로고침 없이 점수 반영 여부 확인.
- 테스트 데이터: 운영 데이터와 구분되도록 방 이름·참가자 이름에 `Task156` 접두어를 붙인다. 운영 DB schema/migration 변경이나 destructive operation은 수행하지 않는다.

### Stage 2 판정 항목

| 항목 | OK 조건 | MISS/분리 조건 |
|---|---|---|
| Dynamic route load | `/r/{roomCode}`와 `/r/{roomCode}/m/1`이 JavaScript 활성 Chromium에서 정상 화면을 표시한다. | `This page couldn’t load`, 4xx/5xx, client-side routing 실패, route segment 오류가 발생한다. |
| Hydration | 화면 상호작용이 가능하고 console에 hydration/runtime fatal error가 없다. | hydration mismatch, uncaught runtime error, client boot 실패가 관측된다. |
| CSP | CSP violation이 없거나 violation이 있어도 사용자 화면·상호작용 영향이 없다. | inline style/script 등 violation이 화면 깨짐, hydration 실패, 입력·저장 실패와 연결된다. |
| 저장 경로 | 세션 A의 저장 요청이 성공하고 refresh 후 authoritative snapshot에 반영된다. | 저장 요청 실패, server action/RPC 실패, refresh 후에도 snapshot 미반영. |
| no-refresh Realtime | 세션 B가 새로고침 없이 10초 내 저장 결과를 반영한다. | 저장은 성공했지만 세션 B가 10초 내 갱신되지 않는다. 이 경우 snapshot 반영과 subscription/transport 상태를 분리한다. |
| Secret 안전 | 환경값 원문을 기록하지 않고 결과와 존재 여부만 남긴다. | secret, DB URL, access token, service key 원문이 출력되면 기록하지 않고 즉시 redaction한다. |

## 검증 결과

실행 명령·도구:

```bash
gh issue view 156 --json number,title,state,body
# read skill://security-review
# read skill://task-stage-report
# read mydocs/_templates/stage_report.md
# read node_modules/next/dist/docs/
# read node_modules
# read https://ttscore.kro.kr/
# grep/read: README.md, docs/deployment.md, task_137_report.md, task_137_stage2.md, task_148_report.md, src/app route files
```

결과:

- OK: Issue #156은 OPEN이며 목표·포함 범위·수용 기준을 확인했다.
- OK: security-review 지침을 확인했고, Stage 2 이후 운영 secret 원문 비기록·CSP 최소 완화 원칙을 적용하기로 했다.
- OK: task-stage-report 절차와 중앙 단계 보고서 템플릿 `mydocs/_templates/stage_report.md`를 확인했다.
- MISS: `node_modules`와 `node_modules/next/dist/docs/`가 없어 Next.js 16.2.10 local docs는 아직 확인하지 못했다. 코드 수정 전 의존성 설치 또는 대체 공식 문서 확인이 필요하다.
- OK: production base URL `https://ttscore.kro.kr/`의 HTML 응답을 확인했다.
- OK: Stage 2 smoke 대상 경로를 `/create`, `/r/{roomCode}`, `/r/{roomCode}/m/1`로 고정했다.
- OK: Realtime smoke는 편집 세션과 조회 세션을 분리하고 저장, snapshot, subscription/transport 경계를 별도로 기록하기로 했다.

## 잔여 위험

- 현재 worktree에 `node_modules`가 없어 Next.js local docs를 읽지 못했다. Stage 3에서 Next.js 코드·설정을 수정하기 전 의존성 준비 또는 공식 문서 대체 확인이 필요하다.
- Stage 2 production smoke는 운영 환경 상태, Supabase Auth·Realtime 설정, 배포 반영 상태에 종속된다.
- Stage 2에서 운영 사용자 경로를 사용할 때 테스트 room 데이터가 생성될 수 있다. destructive operation은 하지 않는다.

## 다음 단계 영향

- Stage 2는 JavaScript 활성 Chromium으로 `https://ttscore.kro.kr/create`에서 테스트 room을 만들고 `/r/{roomCode}` 및 `/r/{roomCode}/m/1`을 관측한다.
- Stage 2는 소스 수정 없이 관측만 수행한다. 실제 결함이 재현되면 dynamic route/hydration, CSP, 저장, snapshot, Realtime subscription/transport 중 어느 경계인지 분리해 Stage 3 입력으로 넘긴다.
- Stage 2 browser 로그에는 secret 원문을 남기지 않는다.

## 승인 요청

- Stage 1 산출물과 검증 결과를 승인하면 Stage 2 production browser smoke와 실패 경계 분리로 진행한다.
