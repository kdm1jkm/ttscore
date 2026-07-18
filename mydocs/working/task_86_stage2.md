# Task #86 Stage 2 완료 보고서 — Docker production 앱과 Supabase Compose 통합

GitHub Issue: [#86](https://github.com/kdm1jkm/ttscore/issues/86)
구현계획서: [`task_86_impl.md`](../plans/task_86_impl.md)
Stage: 2

## 최종 범위 정정

최종 확인 flow를 직접 실행하는 구조를 재검토한 결과, 이 Stage에서 추가했던
`Dockerfile.local-final`·`.dockerignore`·app service·Docker 내부 server URL은
최종 구조에 필요하지 않아 후속 변경에서 제거했다. 현재 수용 기준은 host의
foreground production `pnpm start`와 detached Supabase 전용 Compose overlay이며, 아래의 image 검증
기록은 해당 후속 변경 전 Stage 2 당시의 역사적 검증 결과다.

## 단계 목적

호스트에서 `pnpm build`로 만든 `.next` 결과물을 명시적 Dockerfile의 production runtime
입력으로 패키징하고, 기존 Supabase Compose를 전용 overlay로 확장해 Task #86 앱과 함께
실행한다. public browser URL과 Docker network 내부 server-side Supabase URL을 분리하며,
기동·healthcheck·migration·앱 접근·cleanup을 실제 Docker Desktop에서 확인한다.

## 산출물

| 파일 | 변경 요약 |
|---|---|
| `Dockerfile.local-final` | package manifest·production dependency·`.next`·`public`·Next config만 명시적으로 복사하고 `pnpm start`를 non-root 사용자로 실행한다. |
| `.dockerignore` | `.env*`, `.git`, `node_modules`, `.next/cache`, log를 build context에서 제외하되 `.next` production output은 유지한다. |
| `docker-compose.local-final.yml` | 기존 compose를 변경하지 않고 app service를 overlay로 추가한다. `APP_PORT`, `kong`·`migrate` 의존 조건, healthcheck, public/server 환경변수를 연결한다. |
| `src/server/supabase-url.ts` | Compose 내부 `SUPABASE_SERVER_URL`을 우선 사용하고 기존 public URL로 fallback하는 순수 server URL helper를 추가했다. |
| `src/server/data/supabase.ts` | Admin client가 server URL helper를 사용하도록 연결했다. 기존 host 실행에서는 public URL fallback을 유지한다. |
| `tests/docker-local-final.test.ts` | Dockerfile explicit COPY, context 제외 규칙, Compose overlay의 port·health·의존 조건을 검증한다. |
| `tests/supabase-server-url.test.ts` | 내부 URL 우선·public URL fallback·필수값 오류를 검증한다. |
| `mydocs/working/task_86_stage2.md` | Stage 2 구현·검증 결과와 Stage 3 경계를 기록한다. |

## 설계 결과

- Task #86의 앱 port는 Compose에서 `127.0.0.1:10086->3000`으로 렌더링된다.
- 앱은 `Dockerfile.local-final`의 `CMD ["pnpm", "start"]`로 production server를 실행한다.
- Dockerfile에는 `.env.local`을 복사하는 명령이 없고, `.dockerignore`는 `.env*`를 제외한다.
- `.env.local`의 `NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:{API_PORT}`는 build 시 browser bundle과 CSP에 사용된다.
- Compose app service의 `SUPABASE_SERVER_URL=http://kong:8000`은 server-side Supabase Admin client에만 사용된다.
- app은 `kong` healthy와 `migrate` completed 뒤에 시작한다.
- 기존 `docker-compose.yml`과 `pnpm supabase:up/down` 계약은 변경하지 않았다.
- readiness 검증에서는 `up -d --wait`를 사용했지만, 최종 사용 명령 `pnpm local:final`은 Stage 1 계약대로 `-d` 없이 foreground 실행한다.

## 검증 환경

- Docker Engine: `29.6.1`
- Docker Compose: `v5.3.1`
- Next.js: `16.2.10`
- Task port: `10086`
- Compose project: `ttscore-local-final-86`
- Supabase API·DB port는 `env:local` 자동 선택 결과를 사용했다. 비밀값은 보고서에 기록하지 않는다.

## 검증 결과

결정적 검증:

```powershell
node --test tests/local-final.test.ts tests/docker-local-final.test.ts tests/supabase-server-url.test.ts
pnpm test
pnpm lint
pnpm build
git diff --check
```

- OK — Stage 2 직접 테스트 12건 통과.
- OK — 전체 `pnpm test` 244건 통과.
- OK — `pnpm lint`: 206개 파일 검사, 오류·경고 없음.
- OK — `pnpm build`: Next.js production build, TypeScript 검사, static page 생성 통과.
- OK — `git diff --check` 통과.

Compose·image 검증:

```powershell
docker compose -f docker-compose.yml -f docker-compose.local-final.yml --env-file .env.local -p ttscore-local-final-86 config --quiet
docker compose -f docker-compose.yml -f docker-compose.local-final.yml --env-file .env.local -p ttscore-local-final-86 build app
docker run --rm --entrypoint sh ttscore-local-final-86-app:latest -c "runtime file checks"
docker compose -f docker-compose.yml -f docker-compose.local-final.yml --env-file .env.local -p ttscore-local-final-86 up -d --wait
Invoke-WebRequest http://127.0.0.1:10086/
docker compose -f docker-compose.yml -f docker-compose.local-final.yml --env-file .env.local -p ttscore-local-final-86 down --remove-orphans
```

- OK — Compose config가 오류 없이 렌더링되고 app port, `SUPABASE_SERVER_URL`, `kong`·`migrate` 의존 조건이 확인됐다.
- OK — 명시적 Dockerfile image build가 성공했다. `.next`, `public`, `package.json`이 image에 존재하고 `.env.local`은 존재하지 않았다.
- OK — DB·Auth·REST·Realtime·Kong이 healthy, migration은 exit code 0, app은 healthy가 됐다.
- OK — `http://127.0.0.1:10086/`가 HTTP 200과 content를 반환했다.
- OK — `down --remove-orphans` 후 Task #86 컨테이너·network가 제거되고 10086 port가 free가 됐다.

## 보안 검토 결과

- Dockerfile은 source tree 전체를 복사하지 않고 필요한 runtime 입력만 명시한다.
- `.dockerignore`는 `.env.local`과 repository metadata를 build context에서 제외한다.
- `SUPABASE_SERVER_URL`은 비밀값이 아닌 내부 network 주소이며, secret key는 `.env.local` `env_file`로만 주입한다.
- 앱 image는 non-root `nextjs` 사용자로 실행한다.
- task 번호는 Stage 1에서 제한된 숫자와 Compose 인자 배열로 검증되며, Compose project명·port는 shell 문자열로 직접 실행하지 않는다.

## 잔여 위험

- Stage 2 readiness 검증은 `up -d --wait`로 수행했다. 실제 사용자가 Ctrl-C를 누르는 foreground 신호 전달과 스크립트의 end-to-end cleanup은 Stage 3에서 검증한다.
- server-side room mutation과 browser-side Realtime의 실제 사용자 시나리오는 Stage 3 final flow에서 확인한다.
- Docker build image 자체는 Compose cleanup 후에도 local image/cache로 남을 수 있다. 현재 수용 기준은 실행 컨테이너·network·port 정리이며, image cache 삭제는 자동화하지 않는다.

## 다음 단계 영향

- Stage 3은 README에 `pnpm local:final -- 86`과 일반형 사용법을 추가한다.
- clean `.env.local`에서 `env:local → build → foreground Compose` 전체 flow를 실행하고 Ctrl-C로 종료한다.
- 종료 후 앱·Supabase 컨테이너·network·10086 listener가 없음을 확인하고, 실제 room 접근·저장·Realtime 시나리오를 기록한다.

## 승인 요청

- Stage 2 산출물과 결정적 테스트·Docker image·Compose readiness·HTTP 200·cleanup 결과를 승인하면 Stage 3 사용자 문서와 foreground 최종 flow 검증으로 진행한다.
