# Stage 1 완료 보고서 — 전역 글꼴 토큰 영향 확인

GitHub Issue: [#31](https://github.com/kdm1jkm/ttscore/issues/31)
구현계획서: [task_31_impl.md](../plans/task_31_impl.md)
Stage: 1

## 단계 목적

설치된 Next.js 16.2.10의 로컬 폰트 가이드와 현재 글꼴 토큰을 확인해, 모든 `font-mono` 사용처를 컴포넌트별로 바꾸지 않고 Pretendard로 통합할 수 있는지 검증한다.

## 산출물

| 파일 | 변경 요약 |
|---|---|
| `node_modules/` | `pnpm install --frozen-lockfile`로 검증 환경을 복원했다. Git 추적 대상이 아니다. |
| `node_modules/next/dist/docs/01-app/01-getting-started/13-fonts.md` | `next/font/local`의 로컬 WOFF2 경로, Root Layout 적용, 가변 폰트 사용 권장 사항을 확인했다. 변경하지 않았다. |
| `src/app/layout.tsx` | `PretendardVariable.woff2`를 `next/font/local`로 한 번 로드하고 CSS 변수로 Root Layout에 제공함을 확인했다. 변경하지 않았다. |
| `src/app/globals.css` | `--font-mono`가 시스템 모노스페이스 묶음을 가리키고 있음을 확인했다. Stage 2 변경 대상이다. |
| `mydocs/working/task_31_stage1.md` | Stage 1 조사·검증 결과를 기록했다. |

## 본문 변경 정도 / 본문 무손실 여부

제품 소스와 기존 문서는 수정하지 않았다. 의존성 복원으로 로컬 검증 환경만 준비했고, Stage 1 산출물은 이 보고서 하나다.

## 검증 결과

실행 명령:

```powershell
pnpm install --frozen-lockfile
rg -n -- 'next/font/local|--font-sans-body|--font-mono|font-mono' src
git diff --check
```

결과:

- OK — `pnpm install --frozen-lockfile`는 lockfile 변경 없이 `Already up to date`로 완료됐다.
- OK — 설치된 Next.js 16.2.10 가이드에서 `next/font/local`의 로컬 파일 경로는 호출 파일 기준으로 해석되고, Root Layout에서 전역 적용할 수 있음을 확인했다. 현재 Pretendard 가변 WOFF2 구성은 이 방식과 일치한다.
- OK — `src/app/globals.css`의 `--font-mono`는 `--font-geist-mono` 시스템 글꼴 묶음을 가리키며, 19개 컴포넌트의 42개 `font-mono` 인스턴스가 이 단일 토큰을 공유한다.
- OK — `git diff --check`가 경고 없이 통과했다.

## 잔여 위험

- Pretendard의 숫자 폭은 기존 시스템 모노스페이스와 달라 점수·번호의 줄바꿈이나 셀 폭이 달라질 수 있다. Stage 3에서 대표 화면을 데스크톱·모바일 폭으로 확인한다.
- `font-mono` 클래스 이름은 유지되지만 Stage 2 이후 별도 시스템 글꼴을 요청하지 않는다. 이 의도는 전역 토큰 정의로 명시한다.

## 다음 단계 영향

- Stage 2는 `src/app/globals.css`에서 미사용 `--font-geist-mono`를 제거하고, `--font-mono`를 기존 `--font-sans-body` Pretendard 묶음으로 매핑한다.
- 42개 컴포넌트의 클래스·크기·두께·간격은 수정하지 않는다.

## 승인 요청

- Stage 1 산출물과 검증 결과를 승인하면, Stage 2에서 전역 `--font-mono` 토큰을 Pretendard로 매핑한다.
