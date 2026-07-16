# Stage 2 완료 보고서 — Pretendard 전역 글꼴 매핑 적용

GitHub Issue: [#31](https://github.com/kdm1jkm/ttscore/issues/31)
구현계획서: [task_31_impl.md](../plans/task_31_impl.md)
Stage: 2

## 단계 목적

Hero를 포함한 42개 `font-mono` 사용처가 별도 시스템 모노스페이스 글꼴을 요청하지 않고, 프로젝트 기본 Pretendard와 같은 fallback 묶음을 사용하게 한다.

## 산출물

| 파일 | 변경 요약 |
|---|---|
| `src/app/globals.css` | 미사용 시스템 모노스페이스 변수 `--font-geist-mono`를 제거하고, Tailwind `--font-mono` 토큰을 `--font-sans-body`로 매핑했다. |
| `mydocs/working/task_31_stage2.md` | Stage 2 변경·검증 결과를 기록했다. |

## 본문 변경 정도 / 본문 무손실 여부

글꼴 계열 토큰 두 줄과 목적을 설명하는 주석 한 줄만 변경했다. 42개 컴포넌트의 `font-mono` 클래스, 글꼴 크기·두께·간격, 데이터·식별자 UI 구조는 수정하지 않았다.

## 검증 결과

실행 명령:

```powershell
rg -n -- '--font-geist-mono|--font-mono|--font-sans-body' src/app/globals.css
pnpm lint
git diff --check
```

결과:

- OK — 검색 결과에서 `--font-geist-mono`는 사라졌고, `--font-mono: var(--font-sans-body)`와 `--font-sans-body: var(--font-pretendard), Arial, Helvetica, sans-serif` 연결을 확인했다.
- OK — `pnpm lint`는 권한 확장 환경에서 `Checked 193 files`로 통과했다. 격리 환경의 패키지 데이터베이스 접근 오류는 코드·lint 오류가 아니며 재실행으로 해소했다.
- OK — `git diff --check`가 경고 없이 통과했다.

## 잔여 위험

- Pretendard 숫자 메트릭이 기존 시스템 모노스페이스와 달라 점수·번호의 폭, 줄바꿈 또는 셀 정렬이 달라질 수 있다.
- `font-mono` 클래스 이름은 데이터·식별자 유틸리티의 기존 역할을 나타내지만, 이제 물리적인 모노스페이스 글꼴을 뜻하지 않는다.

## 다음 단계 영향

- Stage 3에서 홈, 룸 설정·현황, 경기 입력·읽기 전용 화면을 데스크톱·모바일 폭으로 확인한다.
- 대표적인 기존 `font-mono` UI의 계산된 `font-family`와 Pretendard WOFF2 요청 성공 여부를 개발자 도구에서 확인한 뒤 로컬 서버를 종료한다.

## 승인 요청

- Stage 2 산출물과 검증 결과를 승인하면, Stage 3에서 화면 회귀 검증과 전체 자동 검증을 진행한다.
