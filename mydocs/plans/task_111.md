# 수행계획서

GitHub Issue: [#111](https://github.com/kdm1jkm/ttscore/issues/111)

## 목적

개발 서버의 추가 Origin을 개인별 셸 환경변수에서 주입하도록 변경한다. 저장소에는
개인 LAN 주소나 개인 네트워크 호스트명을 기록하지 않고, 모든 worktree가 상속하는
`ALLOWED_DEV_ORIGINS` 값을 `next.config.ts`의 `allowedDevOrigins`에 반영한다.

`localhost`와 `127.0.0.1`은 환경변수와 무관하게 기본 허용 Origin으로 유지해 로컬
개발 환경의 기본 접근과 HMR 동작을 보장한다.

## 배경

현재 `next.config.ts`에는 `127.0.0.1`과 특정 LAN IP가 직접 기록되어 있다. 특정
개발 장비에 종속된 주소를 저장소에 두면 다른 worktree나 개발 환경에서 설정을
수정해야 하고, 개인 네트워크 정보가 저장소에 남는다.

Next.js의 `allowedDevOrigins`는 개발 서버에 추가로 허용할 Origin을 설정하는
옵션이다. 이번 task에서는 이 옵션의 운영 범위나 CORS 정책을 변경하지 않고, 개발
환경 설정의 공급원만 개인 셸 환경변수로 일반화한다.

참고 문서: [Next.js allowedDevOrigins](https://nextjs.org/docs/app/api-reference/config/next-config-js/allowedDevOrigins)

## 범위

### 포함

- `next.config.ts`에서 특정 개인 주소를 제거한다.
- `localhost`와 `127.0.0.1`을 기본 `allowedDevOrigins` 항목으로 유지한다.
- `ALLOWED_DEV_ORIGINS`를 쉼표로 구분한 추가 Origin 목록으로 해석한다.
- 환경변수 미설정 시 추가 목록이 빈 배열이 되도록 한다.
- 빈 환경변수 항목을 필터링한다.
- 개인 셸 환경변수 설정을 전제로 LAN 또는 개인 네트워크 Origin의 개발 서버 HMR을
  검증한다.
- Issue #111의 수용 기준에 따라 lint, build, 개발 서버 및 HMR 동작을 검증한다.

### 제외

- 저장소에 실제 LAN IP, 개인 VPN/mesh 호스트명 또는 개인 네트워크 주소를 추가하지
  않는다.
- `~/.zshrc`, PowerShell 프로필 등 개인 셸 설정 파일은 수정하지 않는다.
- 운영 환경 CORS, Server Actions Origin 허용 목록, 방화벽, Docker 네트워크 설정은
  변경하지 않는다.
- 새로운 의존성 도입이나 Next.js 버전 업그레이드는 수행하지 않는다.
- `allowedDevOrigins` 외의 보안 헤더와 production 설정은 변경하지 않는다.

## 설계 방향

- 기본 목록은 `localhost`, `127.0.0.1`로 고정하고, 개인별 값만
  `process.env.ALLOWED_DEV_ORIGINS?.split(',').filter(Boolean) ?? []`에서 가져온다.
- 환경변수 목록은 기본 목록 뒤에 펼쳐 추가하며, 실제 값은 저장소 파일이나 계획서에
  기록하지 않는다.
- 변경 대상은 우선 `next.config.ts` 하나로 제한한다. 별도 애플리케이션 코드나
  production middleware를 추가하지 않는다.
- 개발 서버 검증은 Issue #111에 따른 포트 `10000 + 111 = 10111`을 사용한다.
  개발과 production start 확인 모두 포트 `10111`을 명시한다.
- 환경변수 미설정 상태와 개인 Origin 설정 상태를 분리해 확인하여 기본값과 주입값의
  동작을 각각 검증한다.

## 문서 위치 판단

이번 task는 제품·사용자·기여자·외부 통합·API·아키텍처·로드맵 문서를 생성하거나
수정하지 않는다. 개발 서버의 내부 설정만 변경하므로 공식 문서 루트 판단은
해당 없음이다. 작업 합의 문서는 하이퍼-워터폴 산출물인 `mydocs/plans/`에 둔다.

| 파일 | 분류 | 대상 독자 | 선택 위치 | 대안 위치 | 선택 이유 |
|---|---|---|---|---|---|
| `mydocs/plans/task_111.md` | 작업 산출물 | 에이전트·작업지시자 | `mydocs/plans/` | `docs/` | 제품 문서가 아닌 구현 전 승인용 수행계획서이므로 하이퍼-워터폴 계획서 위치를 사용한다. |
| 해당 없음 | 공식 제품 문서 | 사용자·기여자 | 해당 없음 | `docs/` | 이번 task는 사용자가 따라야 하는 제품 계약이나 운영 문서를 변경하지 않는다. |

## 예상 변경 파일

신규:

- `mydocs/plans/task_111.md`

수정:

- `next.config.ts`

이번 task 산출물:

- `mydocs/plans/task_111.md`
- `mydocs/plans/task_111_impl.md`
- `mydocs/working/task_111_stage{N}.md`
- `mydocs/report/task_111_report.md`

## 잠정 단계

- **Stage 1 — 개발 Origin 설정 일반화**
  - `next.config.ts`에 기본 로컬 Origin과 환경변수 기반 추가 Origin 처리를 구현한다.
  - 개인 주소가 소스에 남지 않고 환경변수 미설정 시 기본 목록이 유지되는지 확인한다.
- **Stage 2 — 정적·자동 검증**
  - lint와 build를 실행하고 설정 타입 및 기존 Next 설정과의 호환성을 확인한다.
  - 빈 항목 필터링과 개인 주소 비포함 여부를 소스 검색으로 검증한다.
- **Stage 3 — 개발 서버 통합 검증**
  - 포트 `10111`에서 환경변수 미설정 및 추가 Origin 설정 상태를 각각 확인한다.
  - 개발 서버 접근, HMR, cross-origin 차단 동작을 검토하고 통합 결과를 기록한다.

## 검증 계획

### 단계별 검증

- Stage 1
  - `git diff --check`
  - `rg -n -S "allowedDevOrigins|ALLOWED_DEV_ORIGINS" next.config.ts mydocs/plans/task_111.md`
  - `next.config.ts`에서 기본 Origin과 환경변수 조합을 코드 리뷰한다.
- Stage 2
  - `pnpm lint`
  - `pnpm build`
  - 환경변수 미설정 및 쉼표 빈 항목 입력의 결과를 확인한다.
- Stage 3
  - `pnpm dev -p 10111`
  - `pnpm start -p 10111`
  - 두 명령 모두 검증 후 종료하고, 포트 `10111`이 해제되었는지 확인한다.
  - 개인 주소는 명령 기록과 저장소 파일에 남기지 않고 로컬 셸 환경에서만 주입한다.

### 통합 검증

- `localhost`와 `127.0.0.1`이 환경변수 없이 기본 허용된다.
- `ALLOWED_DEV_ORIGINS`의 추가 값이 개발 서버 Origin 목록에 반영된다.
- 환경변수 미설정 시에도 기본 로컬 개발과 HMR이 정상 동작한다.
- 개인 주소가 저장소 파일에 하드코딩되지 않는다.
- `git status --short`가 PR 준비 전 빈 출력이다.
- `git diff --check`가 경고 없이 통과한다.

## 리스크

- **Origin 목록 형식 불일치**: 환경변수 값의 쉼표 구분이나 빈 항목 처리가 기대와
  다를 수 있다. 미설정, 단일 값, 복수 값, 빈 항목을 나누어 검증한다.
- **기본 localhost 회귀**: 환경변수 조합 과정에서 기본 로컬 Origin이 누락될 수 있다.
  `localhost`와 `127.0.0.1`을 수용 기준과 개발 서버 검증에 명시한다.
- **개인 주소 노출**: 검증 명령이나 문서에 실제 주소가 기록될 수 있다. 실제 값은
  셸 환경변수에서만 사용하고 소스·계획서·보고서에는 남기지 않는다.
- **개발 서버 보안 범위 확대**: 추가 Origin 허용은 개발 모드에만 적용되는지 확인하고,
  production build/start의 동작 변경이 없는지 함께 검증한다.

## 승인 요청 사항

- 기본 허용 목록을 `localhost`, `127.0.0.1`로 유지하는 방향
- 개인 개발 Origin을 `ALLOWED_DEV_ORIGINS` 환경변수에서만 주입하는 범위
- `next.config.ts` 단일 설정 파일 변경으로 제한하는 범위
- 개발 서버 검증 포트 `10111` 사용

승인되면 `task_111_impl.md`에서 단계별 산출물, 검증 명령, 커밋 메시지를 구체화한다.
