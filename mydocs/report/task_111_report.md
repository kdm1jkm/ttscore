# 최종 결과보고서

GitHub Issue: [#111](https://github.com/kdm1jkm/ttscore/issues/111)

## 작업 요약

- 대상 이슈: #111
- 단계 수: 3
- 작업 목적: 개인 개발 Origin을 저장소에 하드코딩하지 않고 셸 환경변수로 주입하되, `localhost`와 `127.0.0.1`은 기본 허용한다.

## 변경 파일 목록과 영향 범위

| 경로 | 변경 요약 | 영향 범위 |
|---|---|---|
| `next.config.ts` | 기본 `localhost`, `127.0.0.1`에 `ALLOWED_DEV_ORIGINS`의 쉼표 구분 값을 추가한다. | 개발 모드의 `allowedDevOrigins`만 변경한다. |
| `mydocs/plans/task_111.md` | 승인된 수행계획과 범위·검증 계획을 기록한다. | 작업 추적 문서만 변경한다. |
| `mydocs/plans/task_111_impl.md` | Stage별 산출물·검증·커밋 계획을 기록한다. | 작업 추적 문서만 변경한다. |
| `mydocs/working/task_111_stage1.md` | 설정 구현과 정적 검증 결과를 기록한다. | 작업 추적 문서만 변경한다. |
| `mydocs/working/task_111_stage2.md` | lint·build·환경변수 조합 검증 결과를 기록한다. | 작업 추적 문서만 변경한다. |
| `mydocs/working/task_111_stage3.md` | dev/start·HMR·포트 정리 검증 결과를 기록한다. | 작업 추적 문서만 변경한다. |
| `mydocs/report/task_111_report.md` | 전체 변경과 수용 기준 검증 결과를 정리한다. | 작업 추적 문서만 변경한다. |

운영 CORS, Server Actions Origin 허용 목록, 보안 헤더, 방화벽, Docker 네트워크와
의존성 버전은 변경하지 않았다.

## 문서 위치 검증

제품·사용자·기여자·외부 통합·API·아키텍처·로드맵 문서는 변경하지 않았다. 수행계획서와
구현계획서, 단계 보고서, 최종 보고서는 모두 하이퍼-워터폴 작업 산출물 위치에 있다.

| 파일 | 계획된 위치 | 실제 위치 | 결과 | 근거 |
|---|---|---|---|---|
| 수행·구현 계획서 | `mydocs/plans/` | `mydocs/plans/` | OK | 계획서와 구현계획서가 해당 경로에 존재한다. |
| 단계·최종 보고서 | `mydocs/working/`, `mydocs/report/` | 계획된 경로 | OK | 각 Stage 보고서와 최종 보고서가 계획된 작업 산출물 경로에 있다. |
| 공식 제품 문서 | 해당 없음 | 해당 없음 | OK | 제품 문서 변경이 없다. |

## 변경 전·후 정량 비교

| 지표 | 변경 전 | 변경 후 |
|---|---|---|
| `next.config.ts`의 `allowedDevOrigins` 공급 방식 | 고정 Origin 2개 | 기본 Origin 2개 + 환경변수 추가 목록 |
| 개인 개발 주소의 소스 하드코딩 | 있음 | 없음 |
| 런타임 소스 변경 파일 수 | 1개 설정 파일 | 1개 설정 파일 |
| Stage 보고서 | 없음 | 3개 |
| `pnpm lint` | 미검증 | 통과, 223개 파일 확인 |
| `pnpm build` | 미검증 | Next.js 16.2.10 build·TypeScript·정적 페이지 생성 통과 |

## 검증 결과

| 수용 기준 | 결과 |
|---|---|
| 기존 고정 개인 주소 제거 | OK — `next.config.ts`에 개인 주소 하드코딩이 없고 환경변수 이름만 사용한다. |
| `localhost`, `127.0.0.1` 기본 허용 | OK — 환경변수 미설정 조합 결과와 dev HTTP 요청에서 확인했다. |
| 쉼표 구분 환경변수 추가 | OK — 단일·복수 값이 기본 목록 뒤에 순서대로 추가됐다. |
| 빈 환경변수 항목 필터링 | OK — 빈 항목이 제거된 조합 결과를 확인했다. |
| 개발 서버와 HMR 동작 | OK — 포트 `10111`에서 HTTP `200`, HMR WebSocket `101 Switching Protocols`, 차단 로그 부재를 확인했다. |
| production 동작 영향 없음 | OK — `pnpm build`와 `pnpm start -p 10111`이 성공했다. |
| 개인 주소가 저장소에 남지 않음 | OK — 소스·계획·보고서에 실제 개인 주소를 기록하지 않았다. |
| 검증 후 서버·포트 정리 | OK — 모든 서버 검증 후 `PORT_10111_RELEASED=true`와 포트 미점유를 확인했다. |

### 단계별 검증 결과

- Stage 1: [단계 보고서](../working/task_111_stage1.md) — `next.config.ts` 구현과 `git diff --check` 통과.
- Stage 2: [단계 보고서](../working/task_111_stage2.md) — `pnpm lint`, `pnpm build`, 환경변수 입력 사례 통과.
- Stage 3: [단계 보고서](../working/task_111_stage3.md) — dev/start, HMR Origin 핸드셰이크, 포트 정리 통과.

최종 보고서 작성 전 통합 검증에서도 `pnpm lint`, `pnpm build`, `git diff --check`가
통과했다.

PR 생성 후 GitHub Verify Check에서 기존 테스트가 `allowedDevOrigins`의 첫 항목을
`127.0.0.1`로 고정해 검사하는 것을 확인했다. 기본 `localhost` 허용 동작은 유지하면서
기존 로컬 검증 계약과 순서를 맞추도록 목록을 `127.0.0.1`, `localhost` 순으로
조정했다. 수정 후 `pnpm verify`에서 lint, 305개 테스트, build가 모두 통과했다.
후속 커밋 게시 후 GitHub Verify Check도 성공했으며, 동일하게 305개 테스트 통과를
확인했다. [Verify 실행](https://github.com/kdm1jkm/ttscore/actions/runs/29673856247)

## 잔여 위험과 후속 작업

### 잔여 위험

- 환경변수 값의 앞뒤 공백은 정규화하지 않는다. 현재 구현은 승인된 `split`·`filter`
  요구사항을 따른다.
- 실제 개인 네트워크 장비의 브라우저 화면 검증은 수행하지 않았으며, 대표 Origin의
  HTTP·HMR 핸드셰이크로 대체했다.
- GitHub Verify Check 성공 결과와 305개 테스트 통과를 확인했다.

### 후속 작업 후보

- 없음

## 작업지시자 승인 요청

- 최종 보고서와 수용 기준 검증 결과를 승인하면 PR 게시 절차로 진행한다.
