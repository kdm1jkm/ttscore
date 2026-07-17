# Task #42 Stage 4 완료 보고서 — 다중 세션 성능·수용 검증과 공식 문서화

GitHub Issue: [#42](https://github.com/kdm1jkm/ttscore/issues/42)
구현계획서: [`task_42_impl.md`](../plans/task_42_impl.md)
Stage: 4

## 단계 목적

Stage 2·3에서 구현한 DB SOT 기반 전체 증분 Realtime을 실제 두 브라우저 세션에서 수용 검증한다. 설정·진행 mutation, 동시 입력, replay, 네트워크 단절·복구와 DB snapshot 일치를 확인하고, 세부점수 50회의 DB 기준 시각→다른 화면 DOM 지연이 p95 250ms·최대 500ms 목표를 만족하는지 측정한다. 검증된 최종 경계를 공식 아키텍처와 기술 문서에 반영한다.

## 산출물

| 파일 | 변경 요약 |
|---|---|
| `docs/architecture.md` | DB SOT, 원자적 typed delta 발행, private receive-only 채널, revision 정렬, 정상 증분·DB recovery 경계를 공식화했다. |
| `mydocs/tech/task_42_realtime.md` | 최종 strict Broadcast insert 구현, 두 세션 수용 결과, 기준값 대비 50회 지연 결과를 기록했다. |
| `mydocs/orders/20260717.md` | Stage 4 완료보고서 승인 대기 상태로 갱신했다. |
| `mydocs/working/task_42_stage4.md` | Stage 4 수용·성능·자동 검증과 잔여 위험을 기록했다. |

반복 측정 전용 스크립트는 추가하지 않았다. 브라우저 두 탭의 실제 DOM을 관찰하고 격리 DB의 revision별 `realtime.messages.inserted_at`을 직접 대조하는 방식으로 요구 표본을 확보했으며, 제품 코드나 의존성을 늘릴 필요가 없었다.

## 본문 변경 정도 / 본문 무손실 여부

Stage 4에서 제품 소스·DB schema·event 계약은 변경하지 않았다. Stage 2·3 구현에서 결함이 발견되지 않아 승인된 10개 change kind, 13개 mutation, revision sequencer와 recovery 동작을 그대로 보존했다.

공식 아키텍처에는 기존 계층·런타임 경계 본문을 유지한 채 경기방 Realtime 일관성 절을 추가했다. Stage 1 기술 문서는 조사·기준 측정 원문을 보존하고, 구현 중 확정된 `realtime.send()` 대신 strict `realtime.messages` insert라는 실제 방식과 Stage 4 최종 결과를 보정·추가했다.

## 수용·성능 검증 결과

검증 환경:

- 동일 PC의 인앱 브라우저 2개 탭
- Next.js 16.2.10 local dev
- 기존 볼륨과 분리한 Compose 프로젝트 `ttscore-task42-stage4`
- 검증 후 개발 서버, 컨테이너, 네트워크, 전용 DB 볼륨을 모두 종료·제거

수용 결과:

- OK — 참가자 추가·삭제·이동·섞기·실력 변경, 경기 방식·핸디캡·세부점수 설정이 다른 탭에 증분 반영됐다.
- OK — 대진 생성, 세부점수 draft·clear·final, 승자 전용 결과 선택·교체, 경기방 완료가 다른 탭에 증분 반영됐다.
- OK — 일반 mutation 뒤 두 화면과 `public.rooms`의 member 순서, 설정, match 상태, room phase와 revision이 일치했다.
- OK — 생성 직후 revision을 제외하면 검증 방의 revision 증가와 Broadcast message가 1:1이었다.
- OK — 같은 경기에 두 탭이 동시에 +1을 입력해도 CAS retry 뒤 양쪽 화면과 DB가 4:0으로 수렴했다.
- OK — Realtime 컨테이너 중단 중 DB에 저장한 5:0이 재시작 후 두 화면에 복구됐다.
- OK — 새로고침의 최근 replay가 중복 적용되지 않았고 상태·경기 화면 이동 뒤 DB snapshot과 일치했다.
- OK — 자동 테스트가 미래 revision 선도착, 뒤늦은 연속 revision, 중복·과거 event, snapshot recovery를 검증했다.
- OK — 브라우저 console error·warning이 없었다.

세부점수는 M1 점수 `0 ↔ 1`을 50회 반복했다. 같은 transaction의 `realtime.messages.inserted_at`을 DB 기준 시각으로 사용하고 다른 탭 현황표의 DOM 변경 시각을 revision별로 짝지었다. DB 기준 시각은 commit보다 앞서 정해지므로 실제 commit 완료→DOM보다 보수적인 상한이다.

| 경로 | 표본 | 최소 | p50 | p95 | 최대 | 평균 | 250ms 초과 | 500ms 초과 |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| Stage 1 이전 UI 클릭 → 다른 탭 DOM | 50 | 285ms | 448ms | 3,291ms | 8,630ms | 1,729ms | 50 | 25 |
| Stage 4 DB 기준 시각 → 다른 탭 DOM | 50 | 13ms | 200ms | 227ms | 230ms | 194ms | 0 | 0 |

잠정 수용 기준 p95 250ms 이하·최대 500ms 이하를 모두 통과했다. 같은 50개 표본의 UI 클릭→다른 탭 DOM도 275~297ms였고, 정상 점수 입력 중 최초 navigation 외 RSC GET은 발생하지 않았다.

## 검증 결과

실행 명령:

```powershell
pnpm lint
pnpm test
pnpm build
pnpm verify
docker compose -p ttscore-task42-stage4 --env-file .env.local up -d --wait
pnpm supabase:verify
docker compose -p ttscore-task42-stage4 --env-file .env.local down --volumes
git diff --check
git status --short
```

결과:

- OK — Biome이 193개 파일을 검사했고 오류가 없었다.
- OK — 전체 테스트 172개가 통과했다.
- OK — Next.js production build와 `pnpm verify`가 통과했다.
- OK — 로컬 Supabase의 DB schema, 원자적 Broadcast RPC, anonymous auth, private receive-only Realtime 검증이 통과했다.
- OK — 격리 Compose 환경에서 실제 private Broadcast 수신, client 발행 거부, CAS miss 미발행, topic 불일치 rollback을 확인했다.
- OK — `git diff --check`가 경고 없이 통과했다.
- NOTE — `pnpm env:local`은 기존 `.env.local`을 감지해 의도대로 덮어쓰기를 거부했다. 기존 파일로 격리 환경과 통합 검증이 모두 통과했으며 안전상 `--force`는 사용하지 않았다.
- NOTE — 기본 Compose 프로젝트의 기존 볼륨을 보존하기 위해 `pnpm supabase:up/down` 대신 동등한 project-scoped Compose 명령을 사용했다.

## 잔여 위험

- 지연값은 같은 PC의 local dev·self-hosted Supabase 결과다. hosted 배포의 지역·네트워크·cold start 지연은 운영 관측으로 별도 확인해야 한다.
- private 채널과 receive-only RLS는 로컬 통합 검증을 통과했지만, hosted Supabase 운영 프로젝트의 `Allow public access` 비활성화는 배포 환경 설정에서 확인해야 한다.
- short replay는 최근 5분·최대 25개다. 더 큰 공백은 의도대로 DB snapshot recovery를 사용하므로 최종 일관성은 유지되지만 추가 RSC 비용이 든다.

## 다음 단계 영향

- Stage 1~4 구현과 수용 검증이 모두 끝났다. 다음 단계는 `task-final-report` 절차로 전체 결과 보고서 작성, 최종 검증·커밋, `publish/task42` push와 `main` 대상 PR 생성을 수행한다.
- hosted 배포 전 운영 Realtime public access 비활성화와 실제 배포 지연 관측 항목을 최종 보고서의 운영 체크로 넘긴다.

## 승인 요청

- Stage 4 산출물과 검증 결과를 승인하면 최종 보고서 작성과 PR 게시 단계로 진행한다.
