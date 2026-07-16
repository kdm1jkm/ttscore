# Task #41 Stage 1 완료보고서 — JSONB 키 조사와 목표 구조 확정

GitHub Issue: [#41](https://github.com/kdm1jkm/ttscore/issues/41)
구현계획서: [`task_41_impl.md`](../plans/task_41_impl.md)
Stage: 1

## 단계 목적

현재 v1 JSONB의 모든 키가 생성·읽기·갱신되는 경로와 참가자·대진 생명주기를 조사하고, 관계형 UUID 참조를 제거한 최신 문서 구조를 제품 코드 수정 전에 확정하는 단계다. 참가자 배열 인덱스안, 자연 이름 참조안과 자기완결 대진안을 실제 대표 표본의 바이트·키 수로 비교하고 v1 호환 변환 규칙까지 고정했다.

## 산출물

| 파일 | 변경 요약 |
|---|---|
| `mydocs/tech/task_41_jsonb_structure.md` | 335줄 신규 작성. v1 키 사용처, 생명주기, 4개 후보 비교, 키별 제거·중복 판단, setup·진행·종료 v2 표본, v1→v2 변환 규칙과 리스크 기록 |
| `mydocs/working/task_41_stage1.md` | Stage 1 조사·검증 결과와 Stage 2 전달 사항 기록 |

주요 결정:

- 방 전체를 한 aggregate로 유지하면서 `room` wrapper를 평탄화한다.
- 참가자 UUID는 중복 금지·변경 불가 이름 자연 키로 대체한다.
- 대진 UUID는 생성 후 불변인 1-based 배열 `matchIndex`로 대체한다.
- 대진에 참가자 이름 tuple과 계산된 시작 핸디를 저장해 표시·점수 입력·순위 입력의 ID 맵 조합을 제거한다.
- `matchFormat`, `roundIndex`, `sequenceIndex`, `status`, `draft.updatedAt`은 파생하거나 제거한다.
- 상세 점수는 숫자 tuple, 승자 전용 점수는 side 문자열 배열로 저장한다.
- v1은 호환 읽기하고 신규·갱신 저장은 `version: 2`만 사용하는 dual-read/single-write를 적용한다.
- `RoomDocumentStore`, Supabase `rooms` 테이블과 CAS RPC는 변경하지 않는다.

대표 3인·3경기 표본에서 v1 1,434바이트·키 60회가 선택안 467바이트·키 28회로 줄었다. 각각 67.4%, 53.3% 감소다. 가장 작은 배열 인덱스안보다 93바이트 크지만 대진별 참가자 표시와 핸디 계산이 자기완결적이라는 장점을 선택했다.

## 본문 변경 정도 / 본문 무손실 여부

기술 조사 문서는 신규 작성했다. 승인된 수행·구현계획서, 제품 코드, 테스트, 스크립트와 공식 `docs/` 문서는 수정하지 않았다. 기존 기능 동작과 API에는 영향이 없다.

## 검증 결과

실행 명령:

```powershell
rg -n 'schemaVersion|roundIndex|sequenceIndex|playerAMemberId|playerBMemberId|status|updatedAt|member\.id|match\.id' src tests scripts docs
rg -n '^## (현재 구조|접근 패턴과 생명주기|후보 비교|키별 판단|목표 JSONB 표본|v1 호환 변환|선택 근거|남은 리스크)$' mydocs/tech/task_41_jsonb_structure.md
git diff --check
```

추가 점검:

```powershell
git status --short
git diff --name-only -- src tests scripts docs
```

결과:

- OK — 첫 번째 검색이 v1 schema, 애플리케이션 서비스, 프로젝터, 도메인 규칙, UI·Realtime 계약과 테스트의 현재 키 사용처를 반환했다.
- OK — `현재 구조`, `접근 패턴과 생명주기`, `후보 비교`, `키별 판단`, `목표 JSONB 표본`, `v1 호환 변환`, `선택 근거`, `남은 리스크` 8개 필수 섹션이 모두 확인됐다.
- OK — 모든 v1 저장 키에 최소 한 개의 현재 역할 또는 제거 근거를 연결했다.
- OK — 목표 표본이 setup, 예정 경기, 진행 초안, 상세 점수 확정, 승자 전용 결과, 교정 결과 교체와 방 종료를 표현한다.
- OK — 대진 참가자 이름과 시작 핸디 중복은 대진 생성 뒤 참가자·설정 잠금과 문서 전체 CAS로 일관성이 보장됨을 기록했다.
- OK — `git diff --check`가 경고 없이 통과했다.
- OK — 단계 보고서 작성 전 `git status --short`에는 기술 조사 문서만 신규 파일로 표시됐고 `src`, `tests`, `scripts`, `docs` diff는 없었다.

## 잔여 위험

- 참가자 이름을 자연 키로 쓰면 같은 이름을 삭제 후 재생성한 참가자를 같은 논리 참가자로 본다. 현재 제품에는 이를 구별할 계정이나 이름 변경 기능이 없다는 전제를 Stage 3 테스트에 고정해야 한다.
- 대진 `matchIndex`는 대진 생성 후 배열이 불변이라는 현재 규칙에 의존한다. 향후 대진 삭제·재정렬 기능은 저장 버전과 Realtime 계약 재검토가 필요하다.
- v2 저장 뒤에는 v1 전용 구버전 애플리케이션으로 롤백할 수 없다. 배포·롤백 시 v2 read 지원 버전을 기준으로 해야 한다.
- 기존 브라우저 세션과 신규 Realtime `matchIndex` 이벤트의 짧은 배포 경계는 Stage 3에서 확인해야 한다.
- 대표 표본의 감소율은 실제 운영 방의 참가자 수와 이름 길이에 따라 달라진다. Stage 4에서 실제 Supabase 표본으로 다시 측정해야 한다.

## 다음 단계 영향

- Stage 2는 [`task_41_jsonb_structure.md`](../tech/task_41_jsonb_structure.md)의 `version: 2` 표본을 그대로 strict schema와 fixture의 기준으로 사용한다.
- v1 strict schema는 유지하고 v1→v2 변환 뒤 v2 strict schema로 다시 검증한다.
- `matchFormat`과 v1 scoring rule의 `bestOfSets` 일치, 참가자 참조, 점수 모드, final/draft 상호 배타성을 호환 테스트에 포함한다.
- 저장 tuple과 내부 `SetScore` 객체의 경계를 `room-document.ts` 안에서 우선 캡슐화한다. 내부 도메인 타입 전체 변경은 Stage 3 판단으로 남긴다.
- Supabase schema 변경은 필요 없으므로 Stage 2 범위에서 제외한다.
- 현재 `node_modules`가 없으므로 Stage 2 제품 코드 수정 전에 `pnpm install --frozen-lockfile`로 환경을 준비하고 설치된 Next.js 16의 관련 `node_modules/next/dist/docs/` 문서를 읽어야 한다.

## 승인 요청

- Stage 1의 자기완결 대진안, 키별 제거·중복 판단, v1 호환 변환과 검증 결과를 승인하면 Stage 2 버전 호환 문서 스키마 구현으로 진행한다.
