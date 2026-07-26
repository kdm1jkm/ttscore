# Task #177 Stage 1 보고서 — 현황 레이아웃 보존 계약 고정

GitHub Issue: [#177](https://github.com/kdm1jkm/ttscore/issues/177)
구현계획서: [`task_177_impl.md`](../plans/task_177_impl.md)
Stage: 1

## 단계 목적

데스크톱 현황 surface를 변경하기 전에 기존 matrix의 정상 레이아웃 계약을 source test로 고정했다. 후속 구현이 matrix 내부 가로 scroll, 참가자 수 기반 폭, 960px 집계 전환, table semantic과 sticky 선수 열을 침범하지 않도록 회귀 경계를 만든다.

## 산출물

| 파일 | 변경 요약 |
|---|---|
| `tests/ui/room-status-layout.test.ts` | matrix scroll·폭 CSS 변수, 960px summary/aggregate 전환, table semantic·sticky 열 보존 계약 3개 추가 |

## 본문 변경 정도 / 본문 무손실 여부

제품 소스와 사용자 노출 문구는 변경하지 않았다. 기존 구현을 읽는 source test만 추가했으므로 API, 데이터, 정렬, 점수 입력과 화면 동작은 무손실이다.

## 검증 결과

실행 명령:

```bash
node --env-file-if-exists=.env --test tests/ui/room-status-layout.test.ts tests/ui/room-access-ui.test.ts tests/domain/room/room-matrix-view-data.test.ts
pnpm lint
git diff --check
```

결과:

- OK — targeted test 13개, suite 3개, pass 13, fail 0
- OK — `pnpm lint`: Biome 304 files, warning/error 0
- OK — `git diff --check`: 경고 없음
- 참고 — 분리 worktree에 없던 `node_modules`는 lockfile을 변경하지 않는 `pnpm install --offline --frozen-lockfile`로 구성했다.

## 잔여 위험

- source test는 구조·class 계약을 고정하지만 실제 시각 밀도와 page overflow를 판정하지 않는다. Stage 3의 실제 브라우저 검증이 필요하다.

## 다음 단계 영향

- Stage 2는 새 desktop stage wrapper만 추가하고, 이번에 고정한 matrix wrapper와 table 폭·960px 전환·sticky 열 구현은 변경하지 않는다.
- 작업지시자가 최종보고서까지 사전 승인했으므로 별도 대기 없이 Stage 2로 진행한다.

## 승인 요청

- Stage 1부터 최종보고서까지 사전 승인된 범위에 따라 Stage 2의 데스크톱 현황 테이블 스테이지 구현으로 진행한다.
