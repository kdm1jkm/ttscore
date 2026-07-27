# Task #189 Stage 3 완료 보고서 — 통합 접근성·지속성 검증

GitHub Issue: [#189](https://github.com/kdm1jkm/ttscore/issues/189)
구현계획서: [`task_189_impl.md`](../plans/task_189_impl.md)
Stage: 3

## 단계 목적

지원 테마의 핵심 색 대비를 자동 계약으로 고정하고, 전체 정적 검증과 production build,
포트 10189 운영 브라우저에서 테마 적용·지속·CSP·주요 화면을 통합 확인한다. 검증 후 앱
서버와 Task 전용 Compose project가 남지 않게 정리한다.

## 산출물

| 파일 | 변경 요약 |
|---|---|
| `src/app/globals.css` | 기본 primary 위 흰색 글자의 WCAG AA 대비를 확보하도록 초록 포인트를 `#0f7f5b`로 조정하고, dark 배경을 중립 흑연색 체계로 보정 |
| `src/components/ttscore/theme-selector.tsx` | light·dark 선택 원의 표면색을 실제 테마 토큰과 일치시킴 |
| `tests/ui/color-tokens.test.ts` | light·blue·mono·dark의 본문·보조문구·primary control 대비 4.5:1 이상 및 dark 배경 회귀 검사 추가 |

## 본문 변경 정도 / 본문 무손실 여부

코드 작업이므로 문서 본문 무손실 여부는 해당 없다. 기존 테마 상태·저장·DOM 적용 API와
선택 UI 구조는 보존했다. 기본 초록은 시각적 계열을 유지한 채 접근성 기준을 충족하도록
명도만 낮췄으며, blue·mono 토큰은 변경하지 않았다. 사용자 피드백에 따라 dark는 네이비
색조를 제거하고 page `#111315`, panel `#181b1f`, muted panel `#22262b`의 중립 흑연색
체계로 변경했으며 블루는 accent에만 남겼다.

## 검증 결과

실행 명령:

```bash
pnpm lint
pnpm test -- tests/ui/theme-preferences.test.ts tests/ui/theme-selector.test.ts tests/ui/color-tokens.test.ts tests/http/content-security-policy.test.ts
pnpm build
pnpm local:final -- 189
git diff --check
```

보조 검증:

```bash
pnpm exec tsc --noEmit
docker compose -p ttscore-local-final-189 ps -q
netstat -ano | Select-String -Pattern ':10189\s+.*LISTENING'
```

결과:

- OK — Biome lint가 314개 파일을 오류 없이 검사했다.
- OK — 저장소 전체 527개 테스트가 통과했다. 신규 대비 검사는 네 명시 테마와 system이
  해석하는 light·dark의 페이지 글자, 보조 글자, primary control 조합을 4.5:1 이상으로
  검증한다.
- OK — TypeScript `--noEmit`과 Next.js 16.2.10 production build가 통과했다. 모든 App
  Router 경로가 dynamic server rendering 경로로 생성됐다.
- OK — `pnpm local:final -- 189`가 production build, `.env.local` 생성, Task 전용 Supabase,
  `next start -p 10189`를 실행했고 `/`와 `/create`가 정상 응답했다.
- OK — 운영 브라우저에서 system/light/dark/blue/mono를 차례로 선택해
  `data-theme-preference`, `data-theme`, `.dark`, `--ui-accent`가 각각 일치함을 확인했다.
  system은 테스트 브라우저의 dark 설정을 따라 `#60a5fa`를 적용했다.
- OK — mono 선택 후 새로고침에도 `data-theme-preference="mono"`, `data-theme="mono"`,
  `--ui-accent: #334155`가 유지됐다. 검증 종료 전 UI로 system 선택을 복원했다.
- OK — 홈과 경기방 설정 화면에서 선택기가 노출되고 선택 테마가 유지됐다. 경기 입력·
  점수판은 Stage 2에서 전체 화면 조작부 보호를 위해 선택기만 숨기는 계약을 자동 검증한다.
- OK — 운영 브라우저의 CSP, nonce hydration, 테마 전환 과정에서 warning/error가 0건이었다.
- OK — 사용자 피드백 보정 후 개발 브라우저에서 dark의 계산값이 page `#111315`, panel
  `#181b1f`, muted panel `#22262b`임을 확인하고 화면을 시각 검수했다. warning/error는
  0건이었다.
- 참고 — `local:final`은 host `next start`를 foreground로 유지하므로 실행 도구의 240초
  제한으로 wrapper가 종료됐다. 남은 PID가 이 worktree의 `next start -p 10189`임을 확인해
  종료하고 `docker compose -p ttscore-local-final-189 down --remove-orphans`를 실행했다.
  이후 port 10189 listener와 Compose 잔여 container가 모두 없음을 확인했다.
- OK — `git diff --check`가 경고 없이 통과했다.

## 잔여 위험

- 실제 OS 색상 설정을 실행 중에 전환하는 수동 시나리오는 브라우저 제어 환경에서 시스템
  설정 변경을 지원하지 않아 수행하지 않았다. `matchMedia` change listener 등록·해제와
  system 해석은 자동 테스트로 검증했다.
- 행사·대회·실제 경기방 데이터 화면은 별도 테스트 데이터를 만들지 않았다. 모든 화면은
  Root Layout과 의미 색상 토큰을 공유하며, 홈·경기방 설정 및 Stage 2 mobile 화면에서 전역
  적용을 확인했다.

## 다음 단계 영향

- 구현 Stage는 모두 완료됐다. 승인 후 최종 결과보고서 작성, clean·통합 검증, PR 게시를
  `task-final-report` 절차로 진행한다.

## 승인 요청

- Stage 3 산출물과 검증 결과를 승인하면 최종 결과보고서 및 PR 단계로 진행한다.
