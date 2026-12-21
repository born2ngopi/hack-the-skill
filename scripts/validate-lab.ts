import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { LabDefinitionSchema, type LabDefinition } from '../shared/labContract'
import { lintComposeFile } from '../shared/composeLinter'

export interface LabValidationResult {
  labId: string
  labDir: string
  ok: boolean
  errors: string[]
  lab?: LabDefinition
  publishedPorts: number[]
}

export function lintVerifyScript(verifyPath: string): string[] {
  const errors: string[] = []
  if (!fs.existsSync(verifyPath)) {
    return ['verify.sh not found']
  }
  const raw = fs.readFileSync(verifyPath, 'utf8')
  const nonComment = raw
    .split('\n')
    .filter((line) => !line.trimStart().startsWith('#'))
    .join('\n')

  if (/HTS\{/.test(nonComment)) {
    errors.push('verify.sh must not contain literal HTS{...} flag strings; compare SHA-256 against EXPECTED_FLAG_SHA256')
  }
  if (/(^|[\s;|&`(])docker(\s|$)/m.test(nonComment)) {
    errors.push('verify.sh must not invoke the docker CLI; exploit the running service over 127.0.0.1')
  }
  return errors
}

export function validateLabDir(labDirInput: string): LabValidationResult {
  const labDir = path.resolve(labDirInput)
  const folderName = path.basename(labDir)
  const errors: string[] = []

  const labJsonPath = path.join(labDir, 'lab.json')
  if (!fs.existsSync(labJsonPath)) {
    return { labId: folderName, labDir, ok: false, errors: ['lab.json not found'], publishedPorts: [] }
  }

  let parsedRaw: unknown
  try {
    parsedRaw = JSON.parse(fs.readFileSync(labJsonPath, 'utf8'))
  } catch (err) {
    return {
      labId: folderName,
      labDir,
      ok: false,
      errors: [`lab.json invalid JSON: ${(err as Error).message}`],
      publishedPorts: [],
    }
  }

  const schemaRes = LabDefinitionSchema.safeParse(parsedRaw)
  if (!schemaRes.success) {
    for (const issue of schemaRes.error.issues) {
      errors.push(`lab.json ${issue.path.join('.') || '<root>'}: ${issue.message}`)
    }
    return { labId: folderName, labDir, ok: false, errors, publishedPorts: [] }
  }

  const lab = schemaRes.data
  if (lab.id !== folderName) {
    errors.push(`lab.json id "${lab.id}" must match folder name "${folderName}"`)
  }

  const composeRes = lintComposeFile(labDir, lab.id)
  if (!composeRes.ok) {
    errors.push(...composeRes.violations.map((v) => `docker-compose.yml: ${v}`))
  }

  const declaredPorts = new Set(lab.targets.map((t) => t.port))
  const publishedSet = new Set(composeRes.publishedPorts)
  for (const p of declaredPorts) {
    if (!publishedSet.has(p)) {
      errors.push(`lab.json declares target port ${p}, which is not published in docker-compose.yml`)
    }
  }
  for (const p of publishedSet) {
    if (!declaredPorts.has(p)) {
      errors.push(`docker-compose.yml publishes port ${p}, which is missing from lab.json targets`)
    }
  }

  errors.push(...lintVerifyScript(path.join(labDir, 'verify.sh')))

  return {
    labId: lab.id,
    labDir,
    ok: errors.length === 0,
    errors,
    lab,
    publishedPorts: composeRes.publishedPorts,
  }
}

export function validateAllLabs(labsRoot: string): { ok: boolean; results: LabValidationResult[]; globalErrors: string[] } {
  const globalErrors: string[] = []
  if (!fs.existsSync(labsRoot)) {
    return { ok: false, results: [], globalErrors: [`labs directory not found: ${labsRoot}`] }
  }

  const entries = fs
    .readdirSync(labsRoot, { withFileTypes: true })
    .filter((d) => d.isDirectory())
    .sort((a, b) => a.name.localeCompare(b.name))

  const results: LabValidationResult[] = []
  const portOwners = new Map<number, string>()

  for (const entry of entries) {
    const res = validateLabDir(path.join(labsRoot, entry.name))
    results.push(res)
    for (const port of res.publishedPorts) {
      const prev = portOwners.get(port)
      if (prev && prev !== res.labId) {
        globalErrors.push(`Port collision on 127.0.0.1:${port} between "${prev}" and "${res.labId}"`)
      } else {
        portOwners.set(port, res.labId)
      }
    }
  }

  const ok = globalErrors.length === 0 && results.length > 0 && results.every((r) => r.ok)
  return { ok, results, globalErrors }
}

function main() {
  const rootDir = path.resolve(import.meta.dirname, '..')
  const targetArg = process.argv[2]

  if (targetArg) {
    const resolved = path.isAbsolute(targetArg) ? targetArg : path.resolve(rootDir, targetArg)
    const res = validateLabDir(resolved)
    if (res.ok) {
      console.log(`PASS ${res.labId} (ports: ${res.publishedPorts.join(', ')})`)
      process.exit(0)
    }
    console.error(`FAIL ${res.labId}:`)
    for (const err of res.errors) console.error(`  - ${err}`)
    process.exit(1)
  }

  const all = validateAllLabs(path.join(rootDir, 'labs'))
  for (const res of all.results) {
    if (res.ok) {
      console.log(`PASS ${res.labId} (ports: ${res.publishedPorts.join(', ')})`)
    } else {
      console.error(`FAIL ${res.labId}:`)
      for (const err of res.errors) console.error(`  - ${err}`)
    }
  }
  for (const err of all.globalErrors) {
    console.error(`GLOBAL FAIL: ${err}`)
  }
  process.exit(all.ok ? 0 : 1)
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main()
}
