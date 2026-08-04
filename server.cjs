const { createServer, request: httpRequest } = require('node:http')
const { createReadStream, existsSync, statSync } = require('node:fs')
const { extname, join, normalize, resolve, sep } = require('node:path')
const { version: packageVersion } = require('./package.json')

const contentTypes = {
  '.css': 'text/css; charset=utf-8',
  '.html': 'text/html; charset=utf-8',
  '.ico': 'image/x-icon',
  '.jpeg': 'image/jpeg',
  '.jpg': 'image/jpeg',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.map': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.webp': 'image/webp',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
}

const hopByHopHeaders = new Set([
  'connection', 'keep-alive', 'proxy-authenticate', 'proxy-authorization',
  'te', 'trailer', 'transfer-encoding', 'upgrade',
])

function sendJson(response, status, payload) {
  const body = Buffer.from(`${JSON.stringify(payload)}\n`)
  response.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': body.length,
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
  })
  response.end(body)
}

function applySecurityHeaders(response, ncoUrl) {
  response.setHeader('Content-Security-Policy', `default-src 'self'; connect-src 'self' ${ncoUrl.origin} ws://127.0.0.1:6201; img-src 'self' data:; style-src 'self' 'unsafe-inline'; script-src 'self'; object-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'self'`)
  response.setHeader('Cross-Origin-Opener-Policy', 'same-origin')
  response.setHeader('Referrer-Policy', 'no-referrer')
  response.setHeader('X-Content-Type-Options', 'nosniff')
  response.setHeader('X-Frame-Options', 'SAMEORIGIN')
}

function withoutHopByHopHeaders(headers) {
  return Object.fromEntries(Object.entries(headers).filter(([name, value]) => (
    value !== undefined && name.toLowerCase() !== 'host' && !hopByHopHeaders.has(name.toLowerCase())
  )))
}

function validateLoopbackUrl(value) {
  const url = value instanceof URL ? value : new URL(value)
  if (url.protocol !== 'http:' || !['127.0.0.1', 'localhost', '::1'].includes(url.hostname) || url.username || url.password) {
    throw new Error('NCO_URL must use unauthenticated loopback HTTP')
  }
  return url
}

function validateLoopbackWebSocketUrl(value) {
  const url = value instanceof URL ? value : new URL(value)
  if (url.protocol !== 'ws:' || !['127.0.0.1', 'localhost', '::1'].includes(url.hostname) || url.username || url.password) {
    throw new Error('NCO_WS_URL must use unauthenticated loopback WebSocket')
  }
  return url
}

function hasUnsafeRawPath(requestUrl) {
  try {
    const decoded = decodeURIComponent(String(requestUrl || '/').split('?', 1)[0]).replaceAll('\\', '/')
    return decoded.includes('\0') || decoded.split('/').includes('..')
  } catch {
    return true
  }
}

function createDashboardServer(options = {}) {
  const root = resolve(options.root || process.env.NCO_DASHBOARD_ROOT || process.env.NOVA_DASHBOARD_ROOT || join(__dirname, 'dist'))
  const host = options.host || process.env.NCO_DASHBOARD_HOST || '127.0.0.1'
  const version = options.version || process.env.NCO_DASHBOARD_VERSION || process.env.NOVA_DASHBOARD_VERSION || packageVersion
  const revision = options.revision || process.env.NCO_DASHBOARD_REVISION || process.env.NOVA_DASHBOARD_REVISION || 'unknown'
  const suiteVersion = options.suiteVersion || process.env.NOVA_SUITE_VERSION || 'standalone'
  const ncoUrl = validateLoopbackUrl(options.ncoUrl || process.env.NCO_URL || 'http://127.0.0.1:6200')
  const ncoWsUrl = validateLoopbackWebSocketUrl(options.ncoWsUrl || process.env.NCO_WS_URL || 'ws://127.0.0.1:6201')
  const protocol = 'nova-suite-service/v1'

  if (!existsSync(join(root, 'index.html'))) throw new Error('NCO_DASHBOARD_ROOT must contain index.html')

  const capabilityAttestations = new Map([
    ['/suite/nco/capabilities', {
      service: 'nco-backend', protocol,
      version: process.env.NOVA_NCO_VERSION || 'unknown',
      revision: process.env.NOVA_NCO_REVISION || 'unknown',
      suiteVersion, evidence: 'pinned-source-attestation',
      capabilities: ['external-pty-v1', 'mesh-v1', 'provider-health-v1', 'provider-control-v1'],
    }],
    ['/suite/nova-ax/capabilities', {
      service: 'nova-ax', protocol,
      version: process.env.NOVA_AX_VERSION || 'unknown',
      revision: process.env.NOVA_AX_REVISION || 'unknown',
      suiteVersion, evidence: 'pinned-source-attestation',
      capabilities: ['governance-receipt-v1', 'signed-preauthorization-v1'],
    }],
  ])

  function staticTarget(pathname) {
    let decoded
    try { decoded = decodeURIComponent(pathname) } catch { return undefined }
    if (decoded.includes('\0')) return undefined
    const relative = normalize(decoded).replace(/^[/\\]+/, '')
    const target = resolve(root, relative || 'index.html')
    if (target !== root && !target.startsWith(`${root}${sep}`)) return undefined
    if (existsSync(target) && statSync(target).isFile()) return target
    return join(root, 'index.html')
  }

  function proxyNcoRequest(request, response, url) {
    const upstream = httpRequest({
      protocol: ncoUrl.protocol,
      hostname: ncoUrl.hostname,
      port: ncoUrl.port || 80,
      method: request.method,
      path: `${url.pathname}${url.search}`,
      headers: { ...withoutHopByHopHeaders(request.headers), host: ncoUrl.host },
    }, (upstreamResponse) => {
      applySecurityHeaders(response, ncoUrl)
      response.writeHead(upstreamResponse.statusCode || 502, withoutHopByHopHeaders(upstreamResponse.headers))
      upstreamResponse.pipe(response)
    })
    upstream.on('error', (error) => {
      if (response.headersSent) return response.destroy(error)
      applySecurityHeaders(response, ncoUrl)
      sendJson(response, 502, { error: 'nco_proxy_unavailable' })
    })
    request.once('aborted', () => upstream.destroy())
    request.pipe(upstream)
  }

  function proxyNcoUpgrade(request, socket, head, url) {
    const upstream = httpRequest({
      hostname: ncoWsUrl.hostname,
      port: ncoWsUrl.port || 80,
      method: request.method,
      path: `${url.pathname}${url.search}`,
      headers: {
        ...withoutHopByHopHeaders(request.headers),
        host: ncoWsUrl.host,
        connection: 'Upgrade',
        upgrade: 'websocket',
      },
    })

    upstream.once('upgrade', (upstreamResponse, upstreamSocket, upstreamHead) => {
      socket.write(`HTTP/${upstreamResponse.httpVersion} ${upstreamResponse.statusCode} ${upstreamResponse.statusMessage}\r\n`)
      for (let index = 0; index < upstreamResponse.rawHeaders.length; index += 2) {
        socket.write(`${upstreamResponse.rawHeaders[index]}: ${upstreamResponse.rawHeaders[index + 1]}\r\n`)
      }
      socket.write('\r\n')
      if (upstreamHead.length > 0) socket.write(upstreamHead)
      if (head.length > 0) upstreamSocket.write(head)
      upstreamSocket.once('error', () => socket.destroy())
      upstreamSocket.once('close', () => socket.destroy())
      socket.once('error', () => upstreamSocket.destroy())
      socket.once('close', () => upstreamSocket.destroy())
      upstreamSocket.pipe(socket)
      socket.pipe(upstreamSocket)
    })
    upstream.once('response', (upstreamResponse) => {
      upstreamResponse.resume()
      socket.end(`HTTP/1.1 ${upstreamResponse.statusCode || 502} ${upstreamResponse.statusMessage || 'Bad Gateway'}\r\nConnection: close\r\n\r\n`)
    })
    upstream.once('error', () => socket.destroy())
    socket.once('close', () => upstream.destroy())
    upstream.end()
  }

  const server = createServer((request, response) => {
    applySecurityHeaders(response, ncoUrl)
    if (hasUnsafeRawPath(request.url)) return sendJson(response, 400, { error: 'invalid_path' })
    const url = new URL(request.url || '/', `http://${host}`)
    if (url.pathname === '/api' || url.pathname.startsWith('/api/')) return proxyNcoRequest(request, response, url)
    if (request.method !== 'GET' && request.method !== 'HEAD') {
      response.setHeader('Allow', 'GET, HEAD')
      return sendJson(response, 405, { error: 'method_not_allowed' })
    }
    if (url.pathname === '/health') return sendJson(response, 200, { status: 'ready', service: 'nco-dashboard', version, revision, suiteVersion })
    if (url.pathname === '/version') return sendJson(response, 200, { service: 'nco-dashboard', version, revision, suiteVersion })
    if (url.pathname === '/capabilities') {
      return sendJson(response, 200, {
        service: 'nco-dashboard', protocol, version, revision, suiteVersion,
        evidence: 'runtime-self-report',
        capabilities: ['spa-deep-link', 'nco-readonly-dashboard', 'nova-use-webcontents-view'],
      })
    }
    const attestation = capabilityAttestations.get(url.pathname)
    if (attestation) return sendJson(response, 200, attestation)
    const target = staticTarget(url.pathname)
    if (!target) return sendJson(response, 400, { error: 'invalid_path' })
    const stat = statSync(target)
    response.writeHead(200, {
      'Content-Type': contentTypes[extname(target).toLowerCase()] || 'application/octet-stream',
      'Content-Length': stat.size,
      'Cache-Control': target.endsWith('index.html') ? 'no-cache' : 'public, max-age=31536000, immutable',
    })
    if (request.method === 'HEAD') response.end()
    else createReadStream(target).pipe(response)
  })

  server.on('upgrade', (request, socket, head) => {
    let url
    try {
      url = new URL(request.url || '/', `http://${host}`)
    } catch {
      socket.end('HTTP/1.1 400 Bad Request\r\nConnection: close\r\n\r\n')
      return
    }
    if (url.pathname !== '/ws' && !url.pathname.startsWith('/ws/')) {
      socket.end('HTTP/1.1 404 Not Found\r\nConnection: close\r\n\r\n')
      return
    }
    proxyNcoUpgrade(request, socket, head, url)
  })

  return server
}

function startDashboardServer(options = {}) {
  const host = options.host || process.env.NCO_DASHBOARD_HOST || '127.0.0.1'
  const port = Number(options.port ?? process.env.NCO_DASHBOARD_PORT ?? process.env.NOVA_DASHBOARD_PORT ?? 5173)
  if (!Number.isInteger(port) || port < 0 || port > 65535) throw new Error('NCO_DASHBOARD_PORT is invalid')
  const server = createDashboardServer(options)
  server.listen(port, host, () => {
    const address = server.address()
    const listeningPort = typeof address === 'object' && address ? address.port : port
    process.stdout.write(`[NCO Dashboard] ready at http://${host}:${listeningPort}\n`)
  })
  return server
}

function shouldStartDashboardServer(moduleIsMain = require.main === module, env = process.env) {
  return moduleIsMain || Object.prototype.hasOwnProperty.call(env, 'pm_id')
}

if (shouldStartDashboardServer()) {
  const server = startDashboardServer()
  const shutdown = () => server.close(() => process.exit(0))
  process.once('SIGINT', shutdown)
  process.once('SIGTERM', shutdown)
}

module.exports = { createDashboardServer, shouldStartDashboardServer, startDashboardServer }
