import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import {
  DOMAIN_LABELS_I18N,
  HINT_TIER_LABELS_I18N,
  PROGRESS_STATUS_LABELS_I18N,
  RUNTIME_STATE_LABELS_I18N,
  SUPPORTED_LOCALES,
  UI_MESSAGES,
  formatApiError,
  normalizeLocale,
  translateUi,
} from '../shared/i18n'
import {
  LAB_DOMAINS,
   LabDefinitionSchema,
  PROGRESS_STATUSES,
  localizeLab,
  type LabDefinition,
} from '../shared/labContract'

const baseLab: LabDefinition = {
  id: '001-recon-headers-backup',
  title: 'Hidden Backup & Header Leak',
  domain: 'recon-enumeration',
  level: 0,
  summary: 'Inspect HTTP responses and discover exposed operational files.',
  objectives: ['Inspect raw HTTP headers', 'Recover the verification flag'],
  targets: [
    {
      service: 'web',
      label: 'Staging Web Service',
      protocol: 'http',
      port: 18001,
    },
  ],
  flag_sha256: 'a'.repeat(64),
  hints: [
    { tier: 1, label: 'Nudge', text: 'Inspect headers with curl.' },
    { tier: 2, label: 'Direction', text: 'Check X-Debug-Route.' },
    { tier: 3, label: 'Method', text: 'Request the .bak file.' },
  ],
  tools: [
    {
      name: 'curl',
      binary: 'curl',
      why: 'Inspect raw HTTP headers and bodies.',
      install_arch: 'sudo pacman -S curl',
    },
  ],
  debrief: {
    root_cause: 'Server emitted X-Debug-Route and exposed config.json.bak.',
    defensive_fix: 'Strip debug headers and block backup extensions.',
    references: ['OWASP WSTG-CONF-04'],
  },
  i18n: {
    id: {
      title: 'Kebocoran Header & Cadangan Tersembunyi',
      summary: 'Periksa respons HTTP dan temukan berkas operasional yang terekspos.',
      objectives: ['Periksa header HTTP mentah', 'Temukan flag verifikasi'],
      target_labels: {
        web: 'Layanan Web Staging',
      },
      hints: [
        'Periksa header menggunakan curl.',
        'Lihat header X-Debug-Route.',
        'Akses berkas .bak tersebut.',
      ],
      tool_whys: {
        curl: 'Memeriksa header dan isi respons HTTP mentah.',
      },
      debrief: {
        root_cause: 'Server mengirim X-Debug-Route dan mengekspos config.json.bak.',
        defensive_fix: 'Hapus header debug dan blokir ekstensi berkas cadangan.',
      },
    },
  },
}

function collectStrings(value: unknown, out: string[] = []): string[] {
  if (typeof value === 'string') {
    out.push(value)
  } else if (Array.isArray(value)) {
    for (const item of value) collectStrings(item, out)
  } else if (value && typeof value === 'object') {
    for (const v of Object.values(value)) collectStrings(v, out)
  }
  return out
}

describe('i18n contract & dictionary', () => {
  it('normalizes locale strings with safe English fallback', () => {
    expect(SUPPORTED_LOCALES).toEqual(['en', 'id'])
    expect(normalizeLocale('en')).toBe('en')
    expect(normalizeLocale('id')).toBe('id')
    expect(normalizeLocale('ID')).toBe('id')
    expect(normalizeLocale('id-ID')).toBe('id')
    expect(normalizeLocale('fr')).toBe('en')
    expect(normalizeLocale(undefined)).toBe('en')
    expect(normalizeLocale(null)).toBe('en')
  })

  it('maintains exact key parity between English and Indonesian UI dictionaries', () => {
    const enKeys = Object.keys(UI_MESSAGES.en).sort()
    const idKeys = Object.keys(UI_MESSAGES.id).sort()
    expect(idKeys).toEqual(enKeys)

    for (const domain of LAB_DOMAINS) {
      expect(DOMAIN_LABELS_I18N.en[domain]).toBeTruthy()
      expect(DOMAIN_LABELS_I18N.id[domain]).toBeTruthy()
    }
    for (const status of PROGRESS_STATUSES) {
      expect(PROGRESS_STATUS_LABELS_I18N.en[status]).toBeTruthy()
      expect(PROGRESS_STATUS_LABELS_I18N.id[status]).toBeTruthy()
    }
    for (const tierLabel of ['Nudge', 'Direction', 'Method'] as const) {
      expect(HINT_TIER_LABELS_I18N.en[tierLabel]).toBeTruthy()
      expect(HINT_TIER_LABELS_I18N.id[tierLabel]).toBeTruthy()
    }
    for (const state of ['idle', 'building', 'starting', 'running', 'stopping', 'error'] as const) {
      expect(RUNTIME_STATE_LABELS_I18N.en[state]).toBeTruthy()
      expect(RUNTIME_STATE_LABELS_I18N.id[state]).toBeTruthy()
    }
  })

  it('interpolates UI parameters and translates structured Docker errors', () => {
    expect(translateUi('id', 'index.showingRange', { start: 1, end: 6, total: 20 })).toBe(
      'Menampilkan 1-6 dari 20 lab',
    )
    const dockerErr = formatApiError(
      {
        code: 'docker_unavailable',
        message: 'Docker daemon is not running or unreachable.',
        hint: 'Start Docker on Arch Linux: sudo systemctl start docker',
      },
      'id',
    )
    expect(dockerErr.message).toContain('Docker')
    expect(dockerErr.message).not.toBe('Docker daemon is not running or unreachable.')
  })

  it('contains zero em-dash characters across all UI dictionaries', () => {
    const allStrings = [
      ...collectStrings(UI_MESSAGES),
      ...collectStrings(DOMAIN_LABELS_I18N),
      ...collectStrings(PROGRESS_STATUS_LABELS_I18N),
      ...collectStrings(RUNTIME_STATE_LABELS_I18N),
      ...collectStrings(HINT_TIER_LABELS_I18N),
    ]
    for (const s of allStrings) {
      expect(s).not.toContain('\u2014')
    }
  })

  it('validates and localizes LabDefinition with field-level English fallback', () => {
    const parsed = LabDefinitionSchema.safeParse(baseLab)
    expect(parsed.success).toBe(true)

    const enLab = localizeLab(baseLab, 'en')
    expect(enLab.title).toBe('Hidden Backup & Header Leak')
    expect(enLab.hints[0].text).toBe('Inspect headers with curl.')

    const idLab = localizeLab(baseLab, 'id')
    expect(idLab.title).toBe('Kebocoran Header & Cadangan Tersembunyi')
    expect(idLab.targets[0].label).toBe('Layanan Web Staging')
    expect(idLab.hints[1].text).toBe('Lihat header X-Debug-Route.')
    expect(idLab.tools[0].why).toBe('Memeriksa header dan isi respons HTTP mentah.')
    expect(idLab.debrief.defensive_fix).toBe('Hapus header debug dan blokir ekstensi berkas cadangan.')
    expect(idLab.debrief.references).toEqual(['OWASP WSTG-CONF-04'])

    const partialLab: LabDefinition = {
      ...baseLab,
      i18n: {
        id: {
          title: 'Judul Saja',
        },
      },
    }
    const partialLocalized = localizeLab(partialLab, 'id')
    expect(partialLocalized.title).toBe('Judul Saja')
    expect(partialLocalized.summary).toBe(baseLab.summary)
    expect(partialLocalized.hints[0].text).toBe(baseLab.hints[0].text)
  })

  it('ensures every existing lab in labs/ includes valid Indonesian translations without em dashes', () => {
    const labsRoot = path.resolve(import.meta.dirname, '..', 'labs')
    const dirs = fs
      .readdirSync(labsRoot, { withFileTypes: true })
      .filter((d) => d.isDirectory())
      .map((d) => d.name)
      .sort()

    expect(dirs.length).toBeGreaterThanOrEqual(20)

    for (const dir of dirs) {
      const raw = JSON.parse(fs.readFileSync(path.join(labsRoot, dir, 'lab.json'), 'utf8'))
      const parsed = LabDefinitionSchema.parse(raw)
      const idTr = parsed.i18n?.id
      expect(idTr, `${dir} missing i18n.id`).toBeDefined()
      expect(idTr?.title, `${dir} missing i18n.id.title`).toBeTruthy()
      expect(idTr?.summary, `${dir} missing i18n.id.summary`).toBeTruthy()
      expect(idTr?.objectives?.length, `${dir} objectives length mismatch`).toBe(parsed.objectives.length)
      expect(idTr?.hints?.length, `${dir} hints length mismatch`).toBe(3)
      expect(idTr?.debrief?.root_cause, `${dir} missing i18n.id.debrief.root_cause`).toBeTruthy()
      expect(idTr?.debrief?.defensive_fix, `${dir} missing i18n.id.debrief.defensive_fix`).toBeTruthy()

      for (const str of collectStrings(idTr)) {
        expect(str, `${dir} i18n.id contains forbidden em dash`).not.toContain('\u2014')
      }
    }
  })
})
