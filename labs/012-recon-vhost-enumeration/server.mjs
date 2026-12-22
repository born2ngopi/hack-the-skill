import http from 'node:http'

const FLAG = 'HTS{vh0st_h34d3r_3num_l34k}'
const ADMIN_HOST = 'admin.hts.local'

function json(res, status, payload) {
  const body = JSON.stringify(payload)
  res.writeHead(status, { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(body) })
  res.end(body)
}

const server = http.createServer((req, res) => {
  const url = new URL(req.url || '/', 'http://127.0.0.1:3000')
  const path = url.pathname
  const host = String(req.headers.host || '').split(':')[0].toLowerCase()

  if (path === '/health') return json(res, 200, { status: 'ok' })

  if (host === ADMIN_HOST) {
    if (path === '/') return json(res, 200, { panel: 'admin-console', routes: ['/flag'] })
    if (path === '/flag') return json(res, 200, { flag: FLAG })
    return json(res, 404, { error: 'not found' })
  }

  if (path === '/') return json(res, 200, { service: 'hts-public', env: 'production' })
  if (path === '/flag') return json(res, 403, { error: 'admin vhost required' })

  return json(res, 404, { error: 'not found' })
})

server.listen(3000, '0.0.0.0', () => {
  console.log('Lab 012 listening on 3000')
})
