import http from 'node:http'

const FLAG = 'HTS{h34d3r_l34k_t0_b4ckup_f1l3}'

const server = http.createServer((req, res) => {
  const url = new URL(req.url || '/', 'http://127.0.0.1:3000')

  if (url.pathname === '/health') {
    res.writeHead(200, { 'Content-Type': 'application/json' })
    res.end(JSON.stringify({ status: 'ok' }))
    return
  }

  if (url.pathname === '/') {
    res.writeHead(200, {
      'Content-Type': 'text/html; charset=utf-8',
      'X-Powered-By': 'Internal-Gateway/1.4',
      'X-Debug-Route': '/ops-internal/config.json',
    })
    res.end('<!doctype html><html><body><h1>Acme Internal Portal</h1><p>Status: operational.</p></body></html>')
    return
  }

  if (url.pathname === '/ops-internal/config.json') {
    res.writeHead(403, { 'Content-Type': 'application/json' })
    res.end(JSON.stringify({ error: 'Direct access to live config.json is disabled.' }))
    return
  }

  if (url.pathname === '/ops-internal/config.json.bak') {
    res.writeHead(200, { 'Content-Type': 'application/json' })
    res.end(
      JSON.stringify(
        {
          service: 'acme-portal',
          env: 'staging',
          verification_flag: FLAG,
        },
        null,
        2,
      ),
    )
    return
  }

  res.writeHead(404, { 'Content-Type': 'application/json' })
  res.end(JSON.stringify({ error: 'Not found' }))
})

server.listen(3000, '0.0.0.0', () => {
  console.log('Lab 001 listening on 3000')
})
