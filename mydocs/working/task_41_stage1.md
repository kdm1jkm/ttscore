# Task #41 Stage 1 완료보고서 — 안정 식별과 문서 의미 보존 방향 보정

GitHub Issue: [#41](https://github.com/kdm1jkm/ttscore/issues/41)
구현계획서: [`task_41_impl.md`](../plans/task_41_impl.md)
Stage: 1

## 단계 목적

현재 v1 JSONB 키의 생성·읽기·갱신 경로를 조사하고 목표 v2 구조를 제품 코드 수정 전에 확정하는 단계다. 최초 보고에서는 참가자 이름과 대진 배열 위치를 식별자로 쓰고 다수 semantic field를 파생하는 공격적 축약안을 제안했으나 작업지시자가 승인하지 않았다.

피드백에 따라 참가자·대진 UUID와 라운드·순서·상태·점수 의미를 유지하고, 대진의 평면 참가자 참조만 안정 ID를 포함한 `playerA`·`playerB` 스냅샷으로 바꾸는 제한적 비정규화안으로 보정했다.

## 산출물

| 파일 | 변경 요약 |
|---|---|
| `mydocs/tech/task_41_jsonb_structure.md` | 327줄. 이름·배열 식별 공격안 폐기, 안정 ID·semantic field 보존 기준, 4개 후보 비교, v2 표본과 v1 호환 변환 재작성 |
| `mydocs/plans/task_41_impl.md` | 267줄. Stage 2·3 산출물과 검증을 UUID 기반 내부 계약 유지 및 player snapshot 적용 방향으로 보정 |
| `mydocs/working/task_41_stage1.md` | 작업지시자 피드백, 재검증 결과와 Stage 2 전달 사항 반영 |

확정 요청안:

- 참가자 이름은 식별 키나 참조값으로 사용하지 않는다.
- `members[].id`와 `matches[].id` UUID를 유지한다.
- `room`, `matchFormat`, `phase`, `roundIndex`, `sequenceIndex`, `status`, `SetScore` 객체와 `draft.updatedAt`을 유지한다.
- `playerAMemberId`, `playerBMemberId`는 같은 안정 ID를 포함하는 `playerA`·`playerB` 스냅샷으로 바꾼다.
- player snapshot은 `memberId`, `displayName`, `skillLevel`을 포함해 대진 표시와 핸디 계산의 ID 맵 조합을 제거한다.
- `scheduled`의 빈 `sets`·null `draft`, `in_progress`의 빈 `sets`, final status의 null `draft`만 제거한다.
- status와 `sets`·`draft` 모양을 함께 strict 검증한다.
- UUID 기반 Server Action, rate limit, Realtime과 UI 계약은 변경하지 않는다.
- v1은 호환 읽기하고 신규·갱신 저장은 `schemaVersion: 2`만 사용한다.

대표 3인·3경기 표본에서 선택안은 v1 1,434바이트·키 60회에서 1,646바이트·키 74회로 각각 14.8%, 23.3% 증가한다. 이는 참가자 스냅샷의 의도된 중복 비용이며, 압축보다 안정 식별·도메인 의미와 읽기 지역성을 우선한 결과다.

## 본문 변경 정도 / 본문 무손실 여부

기술 조사 문서는 작업지시자 피드백에 따라 목표 구조, 표본, 키별 판단, 변환 규칙과 리스크를 전면 보정했다. 최초 공격안은 후보 비교와 폐기 근거로만 남겼다.

구현계획서는 Stage 1에서 목표 구조가 달라지면 승인받도록 한 기존 규칙에 따라 필요한 부분만 수정했다. 제품 코드, 테스트, 스크립트와 공식 `docs/` 문서는 수정하지 않았으며 기존 기능과 API 동작에는 영향이 없다.

## 검증 결과

실행 명령:

```powershell
rg -n 'schemaVersion|roundIndex|sequenceIndex|playerAMemberId|playerBMemberId|status|updatedAt|member\.id|match\.id' src tests scripts docs
rg -n '^## (현재 구조|접근 패턴과 생명주기|후보 비교|키별 판단|목표 JSONB 표본|v1 호환 변환|선택 근거|남은 리스크)$' mydocs/tech/task_41_jsonb_structure.md
git diff --check
```

추가 점검:

```powershell
rg -n '자연 키|배열 위치|tuple|matchIndex|player snapshot|playerA|playerB' mydocs/plans/task_41_impl.md mydocs/tech/task_41_jsonb_structure.md
git status --short
git diff --name-only -- src tests scripts docs
```

결과:

- OK — 첫 번째 검색이 v1 schema, 서비스, 프로젝터, 도메인, UI·Realtime 계약과 테스트에서 UUID·순서·상태·시간 키의 실제 의미와 사용처를 반환했다.
- OK — 기술 조사 문서의 8개 Stage 1 필수 섹션이 모두 확인됐다.
- OK — 이름·배열 위치 식별과 tuple 점수는 선택안이 아니라 폐기안 또는 금지 기준으로만 남았다.
- OK — 목표 v2 표본에서 참가자 이름은 `displayName` 값이고 안정 `memberId`가 별도로 존재한다.
- OK — 참가자·대진 UUID, 라운드·순서·상태, 점수와 초안 시각이 v2에 유지된다.
- OK — status별로 의미 없는 빈 `sets`와 null `draft`만 생략하고 status-data 불일치를 strict 오류로 정의했다.
- OK — 대표 v1·v2 표본의 바이트와 키 출현 횟수를 다시 측정하고 증가 비용을 문서화했다.
- OK — `git diff --check`가 경고 없이 통과했다.
- OK — `src`, `tests`, `scripts`, `docs` diff는 없다.

## 잔여 위험

- player snapshot은 원본 참가자 정보를 중복하므로 대진 생성 뒤 참가자 수정 잠금이 유지돼야 한다.
- 대표 표본에서 문서 크기가 14.8% 증가했다. 참가자가 많은 실제 방의 증가폭은 Stage 4 Supabase 표본으로 재검증해야 한다.
- v2 저장 뒤에는 v1 전용 구버전 애플리케이션으로 롤백할 수 없다.
- 기존 v1에 status와 점수 모양이 모순되는 데이터가 있으면 추정 복구하지 않고 호환 변환을 실패시킨다.

## 다음 단계 영향

- Stage 2는 [`task_41_jsonb_structure.md`](../tech/task_41_jsonb_structure.md)의 `schemaVersion: 2` 표본과 status별 match 모양을 그대로 strict schema 기준으로 사용한다.
- v1→v2 변환은 참가자 UUID로 원본 member를 찾아 `memberId`, `displayName`, `skillLevel` 스냅샷을 만든다.
- v2 super refinement는 player snapshot과 root member의 ID·이름·부수가 모두 같은지 확인한다.
- `SetScore`, `activeSetIndex`, `updatedAt`, room 설정은 기존 타입과 값을 유지한다.
- 참가자·대진 UUID 기반 UI·Server Action·Realtime 계약은 Stage 3 변경 대상이 아니다.
- Supabase schema 변경은 필요 없다.
- 현재 `node_modules`가 없으므로 Stage 2 제품 코드 수정 전에 `pnpm install --frozen-lockfile`로 환경을 준비하고 설치된 Next.js 16 문서를 읽어야 한다.

## 승인 요청

- 참가자 이름을 키로 사용하지 않고 안정 ID와 semantic field를 보존한 Stage 1 보정안, 수정된 구현계획과 검증 결과를 승인하면 Stage 2 버전 호환 문서 스키마 구현으로 진행한다.
