# Task #190 Stage 3 완료 보고서

GitHub Issue: [#190](https://github.com/kdm1jkm/ttscore/issues/190)
구현계획서: [`task_190_impl.md`](../plans/task_190_impl.md)
Stage: 3

## 단계 목적

Stage 1·2에서 변경한 데스크톱 세부입력 UI를 전체 자동 검증과 실제 브라우저 시나리오로 확인하고, 데스크톱·태블릿·모바일·낮은 높이에서 기존 입력 흐름과 반응형 동작이 유지되는지 확정한다.

## 산출물

| 파일 | 변경 요약 |
|---|---|
| `mydocs/working/task_190_stage3.md` | 자동 검증, 실제 화면·입력 시나리오, 서버·Docker 정리 결과를 기록했다. |

Stage 1·2 코드에 추가 보정이 필요하지 않아 제품 코드와 테스트 파일은 Stage 3에서 수정하지 않았다.

## 본문 변경 정도 / 본문 무손실 여부

코드 변경이 없는 검증 단계이므로 해당 없다. 실제 브라우저에서 세트 선택, 양측 점수, 경기 조작 section의 접근 가능한 이름과 버튼 상태가 유지되는지 확인했다.

## 검증 결과

실행 명령:

```powershell
pnpm lint
pnpm test
pnpm build
pnpm env:local
pnpm supabase:up -- -p ttscore-supabase-190
pnpm supabase:verify -- -p ttscore-supabase-190
pnpm dev -p 10190
git diff --check
git status --short
```

결과:

- OK — `pnpm lint`: 310개 파일을 검사했고 수정·오류 없이 통과했다.
- OK — `pnpm test`: 전체 518개 테스트가 통과했다(`pass 518`, `fail 0`).
- OK — `pnpm build`: Next.js 16.2.10 production build, TypeScript, 6개 static page 생성이 모두 통과했다.
- OK — `pnpm supabase:verify -- -p ttscore-supabase-190`: JSONB v1→v4, Auth, Realtime·Broadcast, partition-independent 저장 검증이 종료 코드 0으로 통과했다.
- OK — 포트 `10190`의 Next.js 개발 서버에서 로컬 경기방을 만들고 세부입력 화면에 진입했다.
- OK — `1440×900`, `1024×768`, `768×900`, `390×844`, `1024×520` viewport에서 잘림·가로 오버플로 없이 레이아웃을 확인했다.
- OK — `1024px` 이상에서는 세트·상태와 점수 입력이 왼쪽 작업 영역, 경기 조작이 오른쪽 20rem 도구 레일로 그룹화됐다. `1024×520`에서도 점수 카드와 모든 조작 버튼이 한 화면 안에 유지됐다.
- OK — `768px`, `390px`에서는 데스크톱 2열 규칙이 적용되지 않고 기존 세로 입력 흐름과 하단 조작 배치가 유지됐다.
- OK — `알파 1점 추가`를 실행한 뒤 접근 가능한 점수 수정 버튼 이름과 세트 표시가 각각 `현재 1점`, `1:0`으로 갱신됐다.
- OK — 브라우저 console warning/error는 0건이었다.
- OK — 브라우저 viewport override를 초기화하고 검증 탭을 닫았다. 포트 `10190` listener가 없고 `docker compose ls --format json` 결과가 `[]`임을 확인했다.
- OK — `git diff --check`가 경고 없이 통과했고 보고서 작성 전 작업 트리가 clean이었다.

초기 환경 조치:

- worktree에 의존성이 없어 `pnpm install --frozen-lockfile --offline`로 잠금파일과 로컬 pnpm 캐시만 사용해 설치했다.
- 최초 `supabase:verify`는 프로젝트 이름 인자 누락으로 사용법 오류가 발생했으며, 계획된 `ttscore-supabase-190`을 명시해 재실행 후 통과했다.
- 로컬 검증 중 Realtime publisher의 `CHANNEL_ERROR` 경고로 화면에 실시간 반영 지연 안내가 표시됐지만 점수 저장·화면 갱신은 정상 동작했고, Supabase 검증과 브라우저 console은 통과했다.

## 잔여 위험

- 로컬 Realtime publisher 경고는 이번 UI 변경과 무관하며 저장·입력 흐름에는 영향을 주지 않았지만, 여러 기기 간 즉시 반영 자체는 이번 수동 시나리오에서 확인하지 않았다.
- 실제 사용자 환경의 200% browser zoom과 개별 보조기술 음성 출력은 소스 계약과 viewport 확인으로 대체했다.

## 다음 단계 영향

- 모든 구현 Stage가 완료됐다. 최종 결과보고서에서 수용 기준, 변경 파일, 정량 비교, 단계별 검증을 통합한다.
- PR 게시·merge는 최종 결과보고서 승인 이후 별도 절차로 남긴다.

## 승인 요청

- 작업지시자의 “최종보고서까지 승인” 지시에 따라 Stage 3 산출물과 검증 결과를 확정하고 최종 결과보고서 작성으로 진행한다.
