# Task #33 Stage 2 보고서 — 활성 변수 폰트 이전과 참조 갱신

GitHub Issue: [#33](https://github.com/kdm1jkm/ttscore/issues/33)
구현계획서: [`task_33_impl.md`](../plans/task_33_impl.md)
Stage: 2

## 단계 목적

Stage 1에서 확인한 Next.js 16.2.10의 로컬 폰트 방식에 따라 활성 Pretendard 변수 폰트를 `src/app/fonts/`로 이전하고, Root Layout의 `next/font/local` 상대 경로를 앱 소스 기준으로 명확히 한다.

## 산출물

| 파일 | 변경 요약 |
|---|---|
| `src/app/fonts/PretendardVariable.woff2` | 기존 활성 변수 폰트를 바이트 변경 없이 이전했다. SHA-256은 이전·이후 모두 `9599F12FD42FC0BCE1CD50B47A0C022E108D7AA64DD0D1BB0ED44F3282D900B4`다. |
| `src/app/layout.tsx` | `localFont`의 `src`를 `./fonts/PretendardVariable.woff2`로 갱신했다. |
| `mydocs/working/task_33_stage2.md` | 이동 무결성, 참조, 정적 검사 결과와 다음 단계 영향을 기록했다. |

## 본문 변경 정도 / 본문 무손실 여부

폰트 파일 내용은 변경하지 않았다. `localFont`의 `weight: "45 920"`, `display: "swap"`, CSS 변수 `--font-pretendard`와 Root Layout의 변수 적용 방식도 그대로 유지했다. 따라서 `globals.css`와 Tailwind의 `--font-sans-body` 연결은 변경되지 않는다.

## 검증 결과

실행 명령:

```powershell
Get-FileHash 'src\app\fonts\PretendardVariable.woff2' -Algorithm SHA256
rg -n "next/font/local|PretendardVariable|--font-pretendard|public/web/variable" src public
pnpm lint
git diff --check
```

결과:

- OK — 이전 파일과 이동 후 파일의 SHA-256이 동일해 폰트 바이트가 보존됐다.
- OK — `src/app/layout.tsx`는 새 `./fonts/PretendardVariable.woff2`만 `localFont`에 전달하고, `src/app/globals.css`는 기존 `--font-pretendard`를 계속 소비한다.
- OK — `public/web/variable/pretendardvariable.css`의 내부 상대 경로만 남아 있다. 이 CSS는 애플리케이션에서 가져오지 않으며 Stage 3에서 해당 디렉터리 전체와 함께 제거한다.
- OK — `pnpm lint`가 193개 파일을 검사했고 수정 없이 통과했다.
- OK — `git diff --check`가 경고 없이 통과했다.

## 잔여 위험

- 정리 전의 `public/web/variable/pretendardvariable.css`는 이제 존재하지 않는 이전 파일 경로를 가리킨다. 애플리케이션에서는 불러오지 않지만 Stage 3 완료 전에는 직접 URL 접근 시 유효하지 않다.
- 개발·프로덕션 브라우저에서 실제 로딩을 아직 확인하지 않았다. Stage 3에서 미사용 자산 제거 뒤 통합 검증한다.

## 다음 단계 영향

- Stage 3에서 `public/web/`의 CSS·WOFF·WOFF2 자산을 제거하고, `biome.json`의 `!public/web/**/*.css` 제외 규칙도 삭제한다.
- 제거 전·후 잔존 참조를 재검색한 뒤 `pnpm lint`, `pnpm build`, 개발·프로덕션 직접 접근과 새로고침으로 폰트 적용을 검증한다.

## 승인 요청

- Stage 2의 활성 폰트 이전과 참조 갱신, 정적 검증 결과를 승인하면 Stage 3의 미사용 폰트 자산 제거와 통합 검증으로 진행한다.
