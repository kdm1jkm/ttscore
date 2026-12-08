# 배포와 복구

## Docker Compose와 Coolify

1. 저장소 루트에서 `.env.example`을 `.env`로 복사한다. `INTERNAL_TOKEN`과 `ADMIN_TOKEN`은 각각 `openssl rand -hex 32`로 생성해 비밀 환경 변수로 보관한다.
2. 스택은 proxy 서비스의 컨테이너 포트 80에서 HTTP만 제공하고 호스트에 포트를 게시하지 않는다. TLS 종료와 외부 노출은 앞단 리버스 프록시가 맡으며, 앞단 프록시는 같은 Docker 네트워크에서 `proxy:80`으로 요청을 전달한다. 앞단 프록시 없이 로컬에서 확인할 때는 별도 override 파일로 포트를 게시한다.
3. Coolify 설정은 아래 [Coolify](#coolify) 절을 따른다.
4. `docker compose ps`에서 api와 realtime이 healthy인지 확인한다. 공개 주소의 `/health`는 API까지, 경기방에 두 브라우저로 접속해 점수 변경을 확인하면 WebSocket까지 검증할 수 있다. 공개 `/internal` 요청의 기대 응답은 404다.

내부 Caddy는 `/internal*`을 차단하고 `/rt*`를 realtime:8081로, 나머지 경로를 api:8080으로 전달한다. 사설 대역에서 온 요청의 `X-Forwarded-For`·`X-Forwarded-Proto`·`X-Forwarded-Host`는 앞단 프록시가 보낸 값을 그대로 넘기므로, 앱은 실제 접속자 IP로 요청 수를 제한하고 접속 주소로 공유 링크를 만든다. Caddyfile은 `Dockerfile.proxy`로 proxy 이미지에 내장하므로, 저장소의 `Caddyfile`을 고치면 다음 빌드에 반영된다. 서비스 간 호출에는 내부 DNS와 공유 토큰을 사용한다.

## Coolify

- Build Pack은 Docker Compose, Compose 파일은 `/docker-compose.yml`로 지정한다.
- 도메인은 **proxy 서비스**에 연결한다. Coolify 프록시가 TLS를 종료하고 Docker 네트워크에서 proxy의 컨테이너 포트 80으로 전달한다.
- 환경 변수는 `INTERNAL_TOKEN`, `ADMIN_TOKEN`, `BACKUP_INTERVAL_MS`, `BACKUP_KEEP`을 등록한다.
- 빌드 비밀(`use_build_secrets`)과 Dockerfile ARG 주입(`inject_build_args_to_dockerfile`)은 끈다. 켜 두면 Coolify가 Dockerfile을 고쳐 쓰면서 서비스별 빌드 단계가 섞이고 `/app/node_modules` not found 오류로 빌드가 실패한다.
- Caddyfile을 Coolify 파일 저장소에 넣지 않는다. 이미지에 내장된 파일을 덮어써 저장소 변경이 반영되지 않는다.
- 앱은 둘이다. `ttscore`는 `main`을 `https://ttscore.kro.kr`로, `ttscore-dev`는 `dev`를 `https://dev.ttscore.c.kdm1jkm.com`으로 배포한다.
- PR 미리보기는 대상 브랜치의 앱이 만든다. `dev` 대상 PR은 `https://pr-<PR번호>.ttscore.c.kdm1jkm.com`, `main` 대상 릴리스 PR은 `https://<PR번호>.ttscore-prev.c.kdm1jkm.com`으로 열린다. Allow Public PR Deployments는 꺼 두어 저장소 협업자의 PR만 미리보기로 배포한다.
- 화면 하단 버전 표시를 위해 두 앱 모두 Include Source Commit in Build를 켜고 `APP_CHANNEL`을 등록한다. 일반 변수는 `ttscore`에 `main`, `ttscore-dev`에 `dev`, 미리보기 변수는 두 앱 모두 `pr`이다. `main` 배포는 API가 GitHub에서 배포 커밋의 `YY.MM.NN` 태그를 찾아 표시하고, 태그가 생기기 전에는 커밋을 표시한다.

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
