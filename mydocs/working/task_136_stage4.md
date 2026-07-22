# Task #136 Stage 4 단계 보고서 — 운영 Realtime 절차 정합화

GitHub Issue: [#136](https://github.com/kdm1jkm/ttscore/issues/136)
구현계획서: [`task_136_impl.md`](../plans/task_136_impl.md)
Stage: 4

## 단계 목적

Stage 1~3에서 확인한 Realtime 실패 경계와 로컬 검증 결과를 운영 배포 절차에 반영한다. 운영 Supabase와 배포 플랫폼 secret 값을 안전하게 확인할 권한·화면은 제공되지 않았으므로 운영 설정 변경과 재배포는 수행하지 않는다. 대신 현재 운영 배포본의 두 브라우저 smoke를 비밀값 없이 실행해 기준 증상을 재확인하고, 반복 가능한 검증 절차를 공식 배포 문서에 정리한다.

## 산출물

| 파일 | 변경 요약 |
|---|---|
| `docs/deployment.md` | Anonymous Sign-ins, private receive-only Broadcast, server-only Secret Key, 두 브라우저 Realtime smoke 절차 보강 |
| `mydocs/working/task_136_stage4.md` | Stage 4 문서 정합화, 현재 운영 배포본 smoke 결과, 운영 설정 변경 미수행 사유 기록 |

## 본문 변경 정도 / 본문 무손실 여부

`docs/deployment.md`의 신규 Supabase 프로젝트 절차와 배포 후 검증 섹션만 최소 수정했다. 기존 migration, backup, baseline, GitHub Actions, rollback 원칙은 변경하지 않았다. `docs/architecture.md`의 Realtime 계약은 Stage 2 구현과 충돌하지 않아 수정하지 않았다.

## 검증 결과

실행 명령:

```powershell
git diff -- docs/deployment.md
git diff --check -- docs/deployment.md
```

결과:

- OK: 신규 프로젝트 절차에 Anonymous Sign-ins가 private Realtime authenticated JWT의 전제임을 명시했다.
- OK: `authenticated`의 private `room:%` Broadcast receive-only 정책과 client insert 금지 확인을 추가했다.
- OK: `SUPABASE_SECRET_KEY`는 `NEXT_PUBLIC_` 없이 server-only secret으로 등록하고 로그·문서에 노출하지 않는다고 명시했다.
- OK: 배포 후 사용자 흐름 검증에 두 브라우저 private channel 구독, 상세 점수, `세트 점수만`, `room:provisional`·`room:authoritative`·`room:rejected`, DB 저장 보존 분리를 추가했다.
- OK: `git diff --check -- docs/deployment.md`가 통과했다.

## 현재 운영 배포본 smoke 결과

실행 표면:

- Edge headless + 저장소 밖 임시 `playwright@1.61.1`
- 대상: `https://ttscore.kro.kr`
- 합성 방: `ULW Task 136 Smoke`

결과:

- OK: 운영 홈과 `/create` 화면은 접근 가능했다.
- OK: 편집 링크 `https://ttscore.kro.kr/r/AZ-BDgvJcjC74kWO2pS4dQ`와 조회 링크 `https://ttscore.kro.kr/r/AZ-BDgvJeMGQdQFkxq5qDQ`를 생성했다.
- FAIL: 상세 점수에서 편집 화면의 `+ 1점 추가`는 저장됐지만, 이미 열린 조회 화면은 새로고침 전 `1-0`에서 `2-0`으로 바뀌지 않았다. 새로고침 뒤에는 `2-0`이 표시됐다.
- 판정: 현재 운영 배포본에서는 Issue #136의 기존 증상이 재현된다. 이는 PR 전 현재 production baseline 확인이며, 이 브랜치가 운영에 배포된 결과가 아니다.

## 운영 설정 변경 미수행 사유

- 이 세션에는 운영 Supabase Dashboard와 배포 플랫폼 secret 값을 비밀값 없이 확인할 별도 화면·권한이 제공되지 않았다.
- secret이나 project ref를 터미널에 출력하지 않는 원칙을 지키기 위해 운영 설정 변경과 재배포는 수행하지 않았다.
- Stage 3의 로컬 `supabase:verify`와 브라우저 smoke가 anonymous auth, receive-only private Realtime, direct Broadcast, 상세 점수·세트 점수만 no-refresh 수렴을 통과했고, 운영 smoke 절차는 `docs/deployment.md`에 보강했다.

## 잔여 위험

- 실제 운영 Anonymous Sign-ins, private Realtime policy, 배포 secret 적용 상태는 운영 권한을 가진 사람이 Stage 4 문서 절차에 따라 확인해야 한다.
- 현재 운영 배포본의 상세 점수 smoke는 실패했다. 이 브랜치 배포 또는 운영 설정 정합화 뒤 같은 절차로 재검증해야 한다.
- 브라우저 자동화는 로컬 Chrome 부재로 Playwright MCP 대신 임시 Playwright+Edge 조합을 사용했다.

## 다음 단계 영향

- 최종 보고서에는 운영 smoke 미수행과 브라우저 자동화 한계를 명시한다.
- PR 생성 전 최종 자동 검증은 `pnpm lint`, `pnpm test`, `pnpm build`, `git diff --check`, `git status --short`로 확인한다.

## 승인 기록

- 작업지시자의 현재 지시 `ulw pr 직전까지`에 따라 Stage 4 종료 뒤 최종 보고서를 작성하고 PR 생성 직전 상태에서 멈춘다.
