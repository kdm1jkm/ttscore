# 배포와 복구

## Docker Compose

1. 저장소 루트에서 `.env.example`을 `.env`로 복사한다. `INTERNAL_TOKEN`과 `ADMIN_TOKEN`은 각각 `openssl rand -hex 32`로 생성해 비밀 환경 변수로 보관한다.
2. 스택은 proxy 서비스의 컨테이너 포트 80에서 HTTP만 제공하고 호스트에 포트를 게시하지 않는다. TLS 종료와 외부 노출은 앞단 리버스 프록시가 담당하며, 앞단 프록시는 같은 Docker 네트워크에서 `proxy:80`으로 요청을 전달한다. 앞단 프록시 없이 로컬에서 확인할 때는 별도 override 파일로 포트를 게시한다.
3. `docker compose ps`에서 api, realtime, proxy가 모두 healthy 상태인지 확인한다. proxy는 컨테이너 내부에서 `http://127.0.0.1/health`를 호출해 Caddy가 요청을 API로 전달하고 API가 DB를 조회할 수 있는지 확인한다.
4. 공개 주소의 `/health`가 200을 반환하는지, `/internal`이 404를 반환하는지 확인한다. WebSocket은 두 브라우저로 같은 경기방에 접속해 점수 변경이 동기화되는지 확인한다.

내부 Caddy는 `/internal*`을 차단하고 `/rt*`를 `realtime:8081`로, 나머지 경로를 `api:8080`으로 전달한다. 사설 대역에서 온 요청의 `X-Forwarded-For`, `X-Forwarded-Proto`, `X-Forwarded-Host`는 앞단 프록시가 보낸 값을 그대로 전달하므로, 앱은 실제 접속자 IP로 요청 수를 제한하고 접속 주소로 공유 링크를 생성한다. Caddyfile은 `Dockerfile.proxy`로 proxy 이미지에 내장하므로, 저장소의 `Caddyfile`을 수정하면 다음 빌드에 반영된다. 외부 파일 마운트나 저장소 설정으로 이미지 내부의 Caddyfile을 덮어쓰지 않는다. 서비스 간 호출에는 내부 DNS와 공유 토큰을 사용한다.

## 환경 변수와 버전 표시

- 필수 비밀 값: `INTERNAL_TOKEN`, `ADMIN_TOKEN`
- 백업 설정: `BACKUP_INTERVAL_MS`(기본 6시간, `21600000`), `BACKUP_KEEP`(기본 28개)
- 화면 하단 버전 표시: `APP_CHANNEL`과 빌드 시점 소스 커밋 정보를 사용한다. `main` 배포는 API가 GitHub에서 배포 커밋의 `vYY.MMDD.R` 태그를 찾아 표시하고, 태그가 생성되기 전에는 커밋을 표시한다.
- 자동 태그 생성 시 한국 시간 기준 당일(`vYY.MMDD.*`)의 `R`을 `1`부터 부여한다. 기존 `YY.MM-NN` 및 `YY.MM.NN` 태그는 유지하고, 이미 `vYY.MMDD.R` 또는 기존 형식 중 하나로 태그가 붙은 커밋에는 새 태그를 생성하지 않는다.

## 관리 패널

운영자는 공개 주소의 `/admin`에서 경기방 목록과 접근 링크 확인, 영구 삭제, 사용 현황 조회를 수행한다. 관리 API는 `/api/admin/*`이며 Caddy가 그대로 전달한다.

### 초기 설정과 로그인

1. 배포 후 처음 `/admin`을 열면 `ADMIN_TOKEN` 입력을 요구한다.
2. 토큰이 일치하면 같은 화면에서 비밀번호(별도 길이 제한 없음)를 설정하고 인증 앱(TOTP)을 등록한다. QR 코드를 스캔하거나, 같은 휴대폰이라면 "인증 앱에서 열기" 또는 직접 입력 키를 사용한다. 앱의 코드로 확인하면 설정이 저장되고 패널이 표시된다.
3. 이후에는 비밀번호와 인증 앱의 6자리 코드로 로그인한다. `ADMIN_TOKEN`으로는 더 이상 로그인할 수 없다.
4. 패널 하단의 "관리자 인증"에서 비밀번호를 변경하거나 인증 앱을 다시 등록한다. 비밀번호를 변경하면 다른 기기의 세션이 모두 만료된다.

### `ADMIN_TOKEN`의 역할

- 초기 설정을 허용하는 토큰이자 SQLite에 저장된 인증 앱 비밀 값의 암호화 키 재료다. 비밀번호는 scrypt 해시로만 저장한다.
- **`ADMIN_TOKEN`을 변경해 다시 배포하면 저장된 비밀번호와 인증 앱 등록이 삭제되고 초기 설정 상태로 돌아간다.** 이는 비밀번호나 인증 앱을 분실했을 때의 복구 수단이다. 반대로 실수로 값을 변경해도 동일하게 초기화되므로, 운영 환경 변수를 수정할 때 이 값을 변경하지 않는다. 초기화는 api 로그 경고(`credentials.reset`)와 `admin_audit_log`의 `admin.reset`으로 기록된다.
- `ADMIN_TOKEN`이 비어 있으면 초기 설정과 로그인이 모두 거부되며, 이미 저장된 설정은 삭제하지 않는다. `INTERNAL_TOKEN`으로는 대신 로그인할 수 없다.
- 초기 설정은 먼저 토큰을 입력한 사용자가 권한을 획득하므로, 배포 직후 바로 설정을 완료한다.

### 세션과 기록

- 세션은 api 프로세스 메모리에 보관한다. 마지막 사용 후 1시간 또는 로그인 후 12시간이 지나면 만료된다. api를 재시작하면 모든 세션이 만료된다.
- 한 출처에서 15분 안에 5회 인증에 실패하면 그 출처는 15분 동안 인증할 수 없다. 초기 설정의 토큰, 로그인, 비밀번호 변경의 현재 비밀번호, 인증 앱 재등록의 현재 코드가 모두 같은 횟수로 합산된다. 출처는 앞단 프록시가 전달한 `X-Forwarded-For`의 첫 값이다.
- 인증 성공 및 실패, 실패 사유(`password`, `code` 등), 잠금은 요청 출처와 함께 api 로그에 기록된다. 비밀번호는 일치하고 코드만 틀린 실패(`code`)가 이어지면 비밀번호가 유출된 것으로 판단하고 변경한다.
- 삭제, 초기 설정, 비밀번호 변경, 인증 앱 재등록, 초기화는 `admin_audit_log` 테이블에 시각, 동작, 요청 출처(삭제는 대상과 이름 포함)가 기록된다. `docker compose exec api` 안에서 SQLite로 조회하거나 백업 파일에서 확인한다.
- 삭제된 방의 실시간 접속은 api가 realtime 내부 엔드포인트를 호출해 즉시 닫는다.

## 데이터와 백업

API는 `ttscore-data`의 `/data/ttscore.sqlite`에 WAL 모드로 기록한다. 백업 작업자는 `VACUUM INTO`로 일관된 스냅샷을 만들고 검사한 뒤 별도의 `ttscore-backups` 볼륨에 보관한다. 기본 주기는 6시간(`BACKUP_INTERVAL_MS=21600000`), 보관 개수는 28개(`BACKUP_KEEP`)다. `docker compose exec api ls -lt /data/backups`로 확인하고 완료된 `.sqlite` 파일을 다른 호스트에도 복사한다. `docker compose down -v`는 데이터와 백업 볼륨을 함께 삭제한다.

## 복구

1. 완료된 백업 파일명을 확인하고 `docker compose stop proxy realtime api`로 쓰기를 중지한다. 같은 Compose 프로젝트에서 다음 명령으로 두 볼륨을 마운트한다.

```sh
docker compose run --rm --no-deps --entrypoint sh api
```

2. 컨테이너 셸에서 아래 예시의 파일명을 선택한 백업으로 바꾼다. 기존 DB와 WAL 및 SHM 파일은 함께 보존한다.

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

3. 호스트에서 `docker compose up -d`로 재기동한다. 서비스 상태, 기존 방의 참가자와 세트 결과, 두 화면 간 실시간 변경을 확인한다. 되돌려야 할 때는 먼저 서비스를 다시 중지하고 보존한 파일 세트를 함께 복구한다.
