import crypto from 'node:crypto'
import http from 'node:http'

const FLAG = 'HTS{rs256_t0_hs256_c0nfus10n}'

const { publicKey, privateKey } = crypto.generateKeyPairSync('rsa', { modulusLength: 2048 })
const PUBLIC_PEM = publicKey.export({ type: 'spki', format: 'pem' }).toString()

function json(res, status, payload) {
  const body = JSON.stringify(payload)
  res.writeHead(status, { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(body) })
  res.end(body)
}

function segment(value) {
  return Buffer.from(JSON.stringify(value)).toString('base64url')
}

function signRs256(payload) {
  const head = segment({ alg: 'RS256', typ: 'JWT' })
  const body = segment(payload)
  const sig = crypto.sign('RSA-SHA256', Buffer.from(`${head}.${body}`), privateKey).toString('base64url')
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

  const signingInput = Buffer.from(`${parts[0]}.${parts[1]}`)
  const signature = Buffer.from(parts[2], 'base64url')

  if (header.alg === 'RS256') {
    if (!crypto.verify('RSA-SHA256', signingInput, PUBLIC_PEM, signature)) return null
    return payload
  }

  if (header.alg === 'HS256') {
    // Accept HS256 for partners that only configured the shared public key.
    const expected = crypto.createHmac('sha256', PUBLIC_PEM).update(signingInput).digest()
    if (expected.length !== signature.length || !crypto.timingSafeEqual(expected, signature)) return null
    return payload
  }

  return null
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
  const path = url.pathname

  if (path === '/health') return json(res, 200, { status: 'ok' })

  if (path === '/') {
    return json(res, 200, { service: 'partner-gateway', version: '4.2.0', token_alg: 'RS256' })
  }

  if (path === '/public.pem') {
    const body = PUBLIC_PEM
    res.writeHead(200, { 'Content-Type': 'application/x-pem-file', 'Content-Length': Buffer.byteLength(body) })
    res.end(body)
    return
  }

  if (path === '/api/login' && req.method === 'POST') {
    const body = await readBody(req)
    if (body.username !== 'guest' || body.password !== 'guest123') {
      return json(res, 401, { error: 'invalid credentials' })
    }
    const token = signRs256({ sub: 2, username: 'guest', role: 'analyst', iat: Math.floor(Date.now() / 1000) })
    return json(res, 200, { token, user: { id: 2, username: 'guest', role: 'analyst' } })
  }

  if (path === '/api/me') {
    const payload = verifyToken(bearer(req))
    if (!payload) return json(res, 401, { error: 'invalid token' })
    return json(res, 200, { user: payload })
  }

  if (path === '/api/admin/flag') {
    const payload = verifyToken(bearer(req))
    if (!payload) return json(res, 401, { error: 'invalid token' })
    if (payload.role !== 'admin') return json(res, 403, { error: 'admin role required' })
    return json(res, 200, { flag: FLAG })
  }

  return json(res, 404, { error: 'not found' })
})

server.listen(3000, '0.0.0.0', () => {
  console.log('Lab 017 listening on 3000, public key served at /public.pem')
})
