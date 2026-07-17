# Task #28 Stage 1 완료 보고서

GitHub Issue: [#28](https://github.com/kdm1jkm/ttscore/issues/28)
구현계획서: [`task_28_impl.md`](../plans/task_28_impl.md)
Stage: 1

## 단계 목적

최대 깊이 3의 메타 소유 트리와 별개로 Competition 내부 Room 진행 트리를 정의할 공식 JSON DSL v1을 구현했다. 사용자 또는 외부 LLM이 만든 JSON을 신뢰하지 않고 Draft/Executable schema, 구조·참조 의미 검증과 자원 상한을 거친 canonical IR만 다음 Stage의 저장·실행 경계가 사용하게 했다.

형태별 빈 template 4종, 외부 LLM에 복사할 plain text prompt generator, canonical JSON의 server-side SHA-256 hash와 공식 DSL 문서를 함께 제공했다. 앱의 LLM API 호출, API key 저장, 임의 코드·표현식 실행은 도입하지 않았다.

Stage 1 보고 뒤 작업지시자 피드백에 따라 DSL을 구조 전용으로 추가 축소했다. 현재 계약은 `dslVersion`, node의 `key·kind·participants·children`만 허용한다. 이름·설명, 참가 정원·실제 참가자, 세트 형식, 상세 점수와 핸디캡은 schema·template·prompt·IR·공식 예시에서 제거했고 별도 설정 경계로 넘겼다.

## 산출물

| 파일 | 변경 요약 |
|---|---|
| `src/domain/competition-dsl-types.ts` (116행) | 구조 전용 DSL 한계, Draft/Executable, source·selector, canonical IR 타입 |
| `src/domain/competition-dsl-schema.ts` (164행) | 이름·설정 필드를 거부하는 Zod strict Draft/Executable v1 schema |
| `src/domain/competition-dsl-compiler.ts` (316행) | 64 KiB 선검사, JSON parse, node/depth budget, 의미 검증, 구조 전용 canonical IR |
| `src/domain/competition-dsl-templates.ts` (141행) | 단일 풀리그·단일 탈락·조별→본선·다단계 결선 구조 template |
| `src/domain/competition-dsl-prompt.ts` (43행) | 비구조 값 제외 지시를 포함한 외부 LLM용 복사 prompt |
| `src/server/competition-dsl-hash.ts` (5행) | canonical JSON의 server-side SHA-256 hash |
| `tests/competition-dsl-schema.test.ts` (80행) | name·entryLimit·room/settings 등 금지 필드, malformed·version·key 상한 검증 |
| `tests/competition-dsl-compiler.test.ts` (222행) | 4개 template, 공식 예시, 구조 전용 IR, 참조·partition·rank·budget 검증 |
| `tests/competition-dsl-templates.test.ts` (57행) | template의 구조 필드 전용 shape와 독립 복사 검증 |
| `tests/competition-dsl-prompt.test.ts` (34행) | JSON-only·비구조 값 제외 제약과 사용자 입력 길이 상한 검증 |
| `tests/competition-dsl-hash.test.ts` (15행) | canonical hash 결정성과 입력 차이 검증 |
| `docs/competition-dsl.md` (256행) | 구조 전용 DSL v1 필드·source·selector·예시·template·prompt·보안 공식 계약 |

## 본문 변경 정도 / 본문 무손실 여부

기존 제품 코드와 Room 동작은 수정하지 않았다. 신규 domain/server helper, 테스트와 공식 문서만 추가했으며 기존 공개 API, 저장 schema, route와 Realtime 계약은 그대로 보존했다.

공식 문서 `docs/competition-dsl.md`는 수행계획서에서 승인된 새 공식 계약이므로 신규 작성했다. 문서의 조별리그→본선 JSON 예시는 자동 테스트가 직접 추출해 compiler 통과를 검증한다.

## 검증 결과

구현계획서 Stage 1 명령:

~~~powershell
Test-Path node_modules\next\dist\docs
node --env-file-if-exists=.env --test tests/competition-dsl-schema.test.ts tests/competition-dsl-compiler.test.ts tests/competition-dsl-templates.test.ts tests/competition-dsl-prompt.test.ts tests/competition-dsl-hash.test.ts tests/architecture-boundaries.test.ts
pnpm lint
git diff --check
~~~

결과:

- OK — Next.js 16.2.10 로컬 문서 경로가 `True`였다.
- OK — App Router project structure, Server Actions, forms, authentication과 data security 로컬 문서를 확인했다.
- OK — Stage 1 DSL·아키텍처 테스트 20개 통과, 실패·취소·skip 없음.
- OK — Biome가 213개 파일을 검사했고 오류·자동 수정 없음.
- OK — `git diff --check` 경고 없음.

추가 회귀 검증:

~~~powershell
pnpm exec tsc --noEmit
node --env-file-if-exists=.env --test tests/*.test.ts
rg -n --glob 'competition-dsl*.ts' 'eval\s*\(|new\s+Function|import\s*\(' src
rg -n --glob 'competition-dsl*.ts' 'API_KEY|sk-[A-Za-z0-9]|accessCode|access_code' src
~~~

- OK — TypeScript 검사 통과.
- OK — 최초 완료 시 전체 테스트 231개 통과. 구조 전용 보정 뒤 회귀 테스트 1개가 추가되어 전체 232개 통과, 실패·취소·skip 없음.
- OK — DSL 소스에서 `eval`, `Function`, dynamic import 사용 없음.
- OK — DSL 소스에서 API key·access code 패턴 없음.
- OK — DSL 타입·schema·compiler·template와 공식 JSON 예시에 `name`, `entryLimit`, `room/settings`, 경기 설정 필드 없음.
- 참고 — 로컬 `.env`가 없어 Node test가 환경 파일 없이 계속 실행했다. Stage 1은 환경 변수와 외부 I/O를 사용하지 않으므로 결과에 영향이 없다.

## 잔여 위험

- DSL v1은 구조 계약과 compiler까지만 구현됐다. 저장 시 server-side 재검증, immutable owner, RLS와 IDOR 방지는 Stage 2에서 연결해야 한다.
- DSL이 참가 정원과 실제 참가자를 의도적으로 모른다. selector 결과 인원과 토너먼트 bracket 수용 가능성은 runtime 데이터가 있는 Stage 4에서 검증한다.
- 조별 진출 순위처럼 구조값이 빈 template은 Executable이 아니다. Stage 6 UI는 Draft 저장과 실행 적용을 명확히 분리해야 한다.
- SHA-256 helper는 `src/server`에 분리했지만 Stage 2 저장 경계가 client로 hash 입력이나 server helper를 노출하지 않는지 다시 검증해야 한다.

## 다음 단계 영향

- Stage 2의 CompetitionDocument는 Draft 상태 또는 server compiler가 만든 canonical DSL·IR·hash 상태만 저장해야 한다.
- 이름과 경기 설정은 CompetitionDocument의 DSL 밖 설정 또는 Room 생성 입력이 소유해야 하며 DSL snapshot·IR에 복제하지 않는다.
- 브라우저가 전송한 canonical JSON, IR과 hash를 신뢰하지 않고 원본 JSON을 Stage 1 compiler에 다시 통과시켜야 한다.
- Event/Competition Server Action은 직접 POST 가능한 진입점으로 취급하고 access mode, resource ownership, 입력과 반환값을 내부에서 재검증해야 한다.
- Stage 1의 공식 `dslVersion: 1` 의미를 깨는 변경이 필요하면 Stage 2 구현 전에 계획 변경 승인을 받아야 한다.

## 승인 요청

- Stage 1의 Competition DSL v1 계약, compiler, 4개 template, prompt generator, 공식 문서와 검증 결과를 승인하면 Stage 2 불변 소유권과 행사·대회 저장 기반 구현으로 진행한다.
