# Task #176 Stage 4 보고서 — production CSP 기준 원인 정정

GitHub Issue: [#176](https://github.com/kdm1jkm/ttscore/issues/176)
구현계획서: [`task_176_impl.md`](../plans/task_176_impl.md)
Stage: 4

## 단계 목적

기존 Stage 1~3과 최종보고서가 `html min-width`와 document scroll restoration을 핵심 원인으로 판정했지만 작업지시자의 `local/task176` 재검증에서 증상이 지속됐다. 같은 production 환경을 다시 구성해 직접 진입·세부 입력 복귀·새로고침의 matrix table computed style을 비교하고, 실제 최초 차이 레이어와 수정 경계를 정정한다.

## 산출물

| 파일 | 변경 요약 |
|---|---|
| `mydocs/plans/task_176_impl.md` | Stage 4 재진단과 Stage 5 CSP 안전 정적 CSS 전환 계획을 추가했다. |
| `mydocs/working/task_176_stage4.md` | 기존 오진, production 실측, 실제 원인과 후속 Task #182 분리 근거를 기록했다. |

## 본문 변경 정도 / 본문 무손실 여부

기존 Stage 1~3 보고서는 당시 조사 과정의 기록으로 보존했다. 잘못된 결론을 소급 삭제하지 않고 Stage 4에서 명시적으로 무효화했으며, 제품 소스는 이 단계에서 수정하지 않았다.

## 검증 결과

실행 명령:

```bash
pnpm exec node --env-file-if-exists=.env --test tests/ui/room-mobile-layout.test.ts tests/http/content-security-policy.test.ts
git diff --check
```

결과:

- OK — 표적 자동 검증 5 tests, 2 suites, 5 pass, 0 fail
- OK — production CSP 테스트가 `style-src 'self' 'nonce-…'`의 strict 정책을 유지함을 확인
- OK — `git diff --check` 경고 없음
- OK — 5명 detailed 경기방, 390×844 모바일 에뮬레이션에서 실제 경로 차이를 재현

production 실측:

| 상태 | wrapper client/scroll | table computed width | CSS 변수 적용 |
|---|---:|---:|---|
| client transition 직후 | 353 / 404px | 404px | `--matrix-min-width: 404px` 적용 |
| 세부 입력에서 복귀 | 353 / 404px | 404px | 적용 |
| 새로고침 | 353 / 353px | 353px | inline attribute는 존재하지만 CSP로 computed value 무효 |

확정 원인:

- `RoundRobinMatrix`는 참가자 수 기반 `--matrix-comfort-width`, `--matrix-min-width`, `--matrix-wide-min-width`를 React `style` 속성으로 출력한다.
- production 응답의 strict CSP는 nonce 없는 style attribute를 허용하지 않으므로 최초 서버 렌더와 새로고침에서는 세 변수가 계산 스타일에 반영되지 않는다.
- client navigation과 history 복귀에서는 React가 DOM style property를 다시 설정해 변수가 적용되므로 table이 353px에서 404px로 달라진다.
- 기존 `html min-width` 제거는 narrow desktop scrollbar 조건의 document overflow를 줄이지만, 작업지시자가 제보한 경로별 table 너비 차이의 핵심 원인은 아니다.

정리 확인:

- OK — production 앱 포트 `10176` LISTENING 없음
- OK — `ttscore-local-final-176` 컨테이너와 network 제거
- OK — 검증용 Edge headless session 종료
- OK — `git status --short`에는 승인된 계획·보고서 변경만 존재

## 잔여 위험

- 현재 production에서는 matrix의 inline CSS 변수가 CSP에 따라 경로별로 다르게 적용되므로 Stage 5 수정 전까지 결함이 남아 있다.
- 저장소의 다른 inline UI 계산인 competition node 들여쓰기는 Task #176 범위에 포함하지 않고 후속 Task #182에서 다룬다.

## 다음 단계 영향

- Stage 5는 CSP 정책을 완화하지 않고 matrix의 참가자 수 기반 너비 계산을 Tailwind functional utility와 정적 stylesheet로 옮긴다.
- 기존 table width 공식, 내부 horizontal scroll, sticky 선수 열, table semantics는 유지한다.
- production 직접 진입·복귀·새로고침에서 동일한 computed width와 CSS 변수 값을 확인한 뒤 최종보고서를 정정한다.

## 승인 요청

- 작업지시자가 Task #176 완료를 지시했으므로 승인된 Stage 4 원인 정정 범위에 따라 Stage 5로 연속 진행한다.
