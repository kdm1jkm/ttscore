# Task #104 Stage 1 완료 보고서 — 사용자 실행 랜덤 포트 선택 구현

GitHub Issue: [#104](https://github.com/kdm1jkm/ttscore/issues/104)
구현계획서: [`task_104_impl.md`](../plans/task_104_impl.md)
Stage: 1

## 단계 목적

사용자용 `devup`·`produp` 실행에서 app/API/DB 포트를 고정 시작값의 순차 탐색이
아니라 실행별 무작위 후보에서 선택하도록 변경한다. Windows 예약 범위, 실제 점유
포트, 한 실행 안에서 이미 선택한 포트를 계속 회피하며, standalone Supabase와
에이전트 검증용 `10000 + N` 포트 정책은 보존한다.

## 산출물

| 파일 | 변경 요약 |
|---|---|
| `scripts/local-port-selection.mjs` | 표준 `randomInt` 기반 `findRandomAvailablePort`를 추가하고, 무작위 사용자 실행 후보를 유한하게 순환 탐색하도록 `selectLocalRunPorts`에 적용했다. 기존 `findAvailablePort`와 `selectLocalSupabasePorts`는 유지했다. |
| `tests/local-port-selection.test.ts` | 사용자 실행의 난수 후보 주입, 예약·점유·명시 제외 포트 건너뛰기, 범위 순환, 후보 고갈 오류를 검증하는 3개 테스트를 추가·갱신했다. |
| `mydocs/working/task_104_stage1.md` | Stage 1 구현·검증 결과와 환경 한계를 기록했다. |

## 본문 변경 정도 / 본문 무손실 여부

코드 작업이므로 제품 문서 본문은 변경하지 않았다. 기존 순차 선택 API인
`findAvailablePort`와 standalone `selectLocalSupabasePorts`의 동작·반환 계약은
변경하지 않았고, 사용자 실행 경로의 `{ appPort, apiPort, dbPort }` 반환 계약도
유지했다. 무작위 탐색은 각 범위에서 무작위 시작 후보를 정한 뒤 범위를 한 바퀴
유한하게 순환하며, 예약·점유·중복 포트를 건너뛴다.

## 검증 결과

실행 명령:

```powershell
node --test tests/local-port-selection.test.ts
pnpm lint
git diff --check
& 'C:\repos\ttscore\node_modules\.bin\biome.CMD' check
node --input-type=module -e "import { selectLocalRunPorts } from './scripts/local-port-selection.mjs'; console.log(await selectLocalRunPorts()); console.log(await selectLocalRunPorts());"
```

결과:

- OK — `node --test tests/local-port-selection.test.ts`: 10개 테스트 통과, 실패 0개.
- MISS — `pnpm lint`: 전역 pnpm이 `[ERROR] unable to open database file`로 실행되지 않았다. 동일 오류가 `pnpm --version`과 `pnpm install --offline --frozen-lockfile --ignore-scripts`에서도 재현됐다.
- OK — 동일 저장소 기준 worktree에 있는 Biome 실행 파일로 전체 `biome check`를 대체 검증했다. 216개 파일 검사, 수정 필요 없음.
- OK — 실제 `selectLocalRunPorts`를 연속 2회 호출해 `{ appPort: 39321, apiPort: 48241, dbPort: 59228 }`, `{ appPort: 19464, apiPort: 15674, dbPort: 59570 }`처럼 실행별 포트 조합이 달라질 수 있음을 확인했다. 두 결과 모두 세 포트가 서로 달랐다.
- OK — `git diff --check` 통과.

## 잔여 위험

- 포트 probe 직후 다른 프로세스가 같은 포트를 선점하는 경쟁 가능성은 기존과 같이 남아 있다. 이번 Stage에서는 자동 재시도 정책을 추가하지 않았다.
- 현재 worktree에는 의존성 폴더가 없어 전역 pnpm 데이터베이스 오류를 해결한 `pnpm lint` 재실행은 하지 못했다. 동일 Biome 실행 파일의 전체 검사 결과는 통과했으며, 통합 검증 환경에서 pnpm 표준 명령을 재확인해야 한다.

## 다음 단계 영향

- Stage 2는 변경된 `selectLocalRunPorts` 결과가 `scripts/local-up.mjs`의 host Next.js 명령,
  임시 환경파일, Compose `APP_PORT`에 일관되게 전달되는지 회귀 검증한다.
- Stage 2에서 사용자 실행 문서의 무작위 포트 설명을 갱신하되, 에이전트 검증용
  `10000 + N` 정책과 `local:final`은 그대로 유지한다.

## 승인 요청

- Stage 1 산출물과 검증 결과를 승인하면 Stage 2의 포트 전달 계약 회귀 검증과 사용자
  문서 갱신으로 진행한다.
