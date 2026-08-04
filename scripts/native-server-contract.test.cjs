const assert = require('node:assert/strict')
const { mkdtempSync, writeFileSync } = require('node:fs')
const { tmpdir } = require('node:os')
const { join } = require('node:path')
const { createServer, get } = require('node:http')
const { connect } = require('node:net')
const test = require('node:test')
const { createDashboardServer, shouldStartDashboardServer } = require('../server.cjs')

function listen(server) {
  return new Promise((resolve, reject) => {
    server.once('error', reject)
    server.listen(0, '127.0.0.1', () => resolve(server.address().port))
  })
}

function close(server) {
  return new Promise((resolve, reject) => {
    server.close(error => {
      if (error && error.code !== 'ERR_SERVER_NOT_RUNNING') reject(error)
      else resolve()
    })
    server.closeAllConnections?.()
  })
}

function rawStatus(port, path) {
  return new Promise((resolve, reject) => {
    const request = get({ hostname: '127.0.0.1', port, path }, response => {
      response.resume()
      response.once('end', () => resolve(response.statusCode))
    })
    request.once('error', reject)
  })
}

function rawUpgrade(port, path = '/ws') {
  return new Promise((resolve, reject) => {
    const socket = connect(port, '127.0.0.1')
    let response = ''
    const timeout = setTimeout(() => {
      socket.destroy()
      reject(new Error('WebSocket upgrade timed out'))
    }, 2000)
    socket.once('connect', () => {
      socket.write([
        `GET ${path} HTTP/1.1`,
        `Host: 127.0.0.1:${port}`,
        'Connection: Upgrade',
        'Upgrade: websocket',
        'Sec-WebSocket-Key: dGVzdC1uY28tZGFzaGJvYXJk',
        'Sec-WebSocket-Version: 13',
        '',
        '',
      ].join('\r\n'))
    })
    socket.on('data', chunk => {
      response += chunk.toString('utf8')
      if (!response.includes('ws-ready')) return
      clearTimeout(timeout)
      socket.destroy()
      resolve(response)
    })
    socket.once('error', error => {
      clearTimeout(timeout)
      reject(error)
    })
  })
}

test('native server starts under direct Node and PM2 module loading', () => {
  assert.equal(shouldStartDashboardServer(true, {}), true)
  assert.equal(shouldStartDashboardServer(false, { pm_id: '7' }), true)
  assert.equal(shouldStartDashboardServer(false, {}), false)
})

test('native server preserves proxy, SPA, metadata, and security contracts', async () => {
  const root = mkdtempSync(join(tmpdir(), 'nco-dashboard-native-'))
  writeFileSync(join(root, 'index.html'), '<!doctype html><title>NCO native marker</title>')
  const upstream = createServer((request, response) => {
    response.writeHead(200, { 'Content-Type': 'application/json' })
    response.end(JSON.stringify({ method: request.method, url: request.url }))
  })
  const upstreamPort = await listen(upstream)
  let upgradedPath
  let upgradedSocket
  const upstreamWs = createServer()
  upstreamWs.on('upgrade', (request, socket) => {
    upgradedPath = request.url
    upgradedSocket = socket
    socket.write('HTTP/1.1 101 Switching Protocols\r\nConnection: Upgrade\r\nUpgrade: websocket\r\n\r\nws-ready')
  })
  const upstreamWsPort = await listen(upstreamWs)
  const dashboard = createDashboardServer({
    root,
    ncoUrl: `http://127.0.0.1:${upstreamPort}`,
    ncoWsUrl: `ws://127.0.0.1:${upstreamWsPort}`,
    version: 'test-version',
    revision: 'test-revision',
    suiteVersion: 'test-suite',
  })
  const dashboardPort = await listen(dashboard)
  const origin = `http://127.0.0.1:${dashboardPort}`
  try {
    const health = await fetch(`${origin}/health`)
    assert.equal(health.status, 200)
    assert.deepEqual(await health.json(), {
      status: 'ready', service: 'nco-dashboard', version: 'test-version', revision: 'test-revision', suiteVersion: 'test-suite',
    })
    assert.match(health.headers.get('content-security-policy'), /default-src 'self'/)
    assert.equal(health.headers.get('x-frame-options'), 'SAMEORIGIN')

    const proxy = await fetch(`${origin}/api/provider-control?scope=all`)
    assert.deepEqual(await proxy.json(), { method: 'GET', url: '/api/provider-control?scope=all' })

    const deepLink = await fetch(`${origin}/teams/example`)
    assert.match(await deepLink.text(), /NCO native marker/)
    assert.equal(deepLink.headers.get('cache-control'), 'no-cache')

    const head = await fetch(`${origin}/assets/missing.js`, { method: 'HEAD' })
    assert.equal(head.status, 200)
    assert.equal(await head.text(), '')

    const rejected = await fetch(`${origin}/capabilities`, { method: 'POST' })
    assert.equal(rejected.status, 405)
    assert.equal(rejected.headers.get('allow'), 'GET, HEAD')

    assert.equal(await rawStatus(dashboardPort, '/%2e%2e%2f%2e%2e%2fetc/passwd'), 400)

    const upgrade = await rawUpgrade(dashboardPort)
    assert.match(upgrade, /101 Switching Protocols/)
    assert.match(upgrade, /ws-ready/)
    assert.equal(upgradedPath, '/ws')
  } finally {
    upgradedSocket?.destroy()
    await close(dashboard)
    await close(upstream)
    await close(upstreamWs)
  }
})
