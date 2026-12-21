const MUTATING_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE'])

export interface GuardInput {
  pathname: string
  method: string
  hostHeader?: string
  originHeader?: string
  secFetchSite?: string
  port?: string | number
}

export function evaluateLocalhostGuard(input: GuardInput): { allowed: boolean; reason?: string } {
  if (!input.pathname.startsWith('/api/')) {
    return { allowed: true }
  }

  const port = String(input.port || process.env.NITRO_PORT || process.env.PORT || '3000')
  const allowedHosts = new Set([`localhost:${port}`, `127.0.0.1:${port}`])
  const host = (input.hostHeader || '').trim().toLowerCase()

  if (!allowedHosts.has(host)) {
    return { allowed: false, reason: `Disallowed Host header "${host || '(empty)'}"` }
  }

  const method = input.method.toUpperCase()
  const fetchSite = (input.secFetchSite || '').trim().toLowerCase()

  if (fetchSite === 'cross-site') {
    return { allowed: false, reason: 'Cross-site requests are forbidden' }
  }

  if (MUTATING_METHODS.has(method)) {
    const allowedOrigins = new Set([`http://localhost:${port}`, `http://127.0.0.1:${port}`])
    const origin = (input.originHeader || '').trim().toLowerCase()

    if (fetchSite === 'same-origin') {
      return { allowed: true }
    }
    if (origin && allowedOrigins.has(origin)) {
      return { allowed: true }
    }
    return {
      allowed: false,
      reason: 'Mutating API requests require Sec-Fetch-Site: same-origin or a matching localhost Origin header',
    }
  }

  return { allowed: true }
}
