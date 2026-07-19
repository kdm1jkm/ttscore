# 단계 보고서

GitHub Issue: [#128](https://github.com/kdm1jkm/ttscore/issues/128)
구현계획서: [`task_128_impl.md`](../plans/task_128_impl.md)
Stage: 4

## 단계 목적

Stage 1~3에서 구현한 provisional delta·authoritative snapshot·rejected 이벤트와 DB SOT 분리 흐름을 공식 아키텍처 문서에 인계하고, 로컬 Supabase·Next.js·두 클라이언트 세션에서 저지연 전파, 저장 실패 rollback, 새로고침 수렴을 검증했다.

## 산출물

| 파일 | 변경 요약 |
|---|---|
| `docs/architecture.md` | DB SOT, direct Broadcast 세 이벤트, private channel, access 정보 보존, 새로고침 전용 DB recovery 경계를 문서화하고 이전 `realtime.messages`·Replay 흐름을 교체 |
| `supabase/docker/kong.yml` | self-hosted Supabase에서 `/realtime/v1/api/broadcast` HTTP route를 WebSocket route와 분리해 Realtime REST Broadcast를 노출 |
| `supabase/schema.sql` | 9개 인자 `replace_room_document` RPC에 맞게 service role grant 시그니처 수정 |
| `tests/integration/supabase/realtime-publish.test.ts` | local Kong HTTP Broadcast route와 기존 WebSocket route의 분리 계약 검증 추가 |
| `tests/integration/supabase/supabase-schema.test.ts` | `replace_room_document` service role grant가 실제 RPC 시그니처와 일치하는지 검증 추가 |

## 본문 변경 정도 / 본문 무손실 여부

제품 아키텍처 문서의 기존 계층·저장 형식·Next.js 경계 설명은 유지했다. 이전 Realtime 일관성 절의 `realtime.messages` transaction insert, `room:changed`, Replay와 재연결 DB recovery 설명만 현재 구현에 맞게 direct Broadcast 흐름으로 교체했다. `access`, `shareUrl`, `shareUrls` 같은 접속자별 값은 authoritative snapshot에 포함하지 않고 클라이언트 값으로 보존한다는 정책을 추가했다.

## 검증 결과

실행 명령:

```powershell
corepack pnpm env:local
corepack pnpm supabase:up -- -p ttscore-supabase-128
corepack pnpm supabase:verify -- -p ttscore-supabase-128
node node_modules/next/dist/bin/next dev -p 10128
node node_modules/next/dist/bin/next start -p 10128
corepack pnpm test
corepack pnpm lint
node_modules/.bin/tsc.CMD --noEmit
git diff --check
corepack pnpm build
```

결과:

- OK: 빈 DB migration이 통과하고 local Supabase JSONB·direct Broadcast·anonymous auth·receive-only Realtime 검증이 통과했다.
- OK: 편집 세션과 읽기 전용 세션 두 탭에서 점수 입력 후 다른 세션에 provisional/authoritative 결과가 반영됐다.
- OK: 읽기 전용 세션 전체 새로고침 후 DB snapshot에서 동일한 점수 상태로 수렴했다.
- OK: DB 컨테이너를 중지한 저장 실패 시 provisional 변경이 기존 화면 상태로 rollback되고 다른 세션도 stale 상태로 남았다. DB와 의존 서비스를 복구한 뒤 새 경기방 생성·Realtime 저장을 재검증했다.
- OK: `corepack pnpm test`는 334개 테스트 통과, 실패 0개다.
- OK: `corepack pnpm lint`는 225개 파일 검사 통과, TypeScript·`git diff --check` 통과다.
- OK: `corepack pnpm build`가 production build를 완료했다.
- OK: `start -p 10128`에서 `/`와 `/health`가 각각 HTTP 200을 반환했다. 개발 서버도 같은 포트에서 Ready 상태를 확인했다.
- 정리: 브라우저 탭, Next.js 서버, `ttscore-supabase-128` Compose project를 검증 후 종료했다.

## 잔여 위험

- 로컬 Compose DB는 tmpfs 기반이라 DB 컨테이너를 중지하면 테스트 데이터가 폐기된다. 이는 로컬 실행 계약이며 운영 DB의 영속성 정책과 다르다.
- 브라우저 통합 검증은 하나의 in-app browser 안의 편집 탭·읽기 전용 탭 두 세션으로 수행했다. 별도 OS 브라우저 프로필 간 인증 격리는 검증 범위에 포함하지 않았다.
- authoritative snapshot은 mutation마다 전체 mutable room 상태를 전송하므로 큰 경기방에서는 payload 크기와 지연을 측정할 후속 과제가 남는다.
- Realtime 재연결 중 누락된 이벤트를 자동 DB 조회로 보정하지 않는 정책은 유지된다. 누락 상태는 전체 새로고침 시 DB SOT로 수렴한다.
- 운영 환경의 Supabase Gateway가 direct Broadcast REST 경로를 제공하는지와 self-hosted Kong 설정의 적용 방식은 배포 환경에서 별도로 확인해야 한다.

## 다음 단계 영향

- Stage 4가 구현·문서·통합 검증의 마지막 단계다. 다음은 Stage 4 승인 후 `task-final-report` 절차로 최종 보고서, PR 게시와 merge 준비를 수행한다.
- 최종 절차에서도 `docs/architecture.md`, self-hosted Kong route, RPC grant 시그니처, 334개 테스트와 local Supabase 검증 결과를 기준선으로 사용한다.

## 승인 요청

- Stage 4 산출물과 통합 검증 결과를 승인하면 Task #128 최종 보고 및 PR 절차로 진행한다.
