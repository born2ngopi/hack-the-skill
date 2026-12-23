import fs from 'node:fs'
import path from 'node:path'
import { isAlias, isMap, isPair, isScalar, isSeq, parseDocument } from 'yaml'

const ALLOWED_TOP_LEVEL_KEYS = new Set(['services', 'networks', 'volumes'])

const ALLOWED_SERVICE_KEYS = new Set([
  'build',
  'image',
  'ports',
  'environment',
  'volumes',
  'depends_on',
  'networks',
  'healthcheck',
  'mem_limit',
  'pids_limit',
  'cpus',
  'labels',
  'restart',
  'command',
  'entrypoint',
  'working_dir',
  'user',
])

const ALLOWED_BUILD_KEYS = new Set(['context', 'dockerfile'])

const LOOPBACK_PORT_REGEX = /^127\.0\.0\.1:(18[0-9]{3}):([0-9]{1,5})(\/(tcp|udp))?$/
const NAMED_VOLUME_REGEX = /^[a-zA-Z0-9][a-zA-Z0-9_.-]*$/
const INTERPOLATION_REGEX = /\$\{[^}]*\}|\$[A-Za-z_][A-Za-z0-9_]*/

const MAX_SERVICES = 3
const MAX_SERVICE_MEM_BYTES = 512 * 1024 * 1024
const MAX_AGGREGATE_MEM_BYTES = 1024 * 1024 * 1024
const MAX_PIDS = 256
const MAX_CPUS = 1.0

export interface ComposePortMapping {
  service: string
  hostPort: number
  containerPort: number
  protocol: string
}

export interface ComposeLintResult {
  ok: boolean
  violations: string[]
  publishedPorts: number[]
  portMappings: ComposePortMapping[]
}

export function parseMemoryBytes(value: unknown): number | null {
  if (typeof value === 'number' && Number.isFinite(value) && value > 0) {
    return Math.floor(value)
  }
  if (typeof value !== 'string') return null
  const match = value.trim().match(/^([0-9]+(?:\.[0-9]+)?)\s*([kmg]?)(b?)$/i)
  if (!match) return null
  const num = Number(match[1])
  if (!Number.isFinite(num) || num <= 0) return null
  const unit = (match[2] || '').toLowerCase()
  const multiplier =
    unit === 'g' ? 1024 * 1024 * 1024 : unit === 'm' ? 1024 * 1024 : unit === 'k' ? 1024 : 1
  return Math.floor(num * multiplier)
}

function checkAstForForbiddenConstructs(node: unknown, violations: string[], pathLabel: string): void {
  if (!node || typeof node !== 'object') return
  if (isAlias(node)) {
    violations.push(`${pathLabel}: YAML aliases/anchors are forbidden`)
    return
  }
  if (isScalar(node)) {
    const raw = node.value
    if (typeof raw === 'string' && INTERPOLATION_REGEX.test(raw)) {
      violations.push(`${pathLabel}: variable interpolation is forbidden ("${raw}")`)
    }
    return
  }
  if (isMap(node)) {
    for (const item of node.items) {
      if (!isPair(item)) continue
      const keyStr = isScalar(item.key) ? String(item.key.value) : ''
      if (keyStr === '<<') {
        violations.push(`${pathLabel}: YAML merge key (<<) is forbidden`)
      }
      checkAstForForbiddenConstructs(item.value, violations, `${pathLabel}.${keyStr}`)
    }
    return
  }
  if (isSeq(node)) {
    node.items.forEach((entry, idx) => {
      checkAstForForbiddenConstructs(entry, violations, `${pathLabel}[${idx}]`)
    })
  }
}

function parseLabels(rawLabels: unknown): Record<string, string> {
  const result: Record<string, string> = {}
  if (Array.isArray(rawLabels)) {
    for (const entry of rawLabels) {
      if (typeof entry !== 'string') continue
      const eq = entry.indexOf('=')
      if (eq > 0) {
        result[entry.slice(0, eq)] = entry.slice(eq + 1)
      }
    }
  } else if (rawLabels && typeof rawLabels === 'object') {
    for (const [k, v] of Object.entries(rawLabels as Record<string, unknown>)) {
      result[k] = String(v)
    }
  }
  return result
}

function verifyContainedPath(labRealDir: string, candidatePath: string, label: string, violations: string[]): void {
  if (path.isAbsolute(candidatePath) || candidatePath.startsWith('~')) {
    violations.push(`${label}: absolute or home path "${candidatePath}" is forbidden`)
    return
  }
  const resolved = path.resolve(labRealDir, candidatePath)
  try {
    const real = fs.realpathSync(resolved)
    if (real !== labRealDir && !real.startsWith(labRealDir + path.sep)) {
      violations.push(`${label}: resolved path "${candidatePath}" escapes lab directory`)
    }
  } catch {
    violations.push(`${label}: path "${candidatePath}" does not exist or cannot be resolved`)
  }
}

export function lintComposeContent(rawYaml: string, labId: string, labDir: string): ComposeLintResult {
  const violations: string[] = []
  const publishedPorts: number[] = []
  const portMappings: ComposePortMapping[] = []

  // Strip comment-only lines and check raw interpolation tokens as defense in depth
  const nonCommentLines = rawYaml
    .split('\n')
    .filter((line) => !line.trimStart().startsWith('#'))
    .join('\n')
  if (/\$\{[^}]*\}/.test(nonCommentLines)) {
    violations.push('compose: variable interpolation (${...}) is forbidden')
  }

  const doc = parseDocument(rawYaml, { merge: false })
  if (doc.errors.length > 0) {
    for (const err of doc.errors) {
      violations.push(`yaml parse error: ${err.message}`)
    }
    return { ok: false, violations, publishedPorts, portMappings }
  }

  checkAstForForbiddenConstructs(doc.contents, violations, 'compose')

  const parsed = doc.toJSON() as Record<string, unknown> | null
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    violations.push('compose: root document must be a YAML mapping')
    return { ok: false, violations, publishedPorts, portMappings }
  }

  let labRealDir: string
  try {
    labRealDir = fs.realpathSync(labDir)
  } catch {
    violations.push(`lab directory "${labDir}" does not exist`)
    return { ok: false, violations, publishedPorts, portMappings }
  }

  for (const key of Object.keys(parsed)) {
    if (!ALLOWED_TOP_LEVEL_KEYS.has(key)) {
      violations.push(`compose: top-level key "${key}" is not allowed`)
    }
  }

  const declaredNamedVolumes = new Set<string>(
    parsed.volumes && typeof parsed.volumes === 'object' && !Array.isArray(parsed.volumes)
      ? Object.keys(parsed.volumes as Record<string, unknown>)
      : [],
  )

  const servicesObj = parsed.services
  if (!servicesObj || typeof servicesObj !== 'object' || Array.isArray(servicesObj)) {
    violations.push('compose: "services" mapping is required')
    return { ok: false, violations, publishedPorts, portMappings }
  }

  const serviceEntries = Object.entries(servicesObj as Record<string, unknown>)
  if (serviceEntries.length === 0) {
    violations.push('compose: at least one service is required')
  }
  if (serviceEntries.length > MAX_SERVICES) {
    violations.push(`compose: max ${MAX_SERVICES} services allowed per lab (found ${serviceEntries.length})`)
  }

  let aggregateMemBytes = 0

  for (const [svcName, svcRaw] of serviceEntries) {
    const prefix = `service.${svcName}`
    if (!svcRaw || typeof svcRaw !== 'object' || Array.isArray(svcRaw)) {
      violations.push(`${prefix}: must be a mapping`)
      continue
    }
    const svc = svcRaw as Record<string, unknown>

    // Service key allowlist
    for (const key of Object.keys(svc)) {
      if (!ALLOWED_SERVICE_KEYS.has(key)) {
        violations.push(`${prefix}: key "${key}" is not allowed`)
      }
    }

    // Build context containment
    if (svc.build !== undefined) {
      if (typeof svc.build === 'string') {
        verifyContainedPath(labRealDir, svc.build, `${prefix}.build`, violations)
      } else if (svc.build && typeof svc.build === 'object' && !Array.isArray(svc.build)) {
        const buildObj = svc.build as Record<string, unknown>
        for (const bk of Object.keys(buildObj)) {
          if (!ALLOWED_BUILD_KEYS.has(bk)) {
            violations.push(`${prefix}.build: key "${bk}" is not allowed`)
          }
        }
        const ctx = typeof buildObj.context === 'string' ? buildObj.context : '.'
        verifyContainedPath(labRealDir, ctx, `${prefix}.build.context`, violations)
        if (typeof buildObj.dockerfile === 'string') {
          const dfRel = path.join(ctx, buildObj.dockerfile)
          verifyContainedPath(labRealDir, dfRel, `${prefix}.build.dockerfile`, violations)
        }
      } else {
        violations.push(`${prefix}.build: must be a string or { context, dockerfile } object`)
      }
    }

    // Ports: canonical short-form 127.0.0.1:18xxx:target only
    if (svc.ports !== undefined) {
      if (!Array.isArray(svc.ports)) {
        violations.push(`${prefix}.ports: must be a list of short-form strings`)
      } else {
        for (const p of svc.ports) {
          if (typeof p !== 'string') {
            violations.push(`${prefix}.ports: long-form object syntax is forbidden; use "127.0.0.1:18xxx:port"`)
            continue
          }
          const match = p.trim().match(LOOPBACK_PORT_REGEX)
          if (!match) {
            violations.push(`${prefix}.ports: "${p}" must bind strictly to 127.0.0.1:18000-18999`)
          } else {
            const hostPort = Number(match[1])
            const containerPort = Number(match[2])
            const protocol = match[4] || 'tcp'
            publishedPorts.push(hostPort)
            portMappings.push({ service: svcName, hostPort, containerPort, protocol })
          }
        }
      }
    }

    // Volumes: short-form named volume or relative bind mount contained inside labDir
    if (svc.volumes !== undefined) {
      if (!Array.isArray(svc.volumes)) {
        violations.push(`${prefix}.volumes: must be a list of short-form strings`)
      } else {
        for (const vol of svc.volumes) {
          if (typeof vol !== 'string') {
            violations.push(`${prefix}.volumes: long-form object syntax is forbidden`)
            continue
          }
          const parts = vol.split(':')
          if (parts.length < 2) {
            violations.push(`${prefix}.volumes: invalid volume spec "${vol}"`)
            continue
          }
          const source = parts[0]
          if (NAMED_VOLUME_REGEX.test(source) && !source.startsWith('.')) {
            if (!declaredNamedVolumes.has(source)) {
              violations.push(`${prefix}.volumes: named volume "${source}" must be declared in top-level volumes`)
            }
          } else {
            if (source.includes('..')) {
              violations.push(`${prefix}.volumes: parent traversal in "${source}" is forbidden`)
            } else {
              verifyContainedPath(labRealDir, source, `${prefix}.volumes`, violations)
            }
          }
        }
      }
    }

    // Resource caps
    const memBytes = parseMemoryBytes(svc.mem_limit)
    if (memBytes === null) {
      violations.push(`${prefix}.mem_limit: required (e.g., "256m", max 512m)`)
    } else if (memBytes > MAX_SERVICE_MEM_BYTES) {
      violations.push(`${prefix}.mem_limit: exceeds 512m cap`)
    } else {
      aggregateMemBytes += memBytes
    }

    const pids = typeof svc.pids_limit === 'number' ? svc.pids_limit : Number(svc.pids_limit)
    if (!Number.isInteger(pids) || pids <= 0 || pids > MAX_PIDS) {
      violations.push(`${prefix}.pids_limit: required integer between 1 and ${MAX_PIDS}`)
    }

    const cpus = typeof svc.cpus === 'number' ? svc.cpus : Number(svc.cpus)
    if (!Number.isFinite(cpus) || cpus <= 0 || cpus > MAX_CPUS) {
      violations.push(`${prefix}.cpus: required number between 0.1 and ${MAX_CPUS}`)
    }

    // Healthcheck
    if (!svc.healthcheck || typeof svc.healthcheck !== 'object') {
      violations.push(`${prefix}.healthcheck: required`)
    }

    // Management labels
    const labels = parseLabels(svc.labels)
    if (labels['hts.managed'] !== 'true') {
      violations.push(`${prefix}.labels: must include hts.managed="true"`)
    }
    if (labels['hts.lab_id'] !== labId) {
      violations.push(`${prefix}.labels: must include hts.lab_id="${labId}"`)
    }
  }

  if (aggregateMemBytes > MAX_AGGREGATE_MEM_BYTES) {
    violations.push(`compose: aggregate mem_limit exceeds 1024m cap`)
  }

  return {
    ok: violations.length === 0,
    violations,
    publishedPorts,
    portMappings,
  }
}

export function lintComposeFile(labDir: string, labId: string): ComposeLintResult {
  const composePath = path.join(labDir, 'docker-compose.yml')
  if (!fs.existsSync(composePath)) {
    return { ok: false, violations: ['docker-compose.yml not found'], publishedPorts: [], portMappings: [] }
  }
  const raw = fs.readFileSync(composePath, 'utf8')
  return lintComposeContent(raw, labId, labDir)
}
