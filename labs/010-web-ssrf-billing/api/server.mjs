import http from 'node:http'

const BLOCKED_PATTERNS = ['127.0.0.1', 'localhost', '169.254.169.254', '::1', '.internal']

function json(res, status, payload) {
  const body = JSON.stringify(payload)
  res.writeHead(status, { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(body) })
  res.end(body)
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url || '/', 'http://127.0.0.1:3000')
  const pathname = url.pathname

  if (pathname === '/health') return json(res, 200, { status: 'ok' })

  if (pathname === '/') {
    return json(res, 200, { service: 'support-bridge', version: '1.3.0', status: 'operational' })
  }

  if (pathname === '/api/status') {
    return json(res, 200, {
      status: 'ok',
      upstreams: {
        billing: 'http://billing:8080',
      },
    })
  }

  if (pathname === '/api/preview') {
    const target = url.searchParams.get('url') || ''
    if (!target) return json(res, 400, { error: 'url parameter required' })

    let parsed
    try {
      parsed = new URL(target)
    } catch {
      return json(res, 400, { error: 'invalid url' })
    }

    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return json(res, 400, { error: 'only http and https urls are allowed' })
    }

    const lowered = target.toLowerCase()
    if (BLOCKED_PATTERNS.some((pattern) => lowered.includes(pattern))) {
      return json(res, 400, { error: 'url target is not allowed' })
    }

    try {
      const upstream = await fetch(target, { signal: AbortSignal.timeout(4000), redirect: 'follow' })
      const text = await upstream.text()
      return json(res, 200, {
        url: target,
        upstream_status: upstream.status,
        body: text.slice(0, 8192),
      })
    } catch (err) {
      return json(res, 502, { error: 'failed to fetch preview', detail: String(err && err.message ? err.message : err) })
    }
  }

  return json(res, 404, { error: 'not found' })
})

server.listen(3000, '0.0.0.0', () => {
  console.log('Lab 010 api listening on 3000')
})
