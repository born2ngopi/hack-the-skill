import { describe, expect, it } from 'vitest'
import { evaluateLocalhostGuard } from '../server/utils/guardLogic'

describe('evaluateLocalhostGuard', () => {
  it('allows non-API routes regardless of headers', () => {
    expect(evaluateLocalhostGuard({ pathname: '/labs/001', method: 'GET', hostHeader: 'example.com' }).allowed).toBe(true)
  })

  it('allows GET /api/labs with matching dynamic port Host and no Origin/Sec-Fetch-Site', () => {
    expect(
      evaluateLocalhostGuard({ pathname: '/api/labs', method: 'GET', hostHeader: '127.0.0.1:3001', port: 3001 }).allowed,
    ).toBe(true)
  })

  it('rejects disallowed Host header on /api/**', () => {
    const res = evaluateLocalhostGuard({ pathname: '/api/labs', method: 'GET', hostHeader: 'evil.local:3000', port: 3000 })
    expect(res.allowed).toBe(false)
  })

  it('rejects cross-site requests explicitly', () => {
    const res = evaluateLocalhostGuard({
      pathname: '/api/labs/001/start',
      method: 'POST',
      hostHeader: '127.0.0.1:3000',
      secFetchSite: 'cross-site',
      originHeader: 'http://127.0.0.1:3000',
      port: 3000,
    })
    expect(res.allowed).toBe(false)
  })

  it('rejects POST /api/** when both Origin and Sec-Fetch-Site are missing', () => {
    const res = evaluateLocalhostGuard({
      pathname: '/api/labs/001/start',
      method: 'POST',
      hostHeader: '127.0.0.1:3000',
      port: 3000,
    })
    expect(res.allowed).toBe(false)
  })

  it('allows POST /api/** with Sec-Fetch-Site: same-origin or exact localhost Origin', () => {
    expect(
      evaluateLocalhostGuard({
        pathname: '/api/labs/001/start',
        method: 'POST',
        hostHeader: 'localhost:3000',
        secFetchSite: 'same-origin',
        port: 3000,
      }).allowed,
    ).toBe(true)

    expect(
      evaluateLocalhostGuard({
        pathname: '/api/labs/001/submit',
        method: 'POST',
        hostHeader: '127.0.0.1:3000',
        originHeader: 'http://127.0.0.1:3000',
        port: 3000,
      }).allowed,
    ).toBe(true)
  })
})
