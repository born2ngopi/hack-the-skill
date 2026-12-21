import fs from 'node:fs'
import http from 'node:http'
import path from 'node:path'

const INVOICE_DIR = '/app/data/invoices'

function json(res, status, payload) {
  const body = JSON.stringify(payload)
  res.writeHead(status, { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(body) })
  res.end(body)
}

const server = http.createServer((req, res) => {
  const url = new URL(req.url || '/', 'http://127.0.0.1:3000')
  const pathname = url.pathname

  if (pathname === '/health') return json(res, 200, { status: 'ok' })

  if (pathname === '/') {
    return json(res, 200, { service: 'billing-portal', version: '3.1.0', status: 'operational' })
  }

  if (pathname === '/api/invoices') {
    try {
      const files = fs.readdirSync(INVOICE_DIR).sort()
      return json(res, 200, { files })
    } catch {
      return json(res, 500, { error: 'invoice storage unavailable' })
    }
  }

  if (pathname === '/api/invoices/download') {
    const raw = url.searchParams.get('file') || ''
    if (!raw) {
      return json(res, 400, { error: 'file parameter required' })
    }

    // Naive guard: strip parent directory segments before joining.
    const sanitized = raw.replaceAll('../', '')
    const target = path.join(INVOICE_DIR, sanitized)

    try {
      const data = fs.readFileSync(target)
      res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8' })
      res.end(data)
    } catch {
      return json(res, 404, { error: 'invoice not found' })
    }
    return
  }

  return json(res, 404, { error: 'not found' })
})

server.listen(3000, '0.0.0.0', () => {
  console.log('Lab 007 listening on 3000')
})
