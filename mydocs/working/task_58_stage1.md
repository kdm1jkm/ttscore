# Task #58 Stage 1 완료보고서 — 예약·점유 포트 선택 규칙 구현

GitHub Issue: [#58](https://github.com/kdm1jkm/ttscore/issues/58)
구현계획서: [`task_58_impl.md`](../plans/task_58_impl.md)
Stage: 1

## 단계 목적

로컬 Supabase 환경파일 생성과 독립적으로 검증할 수 있는 TCP 포트 선택 기반을 구현했다. Windows TCP 예약 범위를 locale에 의존하지 않고 해석하고, 모든 운영체제에서 실제 loopback 바인딩 가능 여부를 확인해 예약·점유 포트를 피하는 것이 이번 Stage의 범위다.

## 산출물

| 파일 | 변경 요약 |
|---|---|
| `scripts/local-port-selection.mjs` | Windows 예약 범위 조회·파싱, loopback 바인딩 판정, 유한 포트 탐색과 API·DB 포트 선택 함수 추가(166행) |
| `tests/local-port-selection.test.ts` | locale 독립 파싱, 조회 fallback, 실제 점유 포트, 예약·점유·명시 제외 회피, 오류와 API·DB 중복 방지 테스트 7개 추가(156행) |
| `mydocs/working/task_58_stage1.md` | Stage 1 구현·검증·잔여 위험 기록 |

## 본문 변경 정도 / 본문 무손실 여부

기존 제품 코드, 환경파일 생성 스크립트, `.env.example`, Docker Compose 설정과 문서는 수정하지 않았다. 신규 모듈과 테스트만 추가했으므로 현재 `pnpm env:local` 동작은 그대로 보존된다.

신규 모듈은 Node.js 표준 라이브러리만 사용하며 외부 패키지, `package.json`, lockfile 변경이 없다. Stage 2에서 `scripts/create-local-env.mjs`가 이 모듈을 호출하기 전까지 사용자 동작에는 영향을 주지 않는다.

## 검증 결과

실행 명령:

```powershell
node --test tests/local-port-selection.test.ts
pnpm lint
git diff --check
node --input-type=module -e "import { getWindowsExcludedTcpPortRanges, selectLocalSupabasePorts } from './scripts/local-port-selection.mjs'; const ranges = await getWindowsExcludedTcpPortRanges(); const ports = await selectLocalSupabasePorts(); console.log(JSON.stringify({ excludedRangeCount: ranges.length, ports }));"
```

결과:

- OK — `node --test tests/local-port-selection.test.ts`: 테스트 7개 통과, 실패·취소·건너뜀 0개.
- OK — `pnpm lint`: Biome가 201개 파일을 검사했고 오류나 자동 수정이 없었다.
- OK — `git diff --check`: 공백 오류 없이 통과했다.
- OK — 실제 Windows 스모크 확인: 예약 범위 9개를 읽었고 API `8000`, DB `54367`을 선택했다. 기본 DB 포트 `54322`가 포함된 예약 구간을 건너뛴 결과다.
- OK — 신규 외부 의존성과 `package.json`·lockfile 변경이 없다.

## 잔여 위험

- 포트 확인 직후 다른 프로세스가 같은 포트를 선점하는 경쟁은 포트를 실제 서비스가 점유할 때까지 완전히 제거할 수 없다. Stage 2는 선택 결과를 일관되게 기록하고 Stage 3은 실제 Docker 바인딩으로 최종 검증한다.
- Windows 예약 범위 조회 실패 시 빈 범위로 대체하지만 실제 바인딩 판정을 계속 수행한다. 현재 Windows 환경에서는 예약 범위 9개 조회와 기본 DB 포트 회피가 정상 동작했다.
- 예약 구간 밖에서 사용 불가능한 포트가 연속되면 순차 바인딩 횟수가 늘 수 있으나, 탐색 상한 `65535`로 무한 반복을 방지한다.

## 다음 단계 영향

- Stage 2는 `selectLocalSupabasePorts()`를 `scripts/create-local-env.mjs`에 연결해 선택된 API 포트와 DB 포트를 `.env.local`에 기록한다.
- API 포트는 `NEXT_PUBLIC_SUPABASE_URL`과 `SUPABASE_API_PORT`에 동일하게 반영해야 한다.
- 기존 `.env.local` 보호를 포트 탐색보다 먼저 유지하고, `--force`도 파일 교체 외 Docker 작업을 수행하지 않아야 한다.
- Stage 2 테스트는 임시 디렉터리와 주입된 포트 선택 함수를 사용해 실제 저장소 `.env.local`을 변경하지 않아야 한다.

## 승인 요청

- Stage 1 산출물과 검증 결과를 승인하면 Stage 2 환경파일 생성 연동으로 진행한다.
