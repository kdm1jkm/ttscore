# Stage 3 완료 보고서 — 전역 Pretendard 글꼴 회귀 검증

GitHub Issue: [#31](https://github.com/kdm1jkm/ttscore/issues/31)
구현계획서: [task_31_impl.md](../plans/task_31_impl.md)
Stage: 3

## 단계 목적

전역 `font-mono` 토큰의 Pretendard 매핑이 홈·룸·경기 UI에 적용될 수 있는지 확인하고, 자동 검증·운영 빌드·데스크톱·모바일 수동 검증으로 레이아웃 회귀를 점검한다.

## 산출물

| 파일 | 변경 요약 |
|---|---|
| `mydocs/orders/20260717.md` | Task #31 상태를 Stage 3 완료 및 최종 결과보고서 승인 대기로 갱신했다. |
| `mydocs/working/task_31_stage3.md` | Stage 3의 검증 결과와 작업지시자가 승인한 수동 검증 한계를 기록했다. |

## 본문 변경 정도 / 본문 무손실 여부

Stage 3에서 제품 소스는 수정하지 않았다. Stage 2의 `src/app/globals.css` 전역 토큰 변경을 대상으로 검증만 수행했다. 로컬 `.env.local`, Docker 컨테이너와 개발 서버는 Git 추적 대상이 아니며 검증 뒤 종료했다.

## 검증 결과

실행 명령:

```powershell
pnpm test
pnpm build
git diff --check
git status --short
```

결과:

- OK — `pnpm test`는 160개 테스트를 모두 통과했다.
- OK — `pnpm build`는 Next.js 16.2.10의 컴파일, TypeScript 검사, 정적 페이지 생성을 모두 통과했다.
- OK — 로컬 개발 서버의 홈 화면에서 데스크톱 1440×900과 모바일 390×844 폭을 확인했다. Hero의 계산된 `font-family`는 두 폭 모두 `pretendard, "pretendard Fallback", Arial, Helvetica, sans-serif`였고, Pretendard WOFF2 요청도 관찰됐다. 제목의 `scrollWidth`와 `clientWidth`가 동일해 가로 오버플로가 없었다.
- LIMIT — 룸 설정·현황·경기 입력·읽기 전용 화면은 로컬 Supabase 검증 환경 문제로 수동 확인하지 못했다. 기본 DB 포트 `54322`의 바인딩 제한, 다른 로컬 스택과의 대체 포트 경합, 새 DB 볼륨에서의 서비스 역할 초기화 불안정이 원인이었다. 작업지시자가 이 검증 한계를 기록한 상태로 Stage 3을 완료하는 것을 승인했다.
- OK — `git diff --check`가 경고 없이 통과했고, `git status --short`는 이 Stage 커밋 전 보고서·오늘할일 산출물만 표시한다.

## 잔여 위험

- 룸·경기 화면의 실제 계산 글꼴과 숫자 폭은 로컬 Supabase 환경이 정상화된 뒤 별도 수동 확인이 필요하다. 다만 해당 화면의 42개 `font-mono` 사용처는 모두 검증된 단일 `--font-mono` 토큰을 통해 Pretendard 묶음을 상속한다.
- `font-mono` 클래스는 데이터·식별자 유틸리티 이름으로 남아 있지만, 물리적 모노스페이스 글꼴을 뜻하지 않는다.

## 다음 단계 영향

- 최종 결과보고서에는 전역 토큰 변경, 통과한 자동·홈 수동 검증, 작업지시자가 승인한 룸·경기 수동 검증 한계를 분리해 기록한다.
- 로컬 Supabase 환경 복구는 폰트 변경과 별개인 검증 환경 이슈이므로, 필요하면 별도 task로 원인과 재발 방지를 다룬다.

## 승인 요청

- Stage 3 산출물과 승인된 검증 한계를 검토하면 최종 결과보고서·PR 게시 단계로 진행한다.
