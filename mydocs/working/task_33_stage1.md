# Task #33 Stage 1 보고서 — 공식 방식과 정리 대상 확정

GitHub Issue: [#33](https://github.com/kdm1jkm/ttscore/issues/33)
구현계획서: [`task_33_impl.md`](../plans/task_33_impl.md)
Stage: 1

## 단계 목적

Next.js 16.2.10 설치본의 로컬 폰트 안내를 확인하고, 현재 Pretendard 자산·참조·도구 설정을 조사해 Stage 2의 이전 경로와 Stage 3의 정리 대상을 확정한다.

## 산출물

| 파일 | 변경 요약 |
|---|---|
| `mydocs/plans/task_33_impl.md` | 조사에서 확인한 `biome.json`의 `public/web` CSS 제외 규칙을 Stage 3 정리 대상으로 보완했다. |
| `mydocs/working/task_33_stage1.md` | 공식 가이드 판정, 자산·참조 조사 결과와 다음 단계 영향을 기록했다. |

## 본문 변경 정도 / 본문 무손실 여부

코드와 폰트 자산은 변경하지 않았다. 구현계획서에는 Stage 3에서 삭제할 `public/web/`와 함께 더 이상 유효하지 않을 `biome.json` 제외 규칙을 명시하는 최소 보정만 했다.

## 검증 결과

실행 명령:

```powershell
pnpm install --frozen-lockfile
Get-ChildItem node_modules/next/dist/docs -Recurse -File | Where-Object { $_.FullName -match 'font' } | Select-Object -ExpandProperty FullName
rg -n "next/font/local|--font-pretendard|Pretendard|public/web|\.woff2?|\.ttf|\.otf" src public
git diff --check
```

결과:

- OK — `pnpm install --frozen-lockfile`가 잠금 파일 변경 없이 완료됐다. 설치본은 Next.js 16.2.10이다.
- OK — `node_modules/next/dist/docs/01-app/01-getting-started/13-fonts.md`와 `01-app/03-api-reference/02-components/font.md`를 확인했다. 로컬 폰트 파일은 `app` 안에 둘 수 있고, `src`는 `localFont` 호출 파일 기준 상대 경로로 해석된다. 변수 폰트, `weight` 범위, `display: "swap"`, CSS 변수 사용은 현재 설계와 호환된다.
- OK — 활성 로딩 경로는 `src/app/layout.tsx`의 `next/font/local` 한 곳이며, `src/app/globals.css`는 `--font-pretendard`만 소비한다. `public/web/`의 CSS·WOFF·WOFF2 자산은 이 검색에서 선언 내부 외 사용 지점이 없었다.
- OK — `public/web/`에는 CSS 3개, WOFF 18개, WOFF2 19개로 총 40개 파일(24,576,911바이트)이 있다. 이 중 활성 변수 폰트는 Stage 2에서 유지하고 나머지는 Stage 3에서 제거한다.
- OK — 저장소 전체 검색에서 `/web/`의 런타임 참조는 `src/app/layout.tsx` 하나였다. `biome.json`의 `!public/web/**/*.css` 규칙은 제거할 CSS만을 위한 도구 설정이므로 Stage 3 정리 대상에 추가했다.
- OK — 보고서 작성 전 `git diff --check`가 경고 없이 통과했다.

## 잔여 위험

- 저장소 밖에서 `/web/` 공개 URL을 직접 사용했는지는 저장소 검색만으로 확정할 수 없다. 현재 확인 가능한 코드·문서에는 계약 근거가 없지만, Stage 3 삭제 전 다시 확인한다.
- 브라우저 렌더링은 아직 검증하지 않았다. Stage 2의 경로 갱신 후 Stage 3에서 개발·프로덕션 환경을 모두 확인한다.

## 다음 단계 영향

- Stage 2는 계획대로 `public/web/variable/woff2/PretendardVariable.woff2`를 `src/app/fonts/PretendardVariable.woff2`로 이동하고, `src/app/layout.tsx`의 `src`를 `./fonts/PretendardVariable.woff2`로 갱신한다.
- `weight: "45 920"`, `display: "swap"`, `--font-pretendard`와 `globals.css`의 Tailwind 연결은 유지한다.
- Stage 3은 `public/web/` 삭제와 함께 `biome.json`의 `!public/web/**/*.css` 제외 규칙을 제거한다.

## 승인 요청

- Stage 1의 공식 가이드 판정과 정리 대상 보완을 승인하면 Stage 2의 활성 변수 폰트 이전·`layout.tsx` 참조 갱신으로 진행한다.
