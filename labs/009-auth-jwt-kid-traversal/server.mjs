import crypto from 'node:crypto'
import fs from 'node:fs'
import http from 'node:http'
import path from 'node:path'

const FLAG = 'HTS{jwt_k1d_tr4v3rs4l_s1gn}'
const KEYS_DIR = '/app/keys'

function json(res, status, payload) {
  const body = JSON.stringify(payload)
  res.writeHead(status, { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(body) })
  res.end(body)
}

function encodeSegment(value) {
  return Buffer.from(JSON.stringify(value)).toString('base64url')
}

function signToken(header, payload, key) {
  const head = encodeSegment(header)
  const body = encodeSegment(payload)
  const sig = crypto.createHmac('sha256', key).update(`${head}.${body}`).digest('base64url')
  return `${head}.${body}.${sig}`
}

function verifyToken(token) {
  const parts = token.split('.')
  if (parts.length !== 3) return null

  let header
  let payload
  try {
    header = JSON.parse(Buffer.from(parts[0], 'base64url').toString('utf8'))
    payload = JSON.parse(Buffer.from(parts[1], 'base64url').toString('utf8'))
  } catch {
    return null
  }

  if (header.alg !== 'HS256') return null

  // The key id selects the verification key file.
  const kid = typeof header.kid === 'string' && header.kid.length > 0 ? header.kid : 'key-1'
  let key
  try {
    key = fs.readFileSync(path.join(KEYS_DIR, kid))
  } catch {
    return null
  }

  const expected = crypto.createHmac('sha256', key).update(`${parts[0]}.${parts[1]}`).digest('base64url')
  const a = Buffer.from(expected)
  const b = Buffer.from(parts[2])
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null
  return payload
}

function bearer(req) {
  const header = req.headers.authorization || ''
  if (!header.toLowerCase().startsWith('bearer ')) return ''
  return header.slice(7).trim()
}

function readBody(req) {
  return new Promise((resolve) => {
    let raw = ''
    req.on('data', (chunk) => {
      raw += chunk
      if (raw.length > 65536) req.destroy()
    })
    req.on('end', () => {
      try {
        resolve(JSON.parse(raw || '{}'))
      } catch {
        resolve({})
      }
    })
  })
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url || '/', 'http://127.0.0.1:3000')
  const pathname = url.pathname

  if (pathname === '/health') return json(res, 200, { status: 'ok' })

  if (pathname === '/') {
    return json(res, 200, { service: 'identity-gateway', version: '2.0.3', auth: 'HS256 JWT' })
  }

  if (pathname === '/api/login' && req.method === 'POST') {
    const body = await readBody(req)
    if (body.username !== 'guest' || body.password !== 'guest123') {
      return json(res, 401, { error: 'invalid credentials' })
    }
    const key = fs.readFileSync(path.join(KEYS_DIR, 'key-1'))
    const token = signToken(
      { alg: 'HS256', typ: 'JWT', kid: 'key-1' },
      { sub: 2, username: 'guest', role: 'analyst', iat: Math.floor(Date.now() / 1000) },
      key,
    )
    return json(res, 200, { token, user: { id: 2, username: 'guest', role: 'analyst' } })
  }

  if (pathname === '/api/me') {
    const payload = verifyToken(bearer(req))
    if (!payload) return json(res, 401, { error: 'invalid or expired token' })
    return json(res, 200, { user: payload })
  }

  if (pathname === '/api/admin/flag') {
    const payload = verifyToken(bearer(req))
    if (!payload) return json(res, 401, { error: 'invalid or expired token' })
    if (payload.role !== 'admin') return json(res, 403, { error: 'admin role required' })
    return json(res, 200, { flag: FLAG })
  }

  return json(res, 404, { error: 'not found' })
})

server.listen(3000, '0.0.0.0', () => {
  console.log('Lab 009 listening on 3000')
})
