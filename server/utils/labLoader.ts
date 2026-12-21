import fs from 'node:fs'
import path from 'node:path'
import { createError } from 'h3'
import { LAB_ID_REGEX, LabDefinitionSchema, type LabDefinition } from '../../shared/labContract'

export function assertValidLabId(id: string | undefined): string {
  if (!id || !LAB_ID_REGEX.test(id)) {
    throw createError({
      statusCode: 400,
      statusMessage: 'Invalid lab id',
      data: {
        code: 'invalid_lab_id',
        message: `Lab id "${id || ''}" is not valid kebab-case.`,
      },
    })
  }
  return id
}

export function getLabsRoot(rootDir: string = process.cwd()): string {
  return path.resolve(rootDir, 'labs')
}

export function getLabDir(id: string, rootDir: string = process.cwd()): string {
  const validId = assertValidLabId(id)
  const labsRoot = getLabsRoot(rootDir)
  const resolved = path.resolve(labsRoot, validId)
  if (!resolved.startsWith(labsRoot + path.sep)) {
    throw createError({
      statusCode: 400,
      statusMessage: 'Invalid lab path',
      data: {
        code: 'invalid_lab_id',
        message: 'Lab path escapes labs directory.',
      },
    })
  }
  return resolved
}

export function discoverLabs(rootDir: string = process.cwd()): LabDefinition[] {
  const labsRoot = getLabsRoot(rootDir)
  if (!fs.existsSync(labsRoot)) return []

  const dirs = fs
    .readdirSync(labsRoot, { withFileTypes: true })
    .filter((d) => d.isDirectory() && LAB_ID_REGEX.test(d.name))
    .sort((a, b) => a.name.localeCompare(b.name))

  const labs: LabDefinition[] = []
  for (const dir of dirs) {
    const jsonPath = path.join(labsRoot, dir.name, 'lab.json')
    if (!fs.existsSync(jsonPath)) continue
    try {
      const parsed = JSON.parse(fs.readFileSync(jsonPath, 'utf8'))
      const res = LabDefinitionSchema.safeParse(parsed)
      if (res.success && res.data.id === dir.name) {
        labs.push(res.data)
      }
    } catch {
      // Skip malformed lab definitions so the workbench remains usable
    }
  }
  return labs
}

export function loadLabById(id: string | undefined, rootDir: string = process.cwd()): LabDefinition {
  const validId = assertValidLabId(id)
  const labDir = getLabDir(validId, rootDir)
  const jsonPath = path.join(labDir, 'lab.json')

  if (!fs.existsSync(jsonPath)) {
    throw createError({
      statusCode: 404,
      statusMessage: 'Lab not found',
      data: {
        code: 'lab_not_found',
        message: `Lab "${validId}" was not found.`,
      },
    })
  }

  const parsed = JSON.parse(fs.readFileSync(jsonPath, 'utf8'))
  const res = LabDefinitionSchema.safeParse(parsed)
  if (!res.success || res.data.id !== validId) {
    throw createError({
      statusCode: 500,
      statusMessage: 'Invalid lab definition',
      data: {
        code: 'internal_error',
        message: `Lab "${validId}" failed schema validation.`,
      },
    })
  }
  return res.data
}
