import http from 'node:http'

const FLAG = 'HTS{0p3n4p1_l3g4cy_3xp0rt}'
const ADMIN_TOKEN = 'adm_4d9c2f7e1a6b8c0d3e5f7a9b1c2d4e6f'
const DEMO_API_KEY = 'inv_demo_7f2a9c4e'

const USERS = [
  { id: 1, username: 'admin', role: 'admin', api_token: ADMIN_TOKEN },
  { id: 2, username: 'ops', role: 'operator', api_token: 'ops_8e1f3a5c7b9d0e2f4a6c8b0d1e3f5a7c' },
  { id: 3, username: 'guest', role: 'viewer', api_token: 'gst_1a3c5e7f9b2d4f6a8c0e2f4a6b8c0d2e' },
]

const OPENAPI_SPEC = {
  openapi: '3.0.3',
  info: { title: 'Inventory API', version: '2.4.1' },
  paths: {
    '/api/v1/orders': {
      get: {
        summary: 'List orders',
        description: 'Requires a valid X-Api-Key header.',
        parameters: [{ name: 'X-Api-Key', in: 'header', required: true, schema: { type: 'string' } }],
        responses: { '200': { description: 'Order list' } },
      },
    },
    '/api/v1/export/legacy': {
      get: {
        summary: 'Legacy full data export',
        deprecated: true,
        description: 'Pre-auth export endpoint kept for migration scripts. Scheduled for removal.',
        responses: { '200': { description: 'Full user export' } },
      },
    },
    '/api/v1/admin/flag': {
      get: {
        summary: 'Admin verification flag',
        parameters: [{ name: 'X-Admin-Token', in: 'header', required: true, schema: { type: 'string' } }],
        responses: { '200': { description: 'Verification flag' } },
      },
    },
  },
}

function json(res, status, payload) {
  const body = JSON.stringify(payload)
  res.writeHead(status, { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(body) })
  res.end(body)
}

const server = http.createServer((req, res) => {
  const url = new URL(req.url || '/', 'http://127.0.0.1:3000')
  const path = url.pathname

  if (path === '/health') return json(res, 200, { status: 'ok' })

  if (path === '/') {
    return json(res, 200, { service: 'inventory-api', version: '2.4.1', status: 'operational' })
  }

  if (path === '/openapi.json') {
    return json(res, 200, OPENAPI_SPEC)
  }

  if (path === '/api/v1/orders') {
    if (req.headers['x-api-key'] !== DEMO_API_KEY) {
      return json(res, 401, { error: 'missing or invalid X-Api-Key' })
    }
    return json(res, 200, {
      orders: [
        { id: 5001, sku: 'SKU-1092', qty: 4, status: 'shipped' },
        { id: 5002, sku: 'SKU-3310', qty: 1, status: 'packing' },
      ],
    })
  }

  if (path === '/api/v1/export/legacy') {
    // Legacy migration export: never wired into the auth middleware.
    return json(res, 200, { exported_at: '2026-12-18T03:12:44Z', users: USERS })
  }

  if (path === '/api/v1/admin/flag') {
    if (req.headers['x-admin-token'] !== ADMIN_TOKEN) {
      return json(res, 403, { error: 'admin token required' })
    }
    return json(res, 200, { flag: FLAG })
  }

  return json(res, 404, { error: 'not found' })
})

server.listen(3000, '0.0.0.0', () => {
  console.log('Lab 006 listening on 3000')
})
