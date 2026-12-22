import http from 'node:http'
import https from 'node:https'

const ALLOWED_PREFIX = 'http://api.hts.local'

function fetchUpstream(target) {
  return new Promise((resolve, reject) => {
    const parsed = new URL(target)
    const lib = parsed.protocol === 'https:' ? https : http
    const req = lib.get(parsed, { timeout: 4000 }, (upstream) => {
      let data = ''
      upstream.setEncoding('utf8')
      upstream.on('data', (chunk) => {
        data += chunk
        if (data.length > 16384) req.destroy()
      })
      upstream.on('end', () => resolve({ status: upstream.statusCode || 0, text: data.slice(0, 8192) }))
      upstream.on('error', reject)
    })
    req.on('timeout', () => req.destroy(new Error('upstream timeout')))
    req.on('error', reject)
  })
}

function json(res, status, payload) {
  const body = JSON.stringify(payload)
  res.writeHead(status, { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(body) })
  res.end(body)
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url || '/', 'http://127.0.0.1:3000')
  const path = url.pathname

  if (path === '/health') return json(res, 200, { status: 'ok' })

  if (path === '/') {
    return json(res, 200, { service: 'partner-bridge', version: '2.6.0', status: 'operational' })
  }

  if (path === '/api/status') {
    return json(res, 200, {
      status: 'ok',
      preview: { allowed_prefix: ALLOWED_PREFIX },
      upstreams: { billing: 'http://billing:8080' },
    })
  }

  if (path === '/api/preview') {
    const target = url.searchParams.get('url') || ''
    if (!target) return json(res, 400, { error: 'url parameter required' })

    // Only the public partner origin is supposed to be previewable.
    if (!target.startsWith(ALLOWED_PREFIX)) {
      return json(res, 400, { error: 'url is outside the allowlisted partner origin' })
    }

    try {
      const upstream = await fetchUpstream(target)
      return json(res, 200, { url: target, upstream_status: upstream.status, body: upstream.text })
    } catch (err) {
      return json(res, 502, { error: 'preview fetch failed', detail: String(err && err.message ? err.message : err) })
    }
  }

  return json(res, 404, { error: 'not found' })
})

server.listen(3000, '0.0.0.0', () => {
  console.log('Lab 018 api listening on 3000')
})
