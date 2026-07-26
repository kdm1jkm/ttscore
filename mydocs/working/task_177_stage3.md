# Task #177 Stage 3 보고서 — 실제 뷰포트 및 전체 회귀 검증

GitHub Issue: [#177](https://github.com/kdm1jkm/ttscore/issues/177)
구현계획서: [`task_177_impl.md`](../plans/task_177_impl.md)
Stage: 3

## 단계 목적

Stage 2의 데스크톱 보조 surface를 실제 소규모·다인원 경기방에서 검증하고, 넓은 흰 여백이 보조 표면으로 전환되는지와 모바일·태블릿 회귀가 없는지 확인했다. 최초 브라우저 확인에서 matrix card 자체가 여전히 전체 폭을 차지하는 문제를 발견해, 960px 이상에서만 card wrapper가 table의 실제 콘텐츠 폭을 감싸도록 최소 보정했다.

## 산출물

| 파일 | 변경 요약 |
|---|---|
| `src/app/r/[roomCode]/_matrix/room-matrix.tsx` | 960px 이상에서 matrix card를 `fit-content`·가운데 정렬로 제한하고 기존 full-width·overflow 구조는 하위 폭에서 유지 |
| `tests/ui/room-status-layout.test.ts` | desktop matrix card의 `fit-content`·max-width·mobile full-width 보존 계약 추가 |

## 본문 변경 정도 / 본문 무손실 여부

matrix scroll wrapper에 responsive width utility 3개만 추가했다. table과 셀 DOM, 참가자 수 기반 table style, sticky 열, 결과 링크, 정렬·집계·점수 입력 로직, 사용자 문구는 변경하지 않았다.

## 검증 결과

실행 명령:

```bash
pnpm lint
pnpm test
pnpm build
git diff --check
```

브라우저 검증:

```text
Task 포트: 10177
fixture: 3명 소규모 방, 6명 다인원 방
뷰포트: 320, 375, 768, 959, 960, 1024, 1280, 1440px
확인: desktop surface 위계, matrix 폭, page/matrix overflow, 960px 전환, sticky 열, 정렬, 결과 링크
```

결과:

- OK — `pnpm lint`: Biome 304 files, warning/error 0
- OK — `pnpm test`: 495 tests, 83 suites, pass 495, fail 0
- OK — Next.js 16.2.10 production build와 TypeScript·static page generation 통과
- OK — `git diff --check`: 경고 없음
- OK — 3명·1280px: stage 1248px, matrix card 708px, 좌우 muted 영역 약 270px, page overflow 0
- OK — 6명·960px: stage 928px, matrix 902px, table 901px, summary 숨김, page overflow 0
- OK — 320px: matrix client 298px / scroll 356px로 내부 가로 scroll 유지, page overflow 없음
- OK — 375px: matrix client 338px / scroll 356px로 내부 가로 scroll 유지, page overflow 없음
- OK — 768px·959px: stage 시각 효과 없음, padding 0, 모바일 집계표 노출
- OK — 960px·1024px: muted stage와 12px padding 활성화, 모바일 집계표 숨김
- OK — 1280px·1440px: 20px padding과 콘텐츠 폭 중심 matrix card 유지
- OK — 6명 방의 결과 링크 30개, sticky header 7개, `순위순`·`선수순` pressed 전환과 복원 확인
- OK — 보정된 production 실행 이후 새 browser warning/error 없음
- OK — browser tab·viewport override, 포트 10177 listener, `ttscore-local-final-177` 컨테이너·네트워크, 검증용 `.env.local` 정리 완료

## 잔여 위험

- 앱에 theme 전환 UI가 없어 blue·mono·dark theme 실제 스크린샷은 만들지 못했다. 구현은 기존 `muted`·`border`·`card` semantic token만 사용했고 전체 color token test가 통과했다.
- `pnpm local:final -- 177`은 새 worktree에서 `.env.local` 생성 전에 production build를 수행해 첫 실행의 클라이언트 Supabase 공개 환경값이 누락됐다. 검증은 환경값 생성 → local Supabase → build → start 순서로 다시 실행해 완료했으며, 실행 스크립트 순서 문제는 제품 UI 범위 밖의 후속 후보로 남긴다.

## 다음 단계 영향

- 구현계획의 모든 Stage가 완료됐으며 최종 결과보고서에 수용 기준별 결과와 실행 순서 잔여 위험을 반영한다.
- 원격 push, PR 게시와 merge는 이번 승인 범위에 포함되지 않는다.

## 승인 요청

- 작업지시자가 최종보고서까지 사전 승인했으므로 Stage 3 산출물과 최종 결과보고서를 묶어 최종 로컬 커밋한다.
