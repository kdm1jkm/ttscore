# Task #177 최종 보고서 — 데스크톱 현황 테이블 주변 여백 개선

GitHub Issue: [#177](https://github.com/kdm1jkm/ttscore/issues/177)

## 작업 요약

- 대상 이슈: #177
- 단계 수: 3
- 작업 목적: 데스크톱 현황 테이블 주변의 넓고 단조로운 흰 여백을 참가자 수에 대응하는 matrix card와 semantic 보조 표면으로 재구성한다.

현황 table의 데이터·정보 위계·정렬·결과 링크를 유지하면서, 960px 이상에만 muted table stage를 추가했다. matrix card는 실제 table 콘텐츠 폭을 감싸고 가운데 배치되며, 다인원 표는 사용 가능한 폭까지 확장된다. 960px 미만에서는 기존 full-width matrix·내부 가로 scroll·모바일 집계표 구조를 유지한다.

## 변경 파일 목록과 영향 범위

| 경로 | 변경 요약 | 영향 범위 |
|---|---|---|
| `src/app/r/[roomCode]/_room/room-view-sections.tsx` | 960px 이상에서 활성화되는 muted·border·responsive padding table stage 추가 | 현황 탭의 데스크톱 공간 구성 |
| `src/app/r/[roomCode]/_matrix/room-matrix.tsx` | 데스크톱 matrix card를 table 콘텐츠 폭으로 감싸고 가운데 정렬 | 소규모·다인원 matrix 폭과 주변 표면 관계 |
| `tests/ui/room-status-layout.test.ts` | scroll·폭·960px 전환·semantic·sticky 보존 계약 4개 추가 | 현황 레이아웃 회귀 검증 |
| `mydocs/plans/task_177.md`, `task_177_impl.md` | 승인 범위와 3개 Stage 구현·검증 계획 기록 | Hyper-Waterfall 계획 산출물 |
| `mydocs/working/task_177_stage1.md`~`task_177_stage3.md` | 단계별 변경과 검증·위험 기록 | Hyper-Waterfall 단계 산출물 |

## 문서 위치 검증

제품·사용자·기여자·외부 통합·API·아키텍처·로드맵 공식 문서는 변경하지 않았다. 이번 UI 변경의 계획·단계·결과만 수행계획서가 선택한 Hyper-Waterfall 작업 산출물 위치에 기록했다.

| 파일 | 계획된 위치 | 실제 위치 | 결과 | 근거 |
|---|---|---|---|---|
| 수행·구현계획서 | `mydocs/plans/` | `mydocs/plans/task_177.md`, `task_177_impl.md` | OK | 승인된 범위와 Stage 계획 기록 |
| 단계 보고서 | `mydocs/working/` | `mydocs/working/task_177_stage1.md`~`stage3.md` | OK | 3개 Stage 결과 기록 |
| 최종 보고서 | `mydocs/report/` | `mydocs/report/task_177_report.md` | OK | 장기 보관용 수용 기준·검증 기록 |
| 공식 제품 문서 | 변경 없음 | 변경 없음 | OK | 사용자 동작과 외부 계약 변경 없음 |

## 변경 전·후 정량 비교

| 지표 | 변경 전 | 변경 후 |
|---|---|---|
| 3명·1280px matrix card 폭 | 전체 가용 폭 약 1206px | 실제 table 폭 기준 약 708px |
| 3명·1280px table 주변 표현 | 흰 card 내부 좌우 약 216px씩 단조로운 여백 | muted stage 좌우 약 270px씩 의도적인 보조 표면 |
| desktop stage | 없음 | 960px 이상 muted surface·border·12px padding, 1280px 이상 20px padding |
| 모바일 stage 영향 | 해당 없음 | 959px 이하 배경 투명·border 0·padding 0 |
| 320px matrix overflow | 기존 내부 scroll | client 298px / scroll 356px, 내부 scroll 유지 |
| 대표 뷰포트 page overflow | 미측정 | 320·375·768·959·960·1024·1280·1440px 모두 0 |
| 신규 UI 계약 test | 없음 | `room-status-layout.test.ts` 4개 |
| 최종 자동 테스트 | 기준선 491개 | 495/495 통과 |
| 제품·test diff | 0 | 3 files, +88/-9 lines |

## 검증 결과

| 수용 기준 | 결과 |
|---|---|
| 일반 데스크톱에서 테이블 주변의 흰 여백이 방치된 공간처럼 보이지 않는다. | OK — 3명·1280px에서 708px matrix card를 1248px muted stage 중앙에 배치하고 좌우 약 270px를 보조 표면으로 구성 |
| table 가독성과 기존 정보 위계를 보존한다. | OK — table·thead·tbody·sticky 7개와 참가자·집계 열 순서 유지, 6명 960px 화면 직접 확인 |
| 정렬과 결과 진입 기능을 유지한다. | OK — `선수순`·`순위순` pressed 전환·복원, 6명 결과 링크 30개 확인 |
| 내부 가로 scroll과 page overflow 계약을 유지한다. | OK — 320·375px 내부 scroll 유지, 8개 대표 폭에서 page overflow 0 |
| 모바일 레이아웃을 회귀시키지 않는다. | OK — 959px 이하 stage 시각 효과 없음, 768px 이하 기존 모바일 집계표 노출 |
| 기존 theme와 접근성 계약을 보존한다. | OK — semantic `muted`·`border`·`card` token만 사용, focus·color token·reduced motion 관련 전체 test 통과 |
| 관련 UI·전체 자동 검증과 production build가 통과한다. | OK — targeted 24/24, 전체 495/495, Biome 304 files, Next.js 16.2.10 build 통과 |
| 검증 자원을 로컬에서 폐기한다. | OK — browser·viewport, 10177 listener, Compose project·network, `.env.local` 제거 확인 |

### 단계별 검증 결과

- Stage 1: [task_177_stage1.md](../working/task_177_stage1.md) — matrix scroll·폭·960px 전환·sticky 보존 계약, targeted 13/13
- Stage 2: [task_177_stage2.md](../working/task_177_stage2.md) — desktop muted stage 구현, targeted 24/24와 lint 통과
- Stage 3: [task_177_stage3.md](../working/task_177_stage3.md) — 소규모·다인원 8개 폭 브라우저 검증, 전체 495/495와 production build 통과

## 잔여 위험과 후속 작업

### 잔여 위험

- blue·mono·dark theme는 앱 내 전환 UI가 없어 실제 브라우저 스크린샷을 만들지 못했다. 기존 semantic token과 자동 color contract로 검증했다.
- `local:final`은 `.env.local`을 build 뒤에 생성하므로 공개 환경값이 없는 새 worktree의 첫 production bundle에서 Realtime 구독이 실패할 수 있다. 이번 UI 검증은 올바른 순서로 재실행해 완료했다.

### 후속 작업 후보

- `scripts/local-final.mjs`의 실행 순서를 환경값 생성 → build → Compose/start로 조정하고 새 worktree 회귀 test를 추가하는 별도 task를 검토한다.

## 작업지시자 승인 요청

- 최종보고서까지 승인된 범위의 구현·검증·로컬 커밋을 완료한다.
- 원격 push, `publish/task177` 생성, PR 게시와 merge는 별도 명시 지시 전에는 진행하지 않는다.
