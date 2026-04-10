/**
 * NCO Service Registry
 *
 * 모든 NCO 관련 서비스의 중앙화된 레지스트리.
 * iframe 연결 체크, 헬스 체크, 에러 핸들링에 사용됩니다.
 *
 * @example
 * const service = getServiceByUrl('http://localhost:6200');
 * console.log(service?.name); // 'NCO API Gateway'
 */

export interface NCOService {
  /** 서비스 식별자 */
  id: string;
  /** 표시 이름 */
  name: string;
  /** 기본 URL */
  baseUrl: string;
  /** 대체 URL들 */
  altUrls?: string[];
  /** 헬스 체크 경로 */
  healthCheckPath: string;
  /** 타임아웃 (ms) */
  timeout: number;
  /** 시작 명령어 */
  startCommand?: string;
  /** 에러 시 표시할 메시지 */
  errorMessage: {
    title: string;
    description: string;
  };
  /** 아이콘 이름 (lucide-react) */
  icon?: string;
  /** 서비스 포트 */
  port: number;
}

/**
 * NCO 서비스 정의
 */
export const NCO_SERVICES: NCOService[] = [
  {
    id: 'nco-api',
    name: 'NCO API Gateway',
    baseUrl: 'http://localhost:6200',
    healthCheckPath: '/health',
    timeout: 5000,
    startCommand: 'npm run nco:start',
    errorMessage: {
      title: 'NCO API 서버에 연결할 수 없습니다',
      description: 'NCO 엔진이 실행 중인지 확인해 주세요.',
    },
    icon: 'Server',
    port: 6200,
  },
  {
    id: 'nco-websocket',
    name: 'NCO WebSocket',
    baseUrl: 'ws://localhost:6201',
    healthCheckPath: '',
    timeout: 3000,
    startCommand: 'npm run nco:start',
    errorMessage: {
      title: 'NCO WebSocket에 연결할 수 없습니다',
      description: 'NCO 엔진의 WebSocket 서비스가 실행 중인지 확인해 주세요.',
    },
    icon: 'Wifi',
    port: 6201,
  },
  {
    id: 'redis',
    name: 'Redis',
    baseUrl: 'http://localhost:6379',
    healthCheckPath: '',
    timeout: 2000,
    startCommand: 'docker-compose up -d redis',
    errorMessage: {
      title: 'Redis에 연결할 수 없습니다',
      description: 'Redis 서버가 실행 중인지 확인해 주세요.',
    },
    icon: 'Database',
    port: 6379,
  },
  {
    id: 'dashboard',
    name: 'NCO Dashboard',
    baseUrl: 'http://localhost:6260',
    healthCheckPath: '/api/health',
    timeout: 5000,
    startCommand: 'npm run dev',
    errorMessage: {
      title: 'Dashboard에 연결할 수 없습니다',
      description: 'Dashboard 개발 서버가 실행 중인지 확인해 주세요.',
    },
    icon: 'LayoutDashboard',
    port: 6260,
  },
];

/**
 * 알려진 로컬 개발 서버 포트 범위
 * 이 범위의 localhost URL은 "서비스 미실행" 메시지 대신
 * "개발 서버 시작 대기 중" 메시지를 표시합니다.
 */
export const DEV_SERVER_PORT_RANGES = [
  { start: 3000, end: 3999, name: 'React/Next.js Dev Server' },
  { start: 4000, end: 4999, name: 'Vite/Vue Dev Server' },
  { start: 5000, end: 5999, name: 'Various Dev Servers' },
  { start: 8000, end: 8999, name: 'Python/Django Dev Server' },
  { start: 9000, end: 9999, name: 'Various Dev Servers' },
];

/**
 * URL로 서비스 정보 조회
 */
export function getServiceByUrl(url: string): NCOService | undefined {
  try {
    const urlObj = new URL(url);
    const port = parseInt(urlObj.port || '80', 10);
    const hostname = urlObj.hostname;

    // 먼저 정확한 URL 매칭
    for (const service of NCO_SERVICES) {
      const serviceUrl = new URL(service.baseUrl);
      if (
        hostname === serviceUrl.hostname &&
        port === parseInt(serviceUrl.port || '80', 10)
      ) {
        return service;
      }

      // 대체 URL 체크
      if (service.altUrls) {
        for (const altUrl of service.altUrls) {
          const altUrlObj = new URL(altUrl);
          if (
            hostname === altUrlObj.hostname &&
            port === parseInt(altUrlObj.port || '80', 10)
          ) {
            return service;
          }
        }
      }
    }

    // 포트로 매칭
    return NCO_SERVICES.find((s) => s.port === port);
  } catch {
    return undefined;
  }
}

/**
 * 포트 번호로 서비스 정보 조회
 */
export function getServiceByPort(port: number): NCOService | undefined {
  return NCO_SERVICES.find((s) => s.port === port);
}

/**
 * URL이 개발 서버 포트 범위에 속하는지 확인
 */
export function isDevServerPort(url: string): { isDev: boolean; name?: string } {
  try {
    const urlObj = new URL(url);
    const port = parseInt(urlObj.port || '80', 10);

    for (const range of DEV_SERVER_PORT_RANGES) {
      if (port >= range.start && port <= range.end) {
        return { isDev: true, name: range.name };
      }
    }
  } catch {
    // Invalid URL
  }
  return { isDev: false };
}

/**
 * URL에서 포트 번호 추출
 */
export function extractPort(url: string): number | null {
  try {
    const urlObj = new URL(url);
    return parseInt(urlObj.port || '80', 10);
  } catch {
    return null;
  }
}

/**
 * 헬스 체크 URL 생성
 */
export function getHealthCheckUrl(url: string, customPath?: string): string {
  const service = getServiceByUrl(url);
  const healthPath = customPath ?? service?.healthCheckPath ?? '';

  try {
    const urlObj = new URL(url);
    return `${urlObj.protocol}//${urlObj.host}${healthPath}`;
  } catch {
    return url;
  }
}

/**
 * 서비스 에러 메시지 조회
 */
export function getServiceErrorMessage(
  url: string
): { title: string; description: string } {
  const service = getServiceByUrl(url);

  if (service) {
    return service.errorMessage;
  }

  const { isDev, name } = isDevServerPort(url);
  if (isDev) {
    return {
      title: `${name || '개발 서버'}에 연결할 수 없습니다`,
      description: '개발 서버가 시작되었는지 확인해 주세요.',
    };
  }

  return {
    title: '서버에 연결할 수 없습니다',
    description: '서버가 실행 중인지 확인해 주세요.',
  };
}

/**
 * 서비스 시작 명령어 조회
 */
export function getServiceStartCommand(url: string): string | undefined {
  const service = getServiceByUrl(url);
  return service?.startCommand;
}

export default NCO_SERVICES;
