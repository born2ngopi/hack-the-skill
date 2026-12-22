import { describe, expect, it } from 'vitest'
import { DOMAIN_LABELS, LAB_DOMAINS, LabDefinitionSchema, deriveTargetEntrypoint } from '../shared/labContract'

const validLab = {
  id: '001-recon-headers-backup',
  title: 'Hidden Backup & Header Leak',
  domain: 'recon-enumeration',
  level: 0,
  summary: 'Enumerate exposed HTTP headers and hidden routes.',
  objectives: ['Inspect response headers', 'Recover the flag'],
  targets: [
    {
      service: 'web',
      label: 'Target Web App',
      protocol: 'http',
      port: 18001,
    },
  ],
  flag_sha256: 'a'.repeat(64),
  hints: [
    { tier: 1, label: 'Nudge', text: 'Inspect HTTP headers.' },
    { tier: 2, label: 'Direction', text: 'Look at X-Debug-Route.' },
    { tier: 3, label: 'Method', text: 'Fetch the .bak file.' },
  ],
  tools: [
    {
      name: 'curl',
      binary: 'curl',
      why: 'Inspect raw HTTP response headers.',
      install_arch: 'sudo pacman -S curl',
    },
  ],
  debrief: {
    root_cause: 'Debug headers and backup files were left in production.',
    defensive_fix: 'Strip debug headers and block backup extensions at the reverse proxy.',
    references: ['OWASP WSTG-CONF-04'],
  },
}

describe('LabDefinitionSchema', () => {
  it('accepts a valid lab definition', () => {
    const parsed = LabDefinitionSchema.safeParse(validLab)
    expect(parsed.success).toBe(true)
  })

  it('accepts forensics-crypto domain definitions', () => {
    expect(LAB_DOMAINS).toContain('forensics-crypto')
    expect(DOMAIN_LABELS['forensics-crypto']).toBe('Forensics & Crypto')
    const parsed = LabDefinitionSchema.safeParse({
      ...validLab,
      id: '020-forensics-evidence-bundle',
      domain: 'forensics-crypto',
    })
    expect(parsed.success).toBe(true)
  })

  it('rejects invalid lab id traversal', () => {
    const parsed = LabDefinitionSchema.safeParse({ ...validLab, id: '../etc' })
    expect(parsed.success).toBe(false)
  })

  it('rejects ports outside 18000-18999', () => {
    const parsed = LabDefinitionSchema.safeParse({
      ...validLab,
      targets: [{ ...validLab.targets[0], port: 8080 }],
    })
    expect(parsed.success).toBe(false)
  })

  it('rejects out-of-order hints', () => {
    const parsed = LabDefinitionSchema.safeParse({
      ...validLab,
      hints: [validLab.hints[1], validLab.hints[0], validLab.hints[2]],
    })
    expect(parsed.success).toBe(false)
  })

  it('rejects invalid binary names containing shell metacharacters', () => {
    const parsed = LabDefinitionSchema.safeParse({
      ...validLab,
      tools: [{ ...validLab.tools[0], binary: 'curl; rm -rf /' }],
    })
    expect(parsed.success).toBe(false)
  })

  it('derives target entrypoints cleanly', () => {
    expect(deriveTargetEntrypoint({ service: 'web', label: 'Web', protocol: 'http', port: 18001 })).toBe(
      'http://127.0.0.1:18001',
    )
    expect(deriveTargetEntrypoint({ service: 'ssh', label: 'SSH', protocol: 'ssh', port: 18003 })).toContain(
      '-p 18003 learner@127.0.0.1',
    )
  })
})
