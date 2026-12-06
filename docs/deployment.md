# 배포와 복구

## Docker Compose와 Coolify

1. 저장소 루트에서 `.env.example`을 `.env`로 복사한다. `PUBLIC_ORIGIN`에 사용자가 접속할 정확한 주소를 넣는다. `INTERNAL_TOKEN`과 `ADMIN_TOKEN`은 각각 `openssl rand -hex 32`로 생성해 비밀 환경 변수로 보관한다.
2. 독립 호스트에서는 `docker compose up -d --build`로 시작한다. 호스트 포트를 변경하면 `APP_PORT`와 공개 주소도 맞춘다.
3. Coolify에서는 이 저장소의 Compose 파일을 선택하고 도메인을 **proxy 서비스의 컨테이너 포트 80**에 연결한다. 앞단 Caddy가 TLS를 종료한다. 앞단이 이미 호스트 80을 사용하면 `APP_PORT`에 비어 있는 호스트 포트를 지정한다.
4. `docker compose ps`에서 api와 realtime이 healthy인지 확인한다. 공개 주소의 `/health`는 API까지, 경기방에 두 브라우저로 접속해 점수 변경을 확인하면 WebSocket까지 검증할 수 있다. 공개 `/internal` 요청의 기대 응답은 404다.

내부 Caddy는 `/internal*`을 차단하고 `/rt*`를 realtime:8081로, 나머지 경로를 api:8080으로 전달한다. 서비스 간 호출에는 내부 DNS와 공유 토큰을 사용한다. API와 실시간 서버는 호스트에 포트를 게시하지 않는다.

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
