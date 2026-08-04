export interface BrowserOrigin {
  protocol: string;
  host: string;
}

/**
 * Keep browser traffic on the dashboard origin so TLS termination and the
 * reverse proxy can move between hosts without rebuilding the frontend.
 */
export function getNcoWebSocketUrl(origin: BrowserOrigin = window.location): string {
  const protocol = origin.protocol === 'https:' ? 'wss:' : 'ws:';
  return `${protocol}//${origin.host}/ws`;
}
