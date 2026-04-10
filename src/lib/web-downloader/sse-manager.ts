/**
 * SSE Manager - Server-Sent Events 관리
 * vite-web-downloader-plugin.ts에서 추출
 * [P8-A] NCO AI 협업 모듈화
 *
 * 기능:
 * - SSE 클라이언트 연결 관리
 * - 실시간 진행률 브로드캐스트
 * - 연결/해제 자동 처리
 */

import type { ServerResponse, IncomingMessage } from 'http';
import { ALLOWED_ORIGINS } from './constants';

import { systemLogger } from '../logger';
// ============================================
// 타입 정의
// ============================================

/** SSE 이벤트 타입 */
export type SSEEventType =
  | 'connected'
  | 'progress'
  | 'complete'
  | 'error'
  | 'ping'
  // 자동 등록 이벤트
  | 'registration_started'
  | 'registration_progress'
  | 'skill_registered'
  | 'registration_complete'
  | 'registration_error'
  // [P14-A] 병렬 추출 및 AI 분석 이벤트
  | 'parallel_extraction_started'
  | 'parallel_extraction_progress'
  | 'ai_analysis_started'
  | 'ai_analysis_progress'
  | 'ai_analysis_complete'
  | 'component_extracted'
  | 'migration_progress'
  | 'migration_completed'
  | 'migration_failed'
  | 'cloning'
  | 'cloning_complete'
  | 'cloning_failed';

/** SSE 메시지 구조 */
export interface SSEMessage {
  type: SSEEventType;
  taskId?: string;
  data?: unknown;
  progress?: unknown; // Allow progress field for flexibility
  timestamp?: string;
  error?: string; // Allow error field for failure messages
}

/** 브로드캐스트 진행률 데이터 */
export interface ProgressData {
  phase?: string;
  status?: string;
  progress?: number;
  downloadedResources?: number;
  totalResources?: number;
  bytesDownloaded?: number;
  currentResource?: string;
  error?: string;
  [key: string]: unknown;
}

// ============================================
// SSE 클라이언트 저장소
// ============================================

/** 연결된 SSE 클라이언트 Set */
const sseClients = new Set<ServerResponse>();

// ============================================
// SSE 연결 관리
// ============================================

/**
 * SSE 클라이언트 등록
 * @param res HTTP 응답 객체
 */
export function registerSSEClient(res: ServerResponse): void {
  sseClients.add(res);
}

/**
 * SSE 클라이언트 해제
 * @param res HTTP 응답 객체
 */
export function unregisterSSEClient(res: ServerResponse): void {
  sseClients.delete(res);
}

/**
 * 연결된 클라이언트 수 반환
 */
export function getClientCount(): number {
  return sseClients.size;
}

/**
 * 모든 클라이언트 해제
 */
export function clearAllClients(): void {
  sseClients.clear();
}

// ============================================
// SSE 헤더 설정
// ============================================

/**
 * SSE 응답 헤더 가져오기
 * @param origin 요청 Origin
 * @returns SSE 헤더 객체
 */
export function getSSEHeaders(origin?: string): Record<string, string> {
  const corsOrigin =
    origin && (ALLOWED_ORIGINS as readonly string[]).includes(origin)
      ? origin
      : ALLOWED_ORIGINS[0];

  return {
    'Content-Type': 'text/event-stream',
    'Cache-Control': 'no-cache',
    Connection: 'keep-alive',
    'Access-Control-Allow-Origin': corsOrigin,
    'Access-Control-Allow-Credentials': 'true',
  };
}

// ============================================
// SSE 엔드포인트 핸들러
// ============================================

/**
 * SSE 엔드포인트 핸들러
 * @param req HTTP 요청 객체
 * @param res HTTP 응답 객체
 */
export function handleSSEEndpoint(
  req: IncomingMessage,
  res: ServerResponse
): void {
  const origin = req.headers.origin;
  const headers = getSSEHeaders(origin);

  // SSE 헤더 설정 및 응답 시작
  res.writeHead(200, headers);

  // 클라이언트 등록
  registerSSEClient(res);

  // 연결 확인 메시지 전송
  sendSSEMessage(res, { type: 'connected' });

  // 연결 종료 시 클라이언트 해제
  req.on('close', () => {
    unregisterSSEClient(res);
  });
}

// ============================================
// SSE 메시지 전송
// ============================================

/**
 * 단일 클라이언트에 SSE 메시지 전송
 * @param client SSE 클라이언트
 * @param message 전송할 메시지
 * @returns 전송 성공 여부
 */
export function sendSSEMessage(
  client: ServerResponse,
  message: SSEMessage
): boolean {
  try {
    const data = `data: ${JSON.stringify(message)}\n\n`;
    client.write(data);
    return true;
  } catch {
    return false;
  }
}

/**
 * 모든 클라이언트에 메시지 브로드캐스트
 * @param message 브로드캐스트할 메시지
 * @returns 성공/실패 클라이언트 수
 */
export function broadcast(message: SSEMessage): {
  success: number;
  failed: number;
} {
  // [DEBUG] Log broadcast for debugging
  if (message.type !== 'ping') {
     systemLogger.info(`[SSE] Broadcasting: ${message.type} to ${sseClients.size} clients`);
  }

  // [PERF] 한 번만 JSON 직렬화
  const data = `data: ${JSON.stringify(message)}\n\n`;
  const failedClients: ServerResponse[] = [];
  let successCount = 0;

  sseClients.forEach((client) => {
    try {
      client.write(data);
      successCount++;
    } catch {
      failedClients.push(client);
    }
  });

  // [PERF] 순회 후 배치로 정리 (순회 중 삭제 방지)
  failedClients.forEach((client) => sseClients.delete(client));

  return {
    success: successCount,
    failed: failedClients.length,
  };
}

/**
 * 진행률 브로드캐스트
 * @param taskId 태스크 ID
 * @param progress 진행률 데이터
 * @param skipCompleted 완료된 태스크 스킵 여부
 * @returns 브로드캐스트 결과
 */
export function broadcastProgress(
  taskId: string,
  progress: ProgressData,
  skipCompleted = false
): { success: number; failed: number } {
  // 완료된 태스크 필터링 옵션
  if (
    skipCompleted &&
    progress.status &&
    ['completed', 'failed', 'cancelled'].includes(progress.status)
  ) {
    // 상태 변경 이벤트만 허용
    if (!progress.status) {
      return { success: 0, failed: 0 };
    }
  }

  return broadcast({
    type: 'progress',
    taskId,
    data: progress,
    timestamp: new Date().toISOString(),
  });
}

/**
 * 에러 브로드캐스트
 * @param taskId 태스크 ID
 * @param error 에러 메시지
 */
export function broadcastError(taskId: string, error: string): void {
  broadcast({
    type: 'error',
    taskId,
    data: { error },
    timestamp: new Date().toISOString(),
  });
}

/**
 * 완료 브로드캐스트
 * @param taskId 태스크 ID
 * @param result 결과 데이터
 */
export function broadcastComplete(taskId: string, result?: unknown): void {
  broadcast({
    type: 'complete',
    taskId,
    data: result,
    timestamp: new Date().toISOString(),
  });
}

// ============================================
// 자동 등록 이벤트 브로드캐스트
// ============================================

/**
 * 등록 시작 브로드캐스트
 * @param taskId 다운로드 태스크 ID
 * @param registrationTaskId 등록 태스크 ID
 */
export function broadcastRegistrationStarted(
  taskId: string,
  registrationTaskId: string
): void {
  broadcast({
    type: 'registration_started',
    taskId,
    data: { registrationTaskId },
    timestamp: new Date().toISOString(),
  });
}

/**
 * 등록 진행 상태 브로드캐스트
 * @param taskId 태스크 ID
 * @param progress 진행 상태 데이터
 */
export function broadcastRegistrationProgress(
  taskId: string,
  progress: {
    stage: string;
    percentage: number;
    currentItem?: string;
    totalItems: number;
    processedItems: number;
    skippedDuplicates: number;
  }
): void {
  broadcast({
    type: 'registration_progress',
    taskId,
    data: progress,
    timestamp: new Date().toISOString(),
  });
}

/**
 * 스킬 등록 완료 브로드캐스트
 * @param taskId 태스크 ID
 * @param skill 등록된 스킬 정보
 */
export function broadcastSkillRegistered(
  taskId: string,
  skill: {
    id: string;
    name: string;
    category: string;
    type: string;
    reusabilityScore: number;
  }
): void {
  broadcast({
    type: 'skill_registered',
    taskId,
    data: skill,
    timestamp: new Date().toISOString(),
  });
}

/**
 * 등록 완료 브로드캐스트
 * @param taskId 태스크 ID
 * @param result 등록 결과
 */
export function broadcastRegistrationComplete(
  taskId: string,
  result: {
    skillsRegistered: number;
    componentsRegistered: number;
    skippedDuplicates: number;
    errors: string[];
    duration: number;
  }
): void {
  broadcast({
    type: 'registration_complete',
    taskId,
    data: result,
    timestamp: new Date().toISOString(),
  });
}

/**
 * 등록 에러 브로드캐스트
 * @param taskId 태스크 ID
 * @param error 에러 메시지
 */
export function broadcastRegistrationError(
  taskId: string,
  error: string
): void {
  broadcast({
    type: 'registration_error',
    taskId,
    data: { error },
    timestamp: new Date().toISOString(),
  });
}

// ============================================
// Keep-Alive (Ping)
// ============================================

let pingInterval: NodeJS.Timeout | null = null;

/**
 * Keep-Alive Ping 시작
 * @param intervalMs Ping 간격 (밀리초, 기본 30초)
 */
export function startPingInterval(intervalMs = 30000): void {
  if (pingInterval) return;

  pingInterval = setInterval(() => {
    if (sseClients.size > 0) {
      broadcast({ type: 'ping', timestamp: new Date().toISOString() });
    }
  }, intervalMs);
}

/**
 * Keep-Alive Ping 중지
 */
export function stopPingInterval(): void {
  if (pingInterval) {
    clearInterval(pingInterval);
    pingInterval = null;
  }
}

// ============================================
// 통계
// ============================================

/**
 * SSE 매니저 통계 가져오기
 */
export function getSSEStats(): {
  clientCount: number;
  pingActive: boolean;
} {
  return {
    clientCount: sseClients.size,
    pingActive: pingInterval !== null,
  };
}
