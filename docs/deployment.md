# 배포와 복구

## Docker Compose와 Coolify

1. 저장소 루트에서 `.env.example`을 `.env`로 복사한다. `INTERNAL_TOKEN`과 `ADMIN_TOKEN`은 각각 `openssl rand -hex 32`로 생성해 비밀 환경 변수로 보관한다.
2. 스택은 proxy 서비스의 컨테이너 포트 80에서 HTTP만 제공하고 호스트에 포트를 게시하지 않는다. TLS 종료와 외부 노출은 앞단 리버스 프록시가 맡으며, 앞단 프록시는 같은 Docker 네트워크에서 `proxy:80`으로 요청을 전달한다. 앞단 프록시 없이 로컬에서 확인할 때는 별도 override 파일로 포트를 게시한다.
3. Coolify 설정은 아래 [Coolify](#coolify) 절을 따른다.
4. `docker compose ps`에서 api, realtime, proxy가 모두 healthy인지 확인한다. proxy는 컨테이너 내부에서 `http://127.0.0.1/health`를 호출해 Caddy가 요청을 API로 전달하고 API가 DB를 조회할 수 있는지 확인한다.
5. 공개 주소의 `/health`가 200을 반환하는지, `/internal`이 404를 반환하는지 확인한다. WebSocket은 두 브라우저로 같은 경기방에 접속해 점수 변경이 동기화되는지 확인한다.

내부 Caddy는 `/internal*`을 차단하고 `/rt*`를 realtime:8081로, 나머지 경로를 api:8080으로 전달한다. 사설 대역에서 온 요청의 `X-Forwarded-For`·`X-Forwarded-Proto`·`X-Forwarded-Host`는 앞단 프록시가 보낸 값을 그대로 넘기므로, 앱은 실제 접속자 IP로 요청 수를 제한하고 접속 주소로 공유 링크를 만든다. Caddyfile은 `Dockerfile.proxy`로 proxy 이미지에 내장하므로, 저장소의 `Caddyfile`을 고치면 다음 빌드에 반영된다. 서비스 간 호출에는 내부 DNS와 공유 토큰을 사용한다.

## Coolify

- Build Pack은 Docker Compose, Compose 파일은 `/docker-compose.yml`로 지정한다.
- 도메인은 **proxy 서비스**에 연결한다. Coolify 프록시가 TLS를 종료하고 Docker 네트워크에서 proxy의 컨테이너 포트 80으로 전달한다.
- 환경 변수는 `INTERNAL_TOKEN`, `ADMIN_TOKEN`, `BACKUP_INTERVAL_MS`, `BACKUP_KEEP`을 등록한다.
- 빌드 비밀(`use_build_secrets`)과 Dockerfile ARG 주입(`inject_build_args_to_dockerfile`)은 끈다. 켜 두면 Coolify가 Dockerfile을 고쳐 쓰면서 서비스별 빌드 단계가 섞이고 `/app/node_modules` not found 오류로 빌드가 실패한다.
- Caddyfile을 Coolify 파일 저장소에 넣지 않는다. 이미지에 내장된 파일을 덮어써 저장소 변경이 반영되지 않는다.
- 앱은 둘이다. `ttscore`는 `main`을 `https://ttscore.kr`로, `ttscore-dev`는 `dev`를 `https://dev.ttscore.c.kdm1jkm.com`으로 배포한다.
- PR 미리보기는 대상 브랜치의 앱이 만든다. `dev` 대상 PR은 `https://pr-<PR번호>.ttscore.c.kdm1jkm.com`, `main` 대상 릴리스 PR은 `https://<PR번호>.ttscore-prev.c.kdm1jkm.com`으로 열린다. Allow Public PR Deployments는 꺼 두어 저장소 협업자의 PR만 미리보기로 배포한다.
- 화면 하단 버전 표시를 위해 두 앱 모두 Include Source Commit in Build를 켜고 `APP_CHANNEL`을 등록한다. 일반 변수는 `ttscore`에 `main`, `ttscore-dev`에 `dev`, 미리보기 변수는 두 앱 모두 `pr`이다. `main` 배포는 API가 GitHub에서 배포 커밋의 `vYY.MMDD.R` 태그를 찾아 표시하고, 태그가 생기기 전에는 커밋을 표시한다.
- 자동 태그 생성 시 한국 시간 기준 당일(`vYY.MMDD.*`)의 `R`을 `1`부터 매긴다. 기존 `YY.MM-NN` 및 `YY.MM.NN` 태그는 그대로 두고, 이미 `vYY.MMDD.R` 또는 기존 형식 중 하나로 태그가 붙은 커밋에는 새 태그를 만들지 않는다.

## 관리 패널

운영자는 공개 주소의 `/admin`에서 경기방 목록·접근 링크 확인, 영구 삭제, 사용 현황을 본다. 관리 API는 `/api/admin/*`이며 Caddy를 그대로 통과한다.

**첫 설정과 로그인**

1. 배포 후 처음 `/admin`을 열면 `ADMIN_TOKEN`을 묻는다.
2. 토큰이 맞으면 같은 화면에서 비밀번호(길이 규칙 없음)를 정하고 인증 앱(TOTP)을 등록한다. QR을 찍거나, 같은 휴대폰이면 "인증 앱에서 열기"나 직접 입력 키를 쓴다. 앱의 코드로 확인하면 설정이 저장되고 바로 패널이 열린다.
3. 이후에는 비밀번호와 인증 앱의 6자리 코드로 로그인한다. `ADMIN_TOKEN`으로는 더 이상 로그인할 수 없다.
4. 패널 아래의 "관리자 인증"에서 비밀번호를 바꾸거나 인증 앱을 다시 등록한다. 비밀번호를 바꾸면 다른 기기의 세션이 모두 끝난다.

**`ADMIN_TOKEN`의 역할**

- 첫 설정을 여는 열쇠이자 SQLite에 저장한 인증 앱 비밀 값의 암호화 키 재료다. 비밀번호는 scrypt 해시로만 저장한다.
- **`ADMIN_TOKEN`을 바꿔 다시 배포하면 저장된 비밀번호와 인증 앱 등록이 지워지고 첫 설정 상태로 돌아간다.** 비밀번호나 인증 앱을 잃어버렸을 때의 복구 방법이다. 반대로 실수로 값을 바꾸면 같은 일이 일어나므로, Coolify 환경 변수를 고칠 때 이 값을 건드리지 않는다. 초기화는 api 로그 경고(`credentials.reset`)와 `admin_audit_log`의 `admin.reset`으로 남는다.
- `ADMIN_TOKEN`이 비어 있으면 첫 설정과 로그인이 모두 거부된다. 이미 저장된 설정은 지우지 않는다. `INTERNAL_TOKEN`으로 대신 로그인되지 않는다.
- 첫 설정은 먼저 토큰을 넣은 사람이 가져간다. 배포 직후 바로 설정을 마친다.

**세션과 기록**

- 세션은 api 프로세스 메모리에 있다. 마지막 사용 후 1시간이나 로그인 후 12시간이 지나면 끝난다. api를 다시 시작하면 모든 세션이 끝난다.
- 한 출처에서 15분 안에 5번 틀리면 그 출처는 15분 동안 인증할 수 없다. 첫 설정의 토큰, 로그인, 비밀번호 변경의 현재 비밀번호, 인증 앱 재등록의 현재 코드가 모두 같은 횟수로 세진다. 출처는 앞단 프록시가 넘긴 `X-Forwarded-For` 첫 값이다.
- 인증 성공·실패와 실패 이유(`password`, `code` 등), 잠금은 요청 출처와 함께 api 로그에 남는다. 비밀번호는 맞고 코드만 틀린 실패(`code`)가 이어지면 비밀번호가 샌 것으로 보고 바꾼다.
- 삭제, 첫 설정, 비밀번호 변경, 인증 앱 재등록, 초기화는 `admin_audit_log` 테이블에 시각, 동작, 요청 출처(삭제는 대상과 이름도)가 남는다. `docker compose exec api` 안에서 SQLite로 조회하거나 백업 파일에서 확인한다.
- 삭제된 방의 실시간 접속은 api가 realtime 내부 엔드포인트로 즉시 닫는다.

## 데이터와 백업

API는 `ttscore-data`의 `/data/ttscore.sqlite`에 WAL 모드로 기록한다. 백업 작업자는 `VACUUM INTO`로 일관된 스냅샷을 만들고 검사한 뒤 별도의 `ttscore-backups` 볼륨에 보관한다. 기본 주기는 6시간(`BACKUP_INTERVAL_MS=21600000`), 보관 수는 28개(`BACKUP_KEEP`)다. `docker compose exec api ls -lt /data/backups`로 확인하고 완료된 `.sqlite` 파일을 다른 호스트에도 복사한다. `docker compose down -v`는 데이터와 백업 볼륨을 함께 삭제한다.

## 복구

1. 완료된 백업 파일명을 확인하고 `docker compose stop proxy realtime api`로 쓰기를 멈춘다. 같은 Compose 프로젝트에서 다음 명령으로 두 볼륨을 마운트한다.
2. 셸에서 아래 예시의 파일명을 선택한 백업으로 바꾼다. 기존 DB와 WAL·SHM 파일은 함께 보존한다.

```sh
docker compose run --rm --no-deps --entrypoint sh api
```

```sh
set -eu
snapshot=/data/backups/ttscore-YYYYMMDDTHHMMSSZ.sqlite
cd /app/apps/api
node -e 'const db = require("better-sqlite3")(process.argv[1], {readonly:true}); if (db.pragma("integrity_check",{simple:true}) !== "ok") process.exit(1)' "$snapshot"
cp "$snapshot" /data/restore.tmp
saved=$(mktemp -d /data/pre-restore.XXXXXX)
for file in /data/ttscore.sqlite /data/ttscore.sqlite-wal /data/ttscore.sqlite-shm; do
  if [ -f "$file" ]; then mv "$file" "$saved/"; fi
done
mv /data/restore.tmp /data/ttscore.sqlite
exit
```

3. 호스트에서 `docker compose up -d`로 재기동한다. 서비스 상태, 기존 방의 참가자·세트 결과와 두 화면 간 실시간 변경을 확인한다. 되돌려야 할 때는 먼저 서비스를 다시 중지하고 보존한 파일 세트를 함께 복구한다.
