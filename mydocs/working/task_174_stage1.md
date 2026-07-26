# Task #174 Stage 1 보고서 — 대상 화면 UX 계약과 회귀 경계 고정

GitHub Issue: [#174](https://github.com/kdm1jkm/ttscore/issues/174)
구현계획서: [`task_174_impl.md`](../plans/task_174_impl.md)
Stage: 1

## 단계 목적

홈, `/create`, 경기방 현황·경기, 세부 점수 입력·점수판의 현재 구현을 기준선으로 확인하고 Stage 2~4의 변경 범위와 보존해야 할 동작 계약을 고정했다. 행사·대회 콘솔, 도메인 계산, Server Action, Realtime 계약은 구현 범위 밖임을 재확인했다.

## 산출물

| 파일 | 변경 요약 |
|---|---|
| `mydocs/working/task_174_stage1.md` | 화면별 현재 구조, 변경·불변 계약, Next.js 문서 확인, baseline 검증 결과 기록 |

제품 소스와 테스트는 변경하지 않았다. `pnpm install --frozen-lockfile`로 worktree 의존성만 복원했으며 `package.json`과 `pnpm-lock.yaml`은 변경되지 않았다.

## UX 감사 결과

### 홈·설정

- `ResourceLauncher`는 행사·대회 form을 홈에 항상 펼쳐 두고 `운영 단위`, `독립 생성 · 연결 불변`, `자식 대회` 같은 구현 중심 문구를 노출한다.
- `/create`는 상단과 제출 action 앞에서 방 번호·공유 링크 생성 시점을 중복 안내한다.
- Stage 2는 홈의 기본 경기방 만들기 흐름을 유지하면서 고급 운영 form을 native disclosure에 넣고, `/create`는 단일 안내 문구 외 UI를 변경하지 않는 것으로 고정했다.

### 현황·경기

- 현황은 semantic matrix, sticky 선수 열, 내부 가로 scroll과 모바일 집계표를 사용한다.
- 경기는 semantic table, sticky match·result 열, 세트 mini card와 결과 입력·보기 링크를 사용한다.
- Stage 3은 표 구조, 정보 순서, 상태 판정과 입력 동작을 유지하고 spacing·alignment·surface·touch/focus만 가볍게 보정하는 것으로 고정했다.

### 세부 점수 입력·점수판

- 입력 화면의 세트 rail과 화면 utility가 같은 상단 grid에 결합되어 있고, 큰 4:3 점수 입력 card와 하단 action이 viewport별로 공간을 경쟁한다.
- 현재 점수판은 입력 화면의 세트 rail·utility를 재사용하고 양 선수 점수를 독립 card로 표시한다.
- Stage 4는 입력 화면을 상단 탐색·세트 rail, 상태, compact 점수 control, 하단 보조·진행 action으로 분리한다.
- 점수판은 편집 control 없이 선수명·현재 점수·세트·서브를 하나의 통합 보드로 표시한다. `read/write` 같은 내부 용어는 visible copy로 사용하지 않는다.

## 보존 계약

- 행사·대회 생성 Server Action, `useActionState`, pending·오류 `aria-live`
- `/create` draft, 참가자·대진 설정, 경기 시작 제출과 방 코드 미생성 경계
- room tab·sort·share·matrix 상태, match table·set editor와 결과 입력·보기 링크
- detailed score save/sync, 점수 증감·keypad, 서브·좌우 교체, 다음 세트 계산
- local scoreboard 전환, view access, 완료 경기 fallback, fullscreen과 browser back fallback
- winner-only 승자 선택, guidance, 완료 결과와 synthetic score 부재
- event·competition 콘솔 소스와 업무 흐름 무변경

## Next.js 로컬 문서 확인

worktree의 Next.js 버전은 `16.2.10`이며 다음 로컬 공식 문서를 확인했다.

- `node_modules/next/dist/docs/01-app/03-api-reference/01-directives/use-client.md`
- `node_modules/next/dist/docs/01-app/01-getting-started/05-server-and-client-components.md`
- `node_modules/next/dist/docs/01-app/02-guides/forms.md`
- `node_modules/next/dist/docs/01-app/01-getting-started/11-css.md`
- `node_modules/next/dist/docs/03-architecture/accessibility.md`

기존 `ResourceLauncher` Client boundary와 Server Action form을 유지하고, component styling은 Tailwind utility를 우선하며, page title·semantic HTML·ARIA·focus 계약을 보존하는 기준을 다음 단계에 적용한다.

## 본문 변경 정도 / 본문 무손실 여부

제품 코드·테스트·공식 문서는 무변경이다. 구현계획서에서 승인된 범위를 현재 소스와 테스트에 대조한 감사 기록만 새 단계 보고서로 작성했다.

## 검증 결과

실행 명령:

```bash
node --env-file-if-exists=.env --test tests/create-room-flow.test.ts tests/event-competition-ui.test.ts tests/ui/room-access-ui.test.ts tests/ui/scoreboard-fullscreen.test.ts tests/ui/winner-only-ux-acceptance.test.ts
pnpm lint
git diff --check
```

결과:

- OK — targeted baseline: 23 tests, 4 suites, pass 23, fail 0
- OK — `pnpm lint`: Biome 301 files, warning/error 0
- OK — `git diff --check`: 경고 없음
- OK — Next.js `16.2.10`과 위 5개 로컬 문서 경로·제목 확인
- OK — 제품 소스·테스트·lockfile 무변경

최초 sandbox 실행에서는 pnpm hardlink의 `react/index.js` 읽기가 `EPERM`으로 차단되어 scoreboard fullscreen test process가 실패했다. 동일 테스트 명령을 승인된 파일 읽기 권한으로 재실행해 23/23 통과했으며 코드·테스트 실패는 아니었다.

## 잔여 위험

- Stage 3의 시각 보정은 브라우저 viewport에서 판단해야 하므로 source contract 테스트만으로 완료하지 않는다.
- Stage 4는 shared `MatchSetStrip`을 winner-only도 사용하므로 API 변경 시 winner-only acceptance test와 실제 화면을 함께 확인해야 한다.
- local fixture와 브라우저에서 재현하지 못한 실시간 네트워크 상태는 성공으로 기록하지 않는다.

## 다음 단계 영향

- Stage 2는 `ResourceLauncher` 내부에서만 native disclosure를 구현하고 상위 page를 Client Component로 바꾸지 않는다.
- `/create`는 승인된 단일 안내 문구 외 className·control·draft를 변경하지 않는다.
- 행사·대회 콘솔 파일은 Stage 2 산출물에 포함하지 않는다.

## 승인 요청

- Stage 1의 UX 감사, 보존 계약과 baseline 검증 결과를 승인하면 Stage 2 홈 고급 운영 메뉴와 설정 문구 정돈으로 진행한다.
