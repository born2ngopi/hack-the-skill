import crypto from 'node:crypto'
import http from 'node:http'
import net from 'node:net'

const REDIS_HOST = process.env.REDIS_HOST || 'redis'
const REDIS_PORT = Number(process.env.REDIS_PORT || 6379)
const JWT_SECRET = 'dev-signing-key-2026'
const FLAG_VALUE = 'HTS{1d0r_l34k_t0_w34k_jwt_r3d1s}'

function encodeResp(args) {
  let out = `*${args.length}\r\n`
  for (const arg of args) {
    const str = String(arg)
    out += `$${Buffer.byteLength(str)}\r\n${str}\r\n`
  }
  return out
}

function redisCommand(args) {
  return new Promise((resolve, reject) => {
    const socket = net.createConnection({ host: REDIS_HOST, port: REDIS_PORT })
    let buffer = ''
    socket.setTimeout(3000)
    socket.on('connect', () => {
      socket.write(encodeResp(args))
    })
    socket.on('data', (chunk) => {
      buffer += chunk.toString('utf8')
      if (buffer.startsWith('+') && buffer.includes('\r\n')) {
        socket.end()
        resolve(buffer.slice(1, buffer.indexOf('\r\n')))
      } else if (buffer.startsWith('-') && buffer.includes('\r\n')) {
        socket.end()
        reject(new Error(buffer.slice(1, buffer.indexOf('\r\n'))))
      } else if (buffer.startsWith('$')) {
        const firstCrlf = buffer.indexOf('\r\n')
        if (firstCrlf === -1) return
        const len = Number(buffer.slice(1, firstCrlf))
        if (len === -1) {
          socket.end()
          resolve(null)
          return
        }
        const total = firstCrlf + 2 + len + 2
        if (Buffer.byteLength(buffer) >= total) {
          socket.end()
          resolve(buffer.slice(firstCrlf + 2, firstCrlf + 2 + len))
        }
      }
    })
    socket.on('error', reject)
    socket.on('timeout', () => {
      socket.destroy()
      reject(new Error('Redis timeout'))
    })
  })
}

function b64url(input) {
  return Buffer.from(input).toString('base64url')
}

function signJwt(payload) {
  const header = b64url(JSON.stringify({ alg: 'HS256', typ: 'JWT' }))
  const body = b64url(JSON.stringify(payload))
  const sig = crypto.createHmac('sha256', JWT_SECRET).update(`${header}.${body}`).digest('base64url')
  return `${header}.${body}.${sig}`
}

function verifyJwt(token) {
  const parts = token.split('.')
  if (parts.length !== 3) return null
  const [header, body, sig] = parts
  const expected = crypto.createHmac('sha256', JWT_SECRET).update(`${header}.${body}`).digest('base64url')
  if (sig.length !== expected.length) return null
  if (!crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) return null
  try {
    return JSON.parse(Buffer.from(body, 'base64url').toString('utf8'))
  } catch {
    return null
  }
}

function readJsonBody(req) {
  return new Promise((resolve) => {
    let data = ''
    req.on('data', (chunk) => {
      data += chunk.toString('utf8')
      if (data.length > 16384) req.destroy()
    })
    req.on('end', () => {
      try {
        resolve(JSON.parse(data || '{}'))
      } catch {
        resolve({})
      }
    })
  })
}

const USERS = {
  1: {
    id: 1,
    username: 'admin',
    role: 'admin',
    internal_note: `Rotate staging JWT_SECRET (${JWT_SECRET}) before production launch.`,
  },
  2: {
    id: 2,
    username: 'guest',
    role: 'user',
    internal_note: 'Demo learner account.',
  },
}

async function seedRedis() {
  for (let i = 0; i < 15; i++) {
    try {
      await redisCommand(['SET', 'admin:flag', FLAG_VALUE])
      return
    } catch {
      await new Promise((r) => setTimeout(r, 500))
    }
  }
}

await seedRedis()

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url || '/', 'http://127.0.0.1:3000')
  const json = (status, body) => {
    res.writeHead(status, { 'Content-Type': 'application/json' })
    res.end(JSON.stringify(body))
  }

  if (url.pathname === '/health') {
    try {
      const pong = await redisCommand(['PING'])
      return json(pong === 'PONG' ? 200 : 503, { status: pong === 'PONG' ? 'ok' : 'degraded' })
    } catch {
      return json(503, { status: 'redis_unavailable' })
    }
  }

  if (url.pathname === '/api/login' && req.method === 'POST') {
    const body = await readJsonBody(req)
    if (body.username === 'guest' && body.password === 'guest123') {
      const token = signJwt({ sub: 2, username: 'guest', role: 'user' })
      return json(200, { token, user: { id: 2, username: 'guest', role: 'user' } })
    }
    return json(401, { error: 'Invalid credentials' })
  }

  const auth = req.headers.authorization || ''
  const token = auth.startsWith('Bearer ') ? auth.slice(7).trim() : ''
  const claims = token ? verifyJwt(token) : null

  const userMatch = url.pathname.match(/^\/api\/users\/([0-9]+)$/)
  if (userMatch && req.method === 'GET') {
    if (!claims) return json(401, { error: 'Authentication required' })
    const user = USERS[Number(userMatch[1])]
    if (!user) return json(404, { error: 'User not found' })
    // Intentional BOLA/IDOR: missing claims.sub === user.id check
    return json(200, user)
  }

  if (url.pathname === '/api/admin/flag' && req.method === 'GET') {
    if (!claims) return json(401, { error: 'Authentication required' })
    if (claims.role !== 'admin') return json(403, { error: 'Admin role required' })
    const flag = await redisCommand(['GET', 'admin:flag'])
    return json(200, { flag })
  }

  return json(404, { error: 'Not found' })
})

server.listen(3000, '0.0.0.0', () => {
  console.log('Lab 002 listening on 3000')
})
