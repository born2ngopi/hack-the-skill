import http from 'node:http'

const FLAG = 'HTS{ssrf_1nt3rn4l_b1ll1ng_fl4g}'

function json(res, status, payload) {
  const body = JSON.stringify(payload)
  res.writeHead(status, { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(body) })
  res.end(body)
}

const server = http.createServer((req, res) => {
  const url = new URL(req.url || '/', 'http://127.0.0.1:8080')

  if (url.pathname === '/health') return json(res, 200, { status: 'ok' })
  if (url.pathname === '/') return json(res, 200, { service: 'billing-admin', scope: 'internal-only' })
  if (url.pathname === '/internal/flag') return json(res, 200, { flag: FLAG })

  return json(res, 404, { error: 'not found' })
})

server.listen(8080, '0.0.0.0', () => {
  console.log('Lab 010 billing listening on 8080')
})
