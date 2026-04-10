/**
 * NCO Dashboard WebSocket Module
 *
 * 통합 WebSocket 시스템
 * - Channel Bus (채널 기반 통신)
 * - Legacy NCO WebSocket (하위 호환)
 */

// Channel Bus (Primary)
export {
  channelBus,
  connect,
  disconnect,
  subscribe,
  subscribeNamespace,
  publish,
  createChannel,
  parseChannel,
  WebSocketChannelBus,
  type ChannelNamespace,
  type Channel,
  type ChannelMessage,
  type ChannelHandler,
  type ChannelBusConfig,
  type ChatChannelEvents,
  type KanbanChannelEvents,
  type PlanChannelEvents,
  type SystemChannelEvents,
} from './channel-bus';

// Re-export legacy WebSocket for backwards compatibility
export { NCOWebSocket, ncoWebSocket } from '../nco-websocket';
export type {
  NCOWebSocketConfig,
  WebSocketEventType,
  ConnectionState,
  WebSocketEvent,
} from '../nco-websocket';
