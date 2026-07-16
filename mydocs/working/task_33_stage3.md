# Task #33 Stage 3 보고서 — 미사용 폰트 자산 제거와 통합 검증

GitHub Issue: [#33](https://github.com/kdm1jkm/ttscore/issues/33)
구현계획서: [`task_33_impl.md`](../plans/task_33_impl.md)
Stage: 3

## 단계 목적

활성 변수 폰트가 앱 소스에서 번들되는 상태를 유지한 채, 더 이상 사용하지 않는 `public/web/` Pretendard CSS·WOFF·WOFF2 자산과 그 전용 Biome 제외 규칙을 제거하고 개발·프로덕션 환경에서 폰트 로딩을 검증한다.

## 산출물

| 파일 | 변경 요약 |
|---|---|
| `public/web/` | Stage 2에서 이동한 활성 파일을 제외한 미사용 Pretendard CSS·WOFF·WOFF2 39개 파일(22,519,223바이트)을 제거했다. |
| `biome.json` | 삭제된 `public/web` CSS만을 위한 `!public/web/**/*.css` 제외 규칙을 제거하고 Biome 형식에 맞게 배열을 정리했다. |
| `mydocs/working/task_33_stage3.md` | 자산 제거, 정적·빌드·브라우저 검증과 최종 보고 단계 영향을 기록했다. |

## 본문 변경 정도 / 본문 무손실 여부

애플리케이션 코드와 활성 `src/app/fonts/PretendardVariable.woff2` 파일은 Stage 3에서 변경하지 않았다. `biome.json`은 삭제된 경로의 제외 규칙만 제거했으며, 나머지 파일 포함 정책은 유지했다.

## 검증 결과

실행 명령:

```powershell
rg -n "public/web|pretendardvariable\.css|pretendard-subset\.css|PretendardVariable\.woff2" . --glob '!node_modules' --glob '!\.next'
pnpm lint
pnpm build
git diff --check
```

결과:

- OK — 저장소 전체 검색의 `public/web` 결과는 수행계획서와 Stage 1·2 보고서의 과거 기록뿐이다. `src`, `public`, `biome.json`을 대상으로 한 추가 검색은 `NO_LIVE_OLD_PATH_REFERENCES`를 반환했다.
- OK — `pnpm lint`가 193개 파일을 수정 없이 통과했다. 처음 발견된 `biome.json` 배열 형식 오류는 Biome 제안 형식으로 보정한 뒤 재실행해 통과했다.
- OK — `pnpm build`가 Next.js 16.2.10 Turbopack production build, TypeScript 검사, 4개 정적 페이지 생성을 모두 통과했다.
- OK — 개발 서버와 production 서버에서 `/`을 직접 열고 각각 새로고침했다. 네 번의 확인 모두 계산된 본문 글꼴이 `pretendard, "pretendard Fallback", Arial, Helvetica, sans-serif`였고, `/_next/static/media/PretendardVariable-s.p.0ztvx5mb7lxp4.woff2` 요청이 관찰됐으며 콘솔 오류는 없었다.
- OK — 검증용 개발·production 서버를 모두 종료했고 포트 3000은 `PORT_3000_CLOSED` 상태다.
- OK — `git diff --check`가 경고 없이 통과했다.

## 잔여 위험

- 저장소 밖에서 삭제된 `/web/` 정적 URL을 직접 사용했다면 해당 요청은 더 이상 제공되지 않는다. 저장소 코드·문서·설정에서 그런 공개 계약 근거는 발견되지 않았다.
- 브라우저 검증은 홈 화면과 새로고침을 대상으로 했다. 경기방 URL은 같은 Root Layout과 폰트 정의를 공유하므로 같은 번들 경로를 사용하지만, 실제 방 데이터가 필요한 상호작용은 이번 범위에서 검증하지 않았다.

## 다음 단계 영향

- 구현 Stage 1~3이 모두 완료됐다. 작업지시자 승인 후 `task-final-report` 절차로 최종 결과보고서, 오늘할일 완료 처리, 최종 검증 요약과 PR 게시를 진행한다.

## 승인 요청

- Stage 3의 미사용 자산·Biome 설정 정리와 통합 검증 결과를 승인하면 최종 결과보고서와 PR 게시 절차로 진행한다.
