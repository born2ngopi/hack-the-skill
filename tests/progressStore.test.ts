import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import type { LabDefinition } from '../shared/labContract'
import { MAX_NOTES_BYTES, ProgressStore } from '../server/utils/progressStore'

const tmpDirs: string[] = []

function makeStore(): { dir: string; store: ProgressStore } {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'hts-progress-test-'))
  tmpDirs.push(dir)
  return { dir, store: new ProgressStore(dir) }
}

const sampleLab: LabDefinition = {
  id: '001-recon-headers-backup',
  title: 'Hidden Backup & Header Leak',
  domain: 'recon-enumeration',
  level: 0,
  summary: 'Test',
  objectives: ['Obj'],
  targets: [{ service: 'web', label: 'Web', protocol: 'http', port: 18001 }],
  flag_sha256: 'a'.repeat(64),
  hints: [
    { tier: 1, label: 'Nudge', text: '1' },
    { tier: 2, label: 'Direction', text: '2' },
    { tier: 3, label: 'Method', text: '3' },
  ],
  tools: [],
  debrief: { root_cause: 'rc', defensive_fix: 'fix', references: [] },
}

afterEach(() => {
  while (tmpDirs.length > 0) {
    fs.rmSync(tmpDirs.pop()!, { recursive: true, force: true })
  }
})

describe('ProgressStore', () => {
  it('synthesizes not_started without mutating CSV until first write', () => {
    const { store } = makeStore()
    const rec = store.getOrDefault(sampleLab)
    expect(rec.status).toBe('not_started')
    expect(store.readAll().size).toBe(0)
  })

  it('serializes concurrent updates atomically without losing increments', async () => {
    const { store } = makeStore()
    await Promise.all(
      Array.from({ length: 10 }, () =>
        store.updateLab(sampleLab, (rec) => ({
          ...rec,
          status: 'in_progress',
          attempts: rec.attempts + 1,
        })),
      ),
    )
    const all = store.readAll()
    expect(all.get(sampleLab.id)?.attempts).toBe(10)
  })

  it('saves and reads markdown notes and rejects oversized payloads or traversal', async () => {
    const { store } = makeStore()
    await store.writeNotes(sampleLab.id, '# Notes\n`curl -i http://127.0.0.1:18001`')
    expect(store.readNotes(sampleLab.id)).toContain('curl -i')

    await expect(store.writeNotes(sampleLab.id, 'x'.repeat(MAX_NOTES_BYTES + 1))).rejects.toThrow(/256 KiB/)
    expect(() => store.readNotes('../evil')).toThrow(/Invalid lab id/)
  })
})
