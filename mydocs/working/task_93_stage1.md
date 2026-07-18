# Task #93 Stage 1 완료보고서 — 공식 문서로 기술 세부사항 정리

GitHub Issue: [#93](https://github.com/kdm1jkm/ttscore/issues/93)
구현계획서: [`task_93_impl.md`](../plans/task_93_impl.md)
Stage: 1

## 단계 목적

README에서 줄일 기술 운영 세부사항의 공식 진실 원천을 먼저 확정하고, README를 간결하게 만들더라도 실행·환경·데이터·Realtime 관련 정보가 사라지지 않도록 기존 `docs/` 문서를 보완한다.

## 산출물

| 파일 | 변경 요약 |
|---|---|
| `docs/deployment.md` | 로컬 개발·로컬 Supabase 준비와 종료, 비영속 DB·환경파일 정책, `local:final`, 타스크별 Next.js port와 종료 기록 기준을 공식 배포·운영 문서에 추가했다. |
| `docs/architecture.md` | 변경 없음. 디렉터리 책임, JSONB 저장 계약, Realtime 일관성과 구조 검증이 이미 README에서 이동할 세부사항의 공식 진실 원천을 충분히 포함함을 확인했다. |
| `mydocs/working/task_93_stage1.md` | Stage 1의 책임 매핑, 변경 범위, 검증 결과와 다음 단계 영향을 기록했다. |

## 본문 변경 정도 / 본문 무손실 여부

README 본문은 아직 삭제하거나 재작성하지 않았다. 현재 README의 로컬 Supabase·`local:final`·타스크 port 세부사항은 `docs/deployment.md`에 대응 내용을 추가했고, 데이터 저장·JSONB·Realtime·디렉터리 책임 세부사항은 기존 `docs/architecture.md`에서 확인했다. 따라서 다음 Stage에서 README를 축약할 때 연결할 공식 문서 위치가 확보되어 있다.

## 검증 결과

실행 명령:

```powershell
rg -n '^#{1,3} |pnpm |SUPABASE|Realtime|JSONB|포트|migration' README.md docs/architecture.md docs/deployment.md package.json
git diff --check
```

결과:

- `rg`가 README, 두 공식 문서와 `package.json`의 관련 섹션·명령·환경변수를 모두 검색했다.
- `docs/deployment.md`에 로컬 개발, 로컬 최종 확인, 타스크별 Next.js 검증 port 섹션이 존재한다.
- `docs/architecture.md`에 JSONB 저장 계약, Realtime 일관성, 디렉터리 책임과 구조 검증이 존재한다.
- `git diff --check`가 경고 없이 통과했다.
- 기존 `package.json` 스크립트와 실행 계약은 변경하지 않았다.

## 잔여 위험

- README에는 아직 기존 기술 세부사항이 남아 있어 Stage 2에서 공식 문서 링크 중심으로 정리해야 한다.
- `docs/deployment.md`의 로컬 실행 세부사항과 README의 기존 표현이 일시적으로 중복된다. Stage 2와 Stage 3에서 중복을 제거한다.

## 다음 단계 영향

- Stage 2는 `docs/deployment.md`를 로컬·운영 Supabase와 최종 확인의 상세 링크 대상으로 사용한다.
- Stage 2는 `docs/architecture.md`를 데이터·Realtime·구조 세부사항의 링크 대상으로 사용하고 README에는 요약만 남긴다.
- 실행 명령·환경변수·port 계약은 변경하지 않은 상태로 README 정보 구조를 재배치할 수 있다.

## 승인 요청

- Stage 1 산출물과 검증 결과를 승인하면 Stage 2의 사용자 중심 README 재구성으로 진행한다.
