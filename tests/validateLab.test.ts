import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { lintVerifyScript, validateAllLabs } from '../scripts/validate-lab'

const tmpDirs: string[] = []

afterEach(() => {
  while (tmpDirs.length > 0) {
    fs.rmSync(tmpDirs.pop()!, { recursive: true, force: true })
  }
})

describe('validate-lab', () => {
  it('validates all 3 starter labs with zero port collisions', () => {
    const res = validateAllLabs(path.resolve(import.meta.dirname, '..', 'labs'))
    expect(res.ok).toBe(true)
    expect(res.results.length).toBeGreaterThanOrEqual(3)
    expect(res.globalErrors).toEqual([])
  })

  it('rejects literal HTS{ flags and docker CLI calls in verify.sh', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'hts-verify-lint-'))
    tmpDirs.push(dir)
    const badPath = path.join(dir, 'verify.sh')
    fs.writeFileSync(badPath, '#!/usr/bin/env bash\necho "HTS{cheat}"\ndocker exec foo cat /flag\n')
    const errs = lintVerifyScript(badPath)
    expect(errs.some((e) => e.includes('HTS{'))).toBe(true)
    expect(errs.some((e) => e.includes('docker CLI'))).toBe(true)
  })
})
