# Task #176 Stage 5 보고서 — matrix 너비를 CSP 안전한 정적 CSS로 전환

GitHub Issue: [#176](https://github.com/kdm1jkm/ttscore/issues/176)
구현계획서: [`task_176_impl.md`](../plans/task_176_impl.md)
Stage: 5

## 단계 목적

Stage 4에서 확정한 production CSP 경로 차이를 제거한다. 참가자 수 기반 matrix 너비를 React inline style에서 Tailwind가 build-time에 생성하는 정적 CSS utility로 옮기고, 직접 진입·세부 입력 복귀·새로고침에서 같은 table geometry와 내부 overflow 계약이 유지되는지 자동·production 시나리오로 다시 검증한다.

## 산출물

| 파일 | 변경 요약 |
|---|---|
| `src/app/globals.css` | `matrix-members-1..64` safelist와 functional utility, aggregate width utility를 추가했다. |
| `src/app/r/[roomCode]/_matrix/room-matrix.tsx` | React inline style과 `CSSProperties`를 제거하고 참가자 수 기반 정적 utility class를 적용했다. |
| `src/app/r/[roomCode]/_matrix/room-matrix-view-data.ts` | UI width pixel 계산과 `tableSize` 반환을 제거했다. |
| `tests/ui/room-mobile-layout.test.ts` | CSP-safe stylesheet 소유권, safelist, class 연결, inline style 부재 계약을 추가했다. |
| `tests/domain/room/room-matrix-view-data.test.ts` | 제거된 UI pixel 계산 assertion을 정리하고 데이터·정렬 책임만 유지했다. |
| `mydocs/working/task_176_stage5.md` | 수정·자동 검증·production geometry와 정리 상태를 기록했다. |

제품·테스트 diff는 5 files, +38/-38 lines로 동일 규모 안에서 inline 계산을 stylesheet 계산으로 이동했다.

## 본문 변경 정도 / 본문 무손실 여부

table markup, cell data, 정렬, 점수 입력 링크, sticky 선수 열, 내부 horizontal scroll과 desktop aggregate 표시 계약은 유지했다. 너비 공식의 소유권만 React runtime에서 정적 stylesheet로 이동했으며 CSP 정책은 수정하지 않았다.

기존 공식은 다음과 같이 보존했다.

- comfort: `104px + participantCount × 136px + aggregateWidth`
- mobile minimum: `44px + participantCount × 72px`
- desktop minimum: `48px + participantCount × 112px + aggregateWidth`
- aggregate width: 표시 시 `304px`, 미표시 시 `0px`

## 검증 결과

실행 명령:

```bash
pnpm exec node --env-file-if-exists=.env --test tests/ui/room-mobile-layout.test.ts tests/ui/room-tabs.test.ts tests/domain/room/room-matrix-view-data.test.ts tests/http/content-security-policy.test.ts
pnpm lint
pnpm test
pnpm build
git diff --check
```

결과:

- OK — 표적 검증 9 tests, 4 suites, 9 pass, 0 fail
- OK — `pnpm lint`: 304 files checked, 오류 없음
- OK — `pnpm test`: 495 tests, 83 suites, 495 pass, 0 fail
- OK — `pnpm build`: Next.js 16.2.10 compile·TypeScript·page generation 완료
- OK — production CSS에 `.matrix-members-5`와 `.matrix-aggregate-columns`가 정적 rule로 생성됨
- OK — `.matrix-members-5`의 생성 결과가 mobile minimum `calc(44px + 5 * 72px)`, wide minimum `calc(48px + 5 * 112px + 304px)`를 보존함
- OK — `git diff --check` 경고 없음

### production 브라우저 시나리오

`pnpm local:final -- 176`, 5명 detailed 경기방에서 실제 matrix `M1` 링크와 세부 입력의 `돌아가기`를 사용했다.

| viewport | direct / returned / reloaded table width | wrapper client/scroll | document client/scroll | 결과 |
|---|---:|---:|---:|---|
| 320×700 | 404 / 404 / 404px | 298 / 404px | 320 / 320px | OK |
| 390×844 | 404 / 404 / 404px | 368 / 404px | 390 / 390px | OK |
| 620×844 | 586 / 586 / 586px | 586 / 586px | 620 / 620px | OK |
| 621×844 | 587 / 587 / 587px | 587 / 587px | 621 / 621px | OK |
| 667×375 | 633 / 633 / 633px | 633 / 633px | 667 / 667px | OK |
| 768×1024 | 734 / 734 / 734px | 734 / 734px | 768 / 768px | OK |
| 1000×900 | 966 / 966 / 966px | 966 / 966px | 1000 / 1000px | OK |

모든 경로에서:

- table inline `style` attribute 없음
- `matrix-members-5 matrix-aggregate-columns` class 동일
- `--matrix-min-width: calc(44px + 5 * 72px)` computed value 동일
- document `scrollX=0`, 바깥 Shell gutter 동일
- 320px·390px에서는 matrix wrapper만 horizontal overflow를 소유
- 1000px에서는 wide minimum `912px`가 적용되고 table이 wrapper에 맞춰 `966px`로 확장

정리 확인:

- OK — 포트 `10176` LISTENING 없음
- OK — `ttscore-local-final-176` 컨테이너와 network 없음
- OK — 격리 Edge headless session 종료

## 잔여 위험

- 저장소의 다른 inline UI 계산인 competition node 들여쓰기는 이번 결함의 직접 원인이 아니므로 Task #182로 분리했다.
- 앱 내 브라우저 연결 계층은 로컬 runtime 오류로 사용할 수 없어 설치된 Edge의 격리 headless profile과 DevTools Protocol로 geometry를 측정했다. production 앱·실제 브라우저 엔진·실제 사용자 동선은 동일하게 사용했다.

## 다음 단계 영향

- 구현계획의 정정 Stage 4~5가 완료됐다.
- 기존 최종보고서를 실제 CSP 원인, 정적 CSS 수정, 495/495 자동 검증, 7개 viewport production 결과로 교체한다.
- Task #182는 저장소 전체 인라인 UI 계산 규칙과 competition console 정리를 별도로 수행한다.

## 승인 요청

- 작업지시자가 Task #176 완료를 지시했으므로 Stage 5 검증 결과를 기준으로 정정 최종보고서 작성까지 연속 진행한다.
