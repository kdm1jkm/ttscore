# 단계 보고서

GitHub Issue: [#70](https://github.com/kdm1jkm/ttscore/issues/70)

구현계획서: [`task_70_impl.md`](../plans/task_70_impl.md)

Stage: 3

## 단계 목적

참가자 관리 UI에 선택적 소속 입력과 표시를 연결하고, 동명이인을 기존 순서 번호와 UUID 기반 동작으로 구분할 수 있게 한다. v3 JSONB member 계약과 안정 식별 원칙을 공식 아키텍처 문서에 반영한다.

## 산출물

| 파일 | 변경 요약 |
|---|---|
| `src/app/r/[roomCode]/_controls/room-add-member-form.tsx` | 선택적 `소속` input을 추가하고 `organization` autocomplete, 40자 제한, 성공 후 입력 초기화와 반응형 grid를 적용했다. |
| `src/app/r/[roomCode]/_controls/room-participants-control.tsx` | 소속이 있을 때만 이름 아래 보조 텍스트로 표시하고, 기존 순서 번호·UUID 기반 관리 동작은 유지했다. |
| `docs/architecture.md` | UUIDv7 안정 식별자, 동명이인 허용, 선택적 `affiliation` metadata와 빈 값 생략 규칙을 v3 JSONB 계약에 기록했다. |

## 본문 변경 정도 / 본문 무손실 여부

기존 UI의 색상·버튼·표 구조와 관리 동작을 유지하면서 입력 form의 열만 확장했다. 소속은 기존 이름 아래 보조 텍스트로 표시해 모바일 표의 열을 늘리지 않았고, UUID를 화면에 노출하지 않는다. 공식 문서는 기존 내용을 재작성하지 않고 v3 aggregate와 안정 식별 섹션에 계약 설명만 추가했다.

## 검증 결과

실행 명령:

```bash
pnpm lint
pnpm test
pnpm build
git diff --check
```

결과:

- OK: `pnpm lint`가 207개 파일을 검사하고 `No fixes applied`로 종료했다.
- OK: `pnpm test` 전체 테스트 266건 통과, 실패 0건.
- OK: `pnpm build`가 Next.js 16.2.10 Turbopack production build, TypeScript, static page generation을 모두 완료했다.
- OK: `git diff --check`가 통과했다.

## 잔여 위험

- 실제 브라우저의 다양한 viewport에서 입력 grid와 참가자 표를 사람이 확인하는 인수 테스트는 배포 전 추가 확인이 필요하다.

## 다음 단계 영향

- 모든 구현 Stage가 완료되었으므로 다음 단계는 최종 보고서 작성, 최신 `origin/main` rebase, `publish/task70` 게시와 PR 절차다.
- 공식 문서의 `affiliation` 설명은 현재 schemaVersion·SQL metadata column을 변경하지 않는 구현과 일치한다.

## 승인 요청

- Stage 3 산출물과 전체 검증 결과를 승인하면 최종 보고서 및 PR 절차로 진행한다.
