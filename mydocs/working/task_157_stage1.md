# Task #157 Stage 1 보고서

GitHub Issue: [#157](https://github.com/kdm1jkm/ttscore/issues/157)
구현계획서: [`task_157_impl.md`](../plans/task_157_impl.md)
Stage: 1

## 단계 목적

Stage 1은 pnpm 표준 명령 실행 전 실패를 현재 브랜치 기준으로 재현하고, 실패 원인이 workspace 설정·pnpm version·dependency 설치 상태 중 어디에 있는지 확정하는 단계다.

## 산출물

| 파일 | 변경 요약 |
|---|---|
| `mydocs/working/task_157_stage1.md` | pnpm 표준 명령 재현 결과, 설치 전 실패 원인, 설치 후 표준 `pnpm lint`·`pnpm build` 통과 결과를 기록했다. |

## 본문 변경 정도 / 본문 무손실 여부

제품 코드와 설정 파일은 수정하지 않았다. Stage 1에서는 `node_modules`가 없는 작업 트리에서 최초 실패를 재현했고, `corepack pnpm install --frozen-lockfile`로 dependency를 설치한 뒤 표준 명령을 다시 검증했다. 저장소 추적 파일은 이 보고서만 추가했다.

## 검증 결과

실행 명령:

```bash
pnpm --version && pnpm lint && pnpm build
corepack --version && corepack pnpm --version && pnpm install --frozen-lockfile
pnpm --version && pnpm lint && pnpm build
git diff --check
git status --short
```

결과:

- 최초 `pnpm --version`은 `9.15.3`이었다.
- 최초 `pnpm lint`는 실행 전 `biome` binary를 찾지 못해 실패했다. 핵심 출력: `'biome' is not recognized as an internal or external command` 및 `Local package.json exists, but node_modules missing, did you mean to install?`.
- `corepack --version`은 `0.35.0`, `corepack pnpm --version`은 `11.7.0`이었다.
- `corepack pnpm install --frozen-lockfile`은 lockfile up-to-date 상태로 dependency 462개를 설치했고 `Done ... using pnpm v11.7.0`으로 종료했다.
- 설치 후 표준 `pnpm --version && pnpm lint && pnpm build`는 통과했다.
  - `pnpm --version`: `9.15.3`
  - `pnpm lint`: `Checked 294 files ... No fixes applied.`
  - `pnpm build`: Next.js `16.2.10 (Turbopack)` production build 성공, static pages 6개 생성 성공.
- `git diff --check` 통과.
- `git status --short`는 Stage 1 보고서 작성 전 빈 출력이었다.

## 잔여 위험

- 현재 환경의 bare `pnpm`은 `packageManager`의 `pnpm@11.7.0`이 아니라 global `pnpm 9.15.3`이다. dependency 설치 후에는 표준 `pnpm lint`·`pnpm build`가 통과했지만, pnpm v11 자체 검증은 `corepack pnpm`으로 분리해 확인해야 한다.
- 최초 실패는 `pnpm-workspace.yaml`의 `packages` 누락이 아니라 dependency 미설치 상태와 global pnpm version 차이에서 재현됐다. Stage 2에서 source/config 수정 필요 여부를 다시 판단한다.

## 다음 단계 영향

- Stage 2는 불필요한 workspace/config 변경을 피하고, `corepack pnpm` 기준 frozen install 및 표준 lint/build 경로를 release gate로 정착할지 판단한다.
- direct binary equivalent는 Stage 1 기준 필요하지 않았다. 표준 `pnpm lint`와 `pnpm build`가 설치 후 통과했기 때문이다.

## 승인 요청

- 작업지시자가 최종보고서 작성까지 진행을 승인했으므로, Stage 1 산출물과 검증 결과를 기준으로 Stage 2로 진행한다.
