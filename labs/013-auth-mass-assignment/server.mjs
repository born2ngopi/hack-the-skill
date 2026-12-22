import crypto from 'node:crypto'
import http from 'node:http'

const FLAG = 'HTS{m4ss_4ss1gnm3nt_r0l3_3sc}'

const users = new Map()
const sessions = new Map()

function json(res, status, payload) {
  const body = JSON.stringify(payload)
  res.writeHead(status, { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(body) })
  res.end(body)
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
        resolve(null)
      }
    })
  })
}

function currentUser(req) {
  const header = req.headers.authorization || ''
  const token = header.toLowerCase().startsWith('bearer ') ? header.slice(7).trim() : ''
  const id = sessions.get(token)
  return id ? users.get(id) : null
}

function publicUser(user) {
  return { id: user.id, username: user.username, role: user.role }
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url || '/', 'http://127.0.0.1:3000')
  const path = url.pathname

  if (path === '/health') return json(res, 200, { status: 'ok' })

  if (path === '/') {
    return json(res, 200, {
      service: 'teamspace',
      version: '1.8.0',
      endpoints: ['POST /api/register', 'GET /api/profile', 'PATCH /api/profile', 'GET /api/admin/flag'],
    })
  }

  if (path === '/api/register' && req.method === 'POST') {
    const body = await readBody(req)
    if (!body || typeof body.username !== 'string' || typeof body.password !== 'string') {
      return json(res, 400, { error: 'username and password are required' })
    }
    const username = body.username.trim()
    if (!/^[a-z0-9_]{3,24}$/.test(username)) {
      return json(res, 400, { error: 'username must be 3-24 lowercase alphanumeric characters' })
    }
    if ([...users.values()].some((u) => u.username === username)) {
      return json(res, 409, { error: 'username already taken' })
    }

    const user = { id: users.size + 1, username, password: body.password, role: 'member' }
    users.set(user.id, user)
    const token = crypto.randomBytes(18).toString('hex')
    sessions.set(token, user.id)
    return json(res, 201, { token, user: publicUser(user) })
  }

  if (path === '/api/profile' && req.method === 'GET') {
    const user = currentUser(req)
    if (!user) return json(res, 401, { error: 'missing or invalid session' })
    return json(res, 200, { user: publicUser(user) })
  }

  if (path === '/api/profile' && req.method === 'PATCH') {
    const user = currentUser(req)
    if (!user) return json(res, 401, { error: 'missing or invalid session' })
    const body = await readBody(req)
    if (!body || typeof body !== 'object') return json(res, 400, { error: 'invalid json body' })

    // Keep identifiers immutable, then merge the rest of the profile payload.
    const { id, username, ...updates } = body
    Object.assign(user, updates)
    return json(res, 200, { user: publicUser(user) })
  }

  if (path === '/api/admin/flag') {
    const user = currentUser(req)
    if (!user) return json(res, 401, { error: 'missing or invalid session' })
    if (user.role !== 'admin') return json(res, 403, { error: 'admin role required' })
    return json(res, 200, { flag: FLAG })
  }

  return json(res, 404, { error: 'not found' })
})

server.listen(3000, '0.0.0.0', () => {
  console.log('Lab 013 listening on 3000')
})
