# NCO Dashboard

React/Vite 기반 NCO 운영 대시보드입니다. 브라우저는 항상 대시보드와 같은 origin의
`/api`, `/health`, `/ws`를 사용합니다. 따라서 호스트명이나 TLS 종료 지점이 바뀌어도
프론트엔드를 다시 빌드할 필요가 없습니다.

## 요구 사항

- 로컬 개발/정적 빌드: Node.js 22 이상, npm
- 운영: Docker 호환 런타임 또는 정적 파일과 reverse proxy를 제공하는 웹 서버
- 별도로 실행 중이며 배포 환경에서 접근 가능한 NCO API와 WebSocket 서버

## 로컬 개발

```bash
npm ci
cp .env.example .env.local
npm run dev
```

기본 주소는 대시보드 `http://127.0.0.1:5173`, NCO API
`http://127.0.0.1:6200`, WebSocket `ws://127.0.0.1:6201`입니다.

## 프로덕션 컨테이너

가장 간단한 배포 경로는 Compose입니다.

```bash
cp .env.example .env
docker compose up --build -d
curl -fsS http://127.0.0.1:8080/dashboard-health
```

Compose는 macOS와 Linux 모두에서 호스트의 NCO를 찾도록
`host.docker.internal`을 연결합니다. NCO가 다른 컨테이너나 서버에 있다면 `.env`의
`NCO_API_URL`과 `NCO_WS_URL`을 그 컨테이너에서 접근 가능한 주소로 바꾸십시오.

이미지만 직접 실행할 수도 있습니다.

```bash
docker build -t nco-dashboard .
docker run --rm -p 8080:8080 \
  --add-host=host.docker.internal:host-gateway \
  -e NCO_API_URL=http://host.docker.internal:6200 \
  -e NCO_WS_URL=http://host.docker.internal:6201 \
  nco-dashboard
```

이미지는 멀티스테이지로 빌드되며 최종 이미지에는 Caddy와 정적 산출물만 남습니다.
Caddy가 SPA deep link, API, NCO health, WebSocket upgrade를 처리합니다.

## 일반 컨테이너 플랫폼

저장소의 `Dockerfile`을 그대로 빌드하고 다음 환경변수만 설정하십시오. 플랫폼이
`PORT`를 주입하면 Caddy가 해당 포트에서 수신합니다. HTTPS는 플랫폼의 ingress에서
종료해도 되며 브라우저는 현재 페이지가 HTTPS이면 자동으로 `wss://<현재-host>/ws`를
사용합니다.

| 변수 | 기본값 | 용도 |
| --- | --- | --- |
| `PORT` | `8080` | 컨테이너 수신 포트 |
| `NCO_API_URL` | `http://host.docker.internal:6200` | 컨테이너에서 접근할 NCO HTTP origin |
| `NCO_WS_URL` | `http://host.docker.internal:6201` | 컨테이너에서 접근할 NCO WebSocket HTTP origin |
| `DASHBOARD_PORT` | `8080` | Compose가 호스트에 공개할 포트 |
| `NCO_DEV_API_URL` | `http://127.0.0.1:6200` | Vite 개발 프록시의 HTTP upstream |
| `NCO_DEV_WS_URL` | `ws://127.0.0.1:6201` | Vite 개발 프록시의 WebSocket upstream |

`NCO_API_URL`과 `NCO_WS_URL`에는 경로가 없는 `http://` 또는 `https://` origin을
사용하십시오. 클라우드에서는 `host.docker.internal` 기본값 대신 내부 DNS 이름이나
접근 가능한 NCO 주소를 반드시 지정해야 합니다.

## 정적 호스팅

```bash
npm ci
npm run build
```

`dist/`를 정적 호스트에 배포할 수 있습니다. 다만 대시보드가 NCO에 동일 출처로
접속하므로 호스트나 앞단 프록시에 아래 규칙이 필요합니다.

- `/api/*` → NCO API origin, 원래 경로 보존
- `/health` → NCO API origin
- `/ws`와 `/ws/*` → NCO WebSocket origin, upgrade 헤더 보존
- 그 외 존재하지 않는 경로 → `/index.html` (SPA fallback)

이 규칙을 직접 구성하기 어렵다면 포함된 컨테이너 이미지를 사용하십시오.

## 검증

```bash
npm test
npm run build
curl -fsS http://127.0.0.1:8080/dashboard-health
curl -fsS http://127.0.0.1:8080/health
```

`/dashboard-health`는 웹 컨테이너 자체 상태이고 `/health`는 reverse proxy를 통과한
NCO 백엔드 상태입니다.
