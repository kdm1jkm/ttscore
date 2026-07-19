GitHub Issue: [#120](https://github.com/kdm1jkm/ttscore/issues/120)
구현계획서: [`task_120_impl.md`](../plans/task_120_impl.md)
Stage: 1

## 단계 목적

구현계획서 Stage 1에 따라 경기방 설정 화면의 대진 상태와 안내 문구가 실제 변형 노출 조건과 일치하도록 UI 계약을 고정한다. 참가자 수가 5명 이상일 때만 여러 경기 순서를 비교할 수 있다는 규칙을 도메인 테스트와 화면 소스 계약 테스트로 명시하고, 기존 draft 제출·방 번호 생성·접근성 경계를 보존한다.

## 산출물

| 파일 | 변경 요약 |
|---|---|
| `src/app/create/create-room-setup.tsx` | 대진 안내 문구를 실제 동작 기준인 5명 이상으로 수정하고 여러 경기 순서 비교로 설명 |
| `tests/create-room-flow.test.ts` | 새 안내 문구와 이전의 3명 기준 문구 부재를 검증 |
| `tests/domain/tournament/tournament.test.ts` | 참가자 수 0~6명에 대한 대진 변형 개수 경계를 `[1, 1, 1, 1, 1, 2, 2]`로 검증 |

## 본문 변경 정도 / 본문 무손실 여부

코드 작업으로 해당 없음. 대진 생성 API, draft 직렬화, 서버 액션, 방 번호 생성 시점, 기존 접근성 속성은 변경하지 않았다. 화면 문구와 테스트만 변경했다.

## 검증 결과

실행 명령:

```bash
node --env-file-if-exists=.env --test tests/create-room-flow.test.ts tests/domain/tournament/tournament.test.ts
pnpm lint
git diff --check
```

결과:

- OK: Node 테스트 39개 통과, 실패 0개.
- OK: `pnpm lint`에서 Biome 223개 파일 검사 완료, 오류 0개.
- OK: `git diff --check` 통과.
- 참고: 로컬 `.env`는 존재하지 않아 `--env-file-if-exists`가 환경 파일 없이 계속 실행되었다.

## 잔여 위험

- 전체 화면의 반응형 레이아웃, 시각적 계층, 선택 컨트롤 간 통일감은 다음 Stage에서 구현·검증해야 한다.
- 이번 단계는 정적 소스 및 도메인 계약 중심이므로 실제 브라우저의 모바일·확대·테마별 시각 검증은 아직 수행하지 않았다.

## 다음 단계 영향

- Stage 2는 `scheduleOptions.length > 1` 조건과 5명 기준 안내 문구를 기준으로 대진 설정 영역의 모바일 우선 레이아웃과 시각적 계층을 정돈한다.
- Stage 3에서 공유 대진 선택 컨트롤의 상태·접근성·터치 영역을 이 단계의 계약과 함께 검증한다.

## 승인 요청

- Stage 1 산출물과 검증 결과를 승인하면 다음 단계로 진행한다.
