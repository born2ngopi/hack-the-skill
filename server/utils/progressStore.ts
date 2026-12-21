import fs from 'node:fs'
import path from 'node:path'
import { parse } from 'csv-parse/sync'
import { stringify } from 'csv-stringify/sync'
import { LAB_ID_REGEX, type LabDefinition, type ProgressRecord, type ProgressStatus } from '../../shared/labContract'

export const CSV_COLUMNS = [
  'lab_id',
  'domain',
  'level',
  'status',
  'hints_used',
  'attempts',
  'started_at',
  'solved_at',
] as const

export const MAX_NOTES_BYTES = 256 * 1024

export class ProgressStore {
  private readonly dataDir: string
  private readonly csvPath: string
  private readonly notesDir: string
  private writeQueue: Promise<unknown> = Promise.resolve()

  constructor(rootDir: string = process.cwd()) {
    this.dataDir = path.resolve(rootDir, 'data')
    this.csvPath = path.join(this.dataDir, 'progress.csv')
    this.notesDir = path.join(this.dataDir, 'notes')
  }

  private ensureCsvExists(): void {
    fs.mkdirSync(this.dataDir, { recursive: true })
    if (!fs.existsSync(this.csvPath)) {
      const header = stringify([], { header: true, columns: [...CSV_COLUMNS] })
      fs.writeFileSync(this.csvPath, header, 'utf8')
    }
  }

  private runSerialized<T>(fn: () => Promise<T> | T): Promise<T> {
    const next = this.writeQueue.then(() => fn())
    this.writeQueue = next.catch(() => {})
    return next
  }

  readAll(): Map<string, ProgressRecord> {
    this.ensureCsvExists()
    const raw = fs.readFileSync(this.csvPath, 'utf8').trim()
    const map = new Map<string, ProgressRecord>()
    if (!raw) return map

    const rows = parse(raw, {
      columns: true,
      skip_empty_lines: true,
      trim: true,
    }) as Array<Record<string, string>>

    for (const row of rows) {
      if (!row.lab_id) continue
      map.set(row.lab_id, {
        lab_id: row.lab_id,
        domain: row.domain as ProgressRecord['domain'],
        level: Number(row.level) as ProgressRecord['level'],
        status: (row.status || 'not_started') as ProgressStatus,
        hints_used: Math.max(0, Math.min(3, Number(row.hints_used) || 0)),
        attempts: Math.max(0, Number(row.attempts) || 0),
        started_at: row.started_at || '',
        solved_at: row.solved_at || '',
      })
    }
    return map
  }

  private writeAllSync(map: Map<string, ProgressRecord>): void {
    fs.mkdirSync(this.dataDir, { recursive: true })
    const rows = Array.from(map.values()).sort((a, b) => a.lab_id.localeCompare(b.lab_id))
    const csvText = stringify(rows, { header: true, columns: [...CSV_COLUMNS] })
    const tmpPath = `${this.csvPath}.${process.pid}.${Date.now()}.tmp`
    fs.writeFileSync(tmpPath, csvText, 'utf8')
    fs.renameSync(tmpPath, this.csvPath)
  }

  getOrDefault(lab: LabDefinition, existingMap?: Map<string, ProgressRecord>): ProgressRecord {
    const map = existingMap ?? this.readAll()
    const found = map.get(lab.id)
    if (found) return found
    return {
      lab_id: lab.id,
      domain: lab.domain,
      level: lab.level,
      status: 'not_started',
      hints_used: 0,
      attempts: 0,
      started_at: '',
      solved_at: '',
    }
  }

  async updateLab(
    lab: LabDefinition,
    mutator: (record: ProgressRecord) => ProgressRecord,
  ): Promise<ProgressRecord> {
    return this.runSerialized(() => {
      const map = this.readAll()
      const current = this.getOrDefault(lab, map)
      const updated = mutator({ ...current })
      map.set(lab.id, updated)
      this.writeAllSync(map)
      return updated
    })
  }

  private resolveNotesPath(labId: string): string {
    if (!LAB_ID_REGEX.test(labId)) {
      throw new Error('Invalid lab id')
    }
    fs.mkdirSync(this.notesDir, { recursive: true })
    const resolved = path.resolve(this.notesDir, `${labId}.md`)
    if (!resolved.startsWith(this.notesDir + path.sep)) {
      throw new Error('Path traversal detected')
    }
    return resolved
  }

  readNotes(labId: string): string {
    const filePath = this.resolveNotesPath(labId)
    if (!fs.existsSync(filePath)) return ''
    return fs.readFileSync(filePath, 'utf8')
  }

  async writeNotes(labId: string, content: string): Promise<void> {
    if (Buffer.byteLength(content, 'utf8') > MAX_NOTES_BYTES) {
      const err = new Error('Notes exceed 256 KiB limit') as Error & { code?: string }
      err.code = 'notes_too_large'
      throw err
    }
    return this.runSerialized(() => {
      const filePath = this.resolveNotesPath(labId)
      const tmpPath = `${filePath}.${process.pid}.${Date.now()}.tmp`
      fs.writeFileSync(tmpPath, content, 'utf8')
      fs.renameSync(tmpPath, filePath)
    })
  }
}

export const progressStore = new ProgressStore()
