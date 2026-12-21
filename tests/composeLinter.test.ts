import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { lintComposeContent } from '../shared/composeLinter'

const tmpDirs: string[] = []

function makeLabDir(): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'hts-lint-test-'))
  fs.writeFileSync(path.join(dir, 'Dockerfile'), 'FROM node:22-alpine\n')
  tmpDirs.push(dir)
  return dir
}

afterEach(() => {
  while (tmpDirs.length > 0) {
    const dir = tmpDirs.pop()!
    fs.rmSync(dir, { recursive: true, force: true })
  }
})

const validCompose = `
services:
  web:
    build: .
    ports:
      - "127.0.0.1:18001:3000"
    mem_limit: 256m
    pids_limit: 128
    cpus: 0.5
    healthcheck:
      test: ["CMD", "wget", "-qO-", "http://127.0.0.1:3000/health"]
      interval: 2s
      timeout: 2s
      retries: 10
    labels:
      hts.managed: "true"
      hts.lab_id: "001-test"
`

describe('composeLinter', () => {
  it('accepts a compliant compose file', () => {
    const dir = makeLabDir()
    const res = lintComposeContent(validCompose, '001-test', dir)
    expect(res.ok).toBe(true)
    expect(res.publishedPorts).toEqual([18001])
  })

  it('rejects 0.0.0.0 / bare port mappings', () => {
    const dir = makeLabDir()
    const bad = validCompose.replace('127.0.0.1:18001:3000', '18001:3000')
    const res = lintComposeContent(bad, '001-test', dir)
    expect(res.ok).toBe(false)
    expect(res.violations.some((v) => v.includes('127.0.0.1:18000-18999'))).toBe(true)
  })

  it('rejects long-form object ports', () => {
    const dir = makeLabDir()
    const bad = validCompose.replace(
      '      - "127.0.0.1:18001:3000"',
      '      - target: 3000\n        published: 18001\n        host_ip: 0.0.0.0',
    )
    const res = lintComposeContent(bad, '001-test', dir)
    expect(res.ok).toBe(false)
    expect(res.violations.some((v) => v.includes('long-form object syntax'))).toBe(true)
  })

  it('rejects privileged, devices, cap_add, and network_mode', () => {
    const dir = makeLabDir()
    const bad = validCompose + '    privileged: true\n    cap_add: [SYS_ADMIN]\n    network_mode: host\n'
    const res = lintComposeContent(bad, '001-test', dir)
    expect(res.ok).toBe(false)
    expect(res.violations.some((v) => v.includes('privileged'))).toBe(true)
    expect(res.violations.some((v) => v.includes('cap_add'))).toBe(true)
    expect(res.violations.some((v) => v.includes('network_mode'))).toBe(true)
  })

  it('rejects variable interpolation', () => {
    const dir = makeLabDir()
    const bad = validCompose.replace('127.0.0.1:18001:3000', '${HOST_BIND:-0.0.0.0}:18001:3000')
    const res = lintComposeContent(bad, '001-test', dir)
    expect(res.ok).toBe(false)
    expect(res.violations.some((v) => v.includes('interpolation'))).toBe(true)
  })

  it('rejects symlink escape in relative bind mount', () => {
    const dir = makeLabDir()
    fs.symlinkSync('/etc', path.join(dir, 'escape'))
    const bad = validCompose + '    volumes:\n      - "./escape:/mnt/etc:ro"\n'
    const res = lintComposeContent(bad, '001-test', dir)
    expect(res.ok).toBe(false)
    expect(res.violations.some((v) => v.includes('escapes lab directory'))).toBe(true)
  })

  it('rejects build.context escaping lab directory', () => {
    const dir = makeLabDir()
    const bad = validCompose.replace('build: .', 'build:\n      context: ..')
    const res = lintComposeContent(bad, '001-test', dir)
    expect(res.ok).toBe(false)
    expect(res.violations.some((v) => v.includes('escapes lab directory'))).toBe(true)
  })

  it('rejects missing cpus or excessive memory', () => {
    const dir = makeLabDir()
    const bad = validCompose.replace('mem_limit: 256m', 'mem_limit: 1024m').replace('cpus: 0.5', 'cpus: 2.0')
    const res = lintComposeContent(bad, '001-test', dir)
    expect(res.ok).toBe(false)
    expect(res.violations.some((v) => v.includes('exceeds 512m'))).toBe(true)
    expect(res.violations.some((v) => v.includes('cpus'))).toBe(true)
  })
})
