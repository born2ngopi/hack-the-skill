import { execFile } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { promisify } from 'node:util'
import type { ApiErrorData, RuntimeState } from '../../shared/apiTypes'
import { lintComposeFile } from '../../shared/composeLinter'
import { deriveTargetEntrypoint, type LabTarget } from '../../shared/labContract'
import { allocatePortsForMappings, buildPortOverrideYaml } from '../../shared/portAllocator'

const execFileAsync = promisify(execFile)

const MAX_LOG_LINES = 200
const START_TIMEOUT_MS = 180_000
const STOP_TIMEOUT_MS = 60_000

export interface DockerContainerInfo {
  id: string
  name: string
  state: string
  status: string
  labId: string
  project: string
  service: string
  hostPorts: number[]
}

export interface LabJobStatus {
  state: RuntimeState
  error: ApiErrorData | null
  logs: string[]
}

export type ExecFileRunner = (
  file: string,
  args: string[],
  options: { timeout: number; maxBuffer: number },
) => Promise<{ stdout: string; stderr: string }>

export function parseDockerLabelsString(raw: string): Record<string, string> {
  const result: Record<string, string> = {}
  if (!raw) return result
  for (const part of raw.split(',')) {
    const idx = part.indexOf('=')
    if (idx > 0) {
      result[part.slice(0, idx).trim()] = part.slice(idx + 1).trim()
    }
  }
  return result
}

export function parseDockerPortsString(raw: string): number[] {
  if (!raw) return []
  const ports: number[] = []
  const regex = /127\.0\.0\.1:([0-9]+)->/g
  let match: RegExpExecArray | null
  while ((match = regex.exec(raw)) !== null) {
    const port = Number(match[1])
    if (Number.isInteger(port) && !ports.includes(port)) {
      ports.push(port)
    }
  }
  return ports
}

export function parseDockerPsNdjson(stdout: string): DockerContainerInfo[] {
  const containers: DockerContainerInfo[] = []
  for (const line of stdout.split('\n')) {
    const trimmed = line.trim()
    if (!trimmed) continue
    try {
      const obj = JSON.parse(trimmed) as Record<string, string>
      const labels = parseDockerLabelsString(obj.Labels || '')
      containers.push({
        id: obj.ID || '',
        name: obj.Names || '',
        state: (obj.State || '').toLowerCase(),
        status: obj.Status || '',
        labId: labels['hts.lab_id'] || '',
        project: labels['com.docker.compose.project'] || '',
        service: labels['com.docker.compose.service'] || '',
        hostPorts: parseDockerPortsString(obj.Ports || ''),
      })
    } catch {
      // Ignore unparseable lines
    }
  }
  return containers
}

export function resolveLiveTargets(
  targets: LabTarget[],
  labContainers: DockerContainerInfo[],
): Array<LabTarget & { resolvedEntrypoint: string }> {
  return targets.map((target) => {
    const svcContainer =
      labContainers.find((c) => c.service === target.service && c.hostPorts.length > 0) ??
      labContainers.find((c) => c.hostPorts.length > 0)
    const livePort = svcContainer?.hostPorts[0]
    const effectiveTarget: LabTarget = livePort ? { ...target, port: livePort, entrypoint: undefined } : target
    return {
      ...effectiveTarget,
      resolvedEntrypoint: deriveTargetEntrypoint(effectiveTarget),
    }
  })
}

export function rewritePortReferences(
  text: string,
  declaredTargets: LabTarget[],
  liveTargets: Array<LabTarget & { resolvedEntrypoint: string }>,
  isRunning: boolean,
): string {
  let out = text
  for (let i = 0; i < declaredTargets.length; i++) {
    const oldPort = declaredTargets[i]?.port
    const newPort = liveTargets[i]?.port
    if (!oldPort) continue
    const pattern = new RegExp(`\\b${oldPort}\\b`, 'g')
    if (isRunning && newPort) {
      if (oldPort !== newPort) {
        out = out.replace(pattern, String(newPort))
      }
    } else {
      out = out.replace(pattern, '<port>')
    }
  }
  return out
}

export function classifyDockerError(rawMessage: string): ApiErrorData {
  const msg = rawMessage || 'Docker command failed'
  const lower = msg.toLowerCase()

  if (lower.includes('permission denied') && lower.includes('docker.sock')) {
    return {
      code: 'docker_permission_denied',
      message: 'Permission denied accessing Docker daemon socket.',
      hint: 'Add your user to the docker group: sudo usermod -aG docker $USER && newgrp docker',
    }
  }
  if (
    lower.includes('cannot connect to the docker daemon') ||
    lower.includes('is the docker daemon running') ||
    lower.includes('enoent')
  ) {
    return {
      code: 'docker_unavailable',
      message: 'Docker daemon is not running or unreachable.',
      hint: 'Start Docker on Arch Linux: sudo systemctl start docker',
    }
  }
  if (lower.includes('address already in use') || lower.includes('port is already allocated')) {
    return {
      code: 'port_in_use',
      message: 'Target localhost port is already in use by another process.',
      hint: 'Check listening processes with: ss -tlnp | grep 180',
    }
  }
  return {
    code: 'internal_error',
    message: msg.split('\n')[0].slice(0, 240),
  }
}

export function aggregateContainerState(containers: DockerContainerInfo[]): RuntimeState {
  if (containers.length === 0) return 'idle'
  if (containers.some((c) => c.state === 'exited' || c.state === 'dead' || c.status.toLowerCase().includes('unhealthy'))) {
    return 'error'
  }
  if (containers.some((c) => c.state === 'created' || c.state === 'restarting' || c.status.toLowerCase().includes('starting'))) {
    return 'starting'
  }
  if (containers.every((c) => c.state === 'running')) {
    return 'running'
  }
  return 'starting'
}

export class DockerManager {
  private readonly runner: ExecFileRunner
  private busy = false
  private activeJobLabId: string | null = null
  private readonly jobs = new Map<string, LabJobStatus>()

  constructor(runner?: ExecFileRunner) {
    this.runner =
      runner ??
      ((file, args, opts) =>
        execFileAsync(file, args, {
          timeout: opts.timeout,
          maxBuffer: opts.maxBuffer,
        }))
  }

  isBusy(): boolean {
    return this.busy
  }

  private setJob(labId: string, state: RuntimeState, error: ApiErrorData | null = null, logChunk?: string): void {
    const prev = this.jobs.get(labId) ?? { state: 'idle', error: null, logs: [] }
    const logs = [...prev.logs]
    if (logChunk) {
      for (const line of logChunk.split('\n')) {
        if (line.trim()) logs.push(line)
      }
      if (logs.length > MAX_LOG_LINES) {
        logs.splice(0, logs.length - MAX_LOG_LINES)
      }
    }
    this.jobs.set(labId, { state, error, logs })
  }

  async listManagedContainers(): Promise<{ containers: DockerContainerInfo[]; error: ApiErrorData | null }> {
    try {
      const { stdout } = await this.runner(
        'docker',
        ['ps', '-a', '--filter', 'label=hts.managed=true', '--format', 'json'],
        { timeout: 10_000, maxBuffer: 1024 * 1024 },
      )
      return { containers: parseDockerPsNdjson(stdout), error: null }
    } catch (err) {
      const e = err as { stderr?: string; message?: string }
      return { containers: [], error: classifyDockerError(e.stderr || e.message || '') }
    }
  }

  async getReconciledLabState(labId: string): Promise<LabJobStatus & { containers: DockerContainerInfo[] }> {
    const job = this.jobs.get(labId)
    if (this.busy && this.activeJobLabId === labId && job) {
      return { ...job, containers: [] }
    }
    const { containers, error } = await this.listManagedContainers()
    if (error) {
      return { state: 'error', error, logs: job?.logs ?? [], containers: [] }
    }
    const mine = containers.filter((c) => c.labId === labId)
    if (mine.length === 0) {
      if (job?.state === 'error') return { ...job, containers: [] }
      return { state: 'idle', error: null, logs: job?.logs ?? [], containers: [] }
    }
    const liveState = aggregateContainerState(mine)
    return {
      state: liveState,
      error: liveState === 'error' ? job?.error ?? null : null,
      logs: job?.logs ?? [],
      containers: mine,
    }
  }

  private tryAcquire(labId: string): boolean {
    if (this.busy) return false
    this.busy = true
    this.activeJobLabId = labId
    return true
  }

  private release(): void {
    this.busy = false
    this.activeJobLabId = null
  }

  private async stopOtherProjects(exceptLabId?: string): Promise<void> {
    const { containers } = await this.listManagedContainers()
    const projects = new Set<string>()
    for (const c of containers) {
      if (exceptLabId && c.labId === exceptLabId) continue
      if (c.project) projects.add(c.project)
    }
    for (const project of projects) {
      await this.runner('docker', ['compose', '-p', project, 'down'], {
        timeout: STOP_TIMEOUT_MS,
        maxBuffer: 1024 * 1024,
      })
    }
  }

  private async prepareDynamicPortOverride(
    labId: string,
    labDir: string,
    project: string,
  ): Promise<{ overrideFile: string | null; summary: string }> {
    const lint = lintComposeFile(labDir, labId)
    if (!lint.ok || lint.portMappings.length === 0) {
      return { overrideFile: null, summary: '' }
    }
    const allocations = await allocatePortsForMappings(lint.portMappings)
    const overrideFile = path.join(os.tmpdir(), `hts-ports-${project}-${Date.now()}.yml`)
    fs.writeFileSync(overrideFile, buildPortOverrideYaml(allocations), 'utf8')
    const summary = allocations.map((a) => `${a.service} -> 127.0.0.1:${a.allocatedPort}`).join(', ')
    return { overrideFile, summary }
  }

  startLabAsync(labId: string, labDir: string): { accepted: boolean } {
    if (!this.tryAcquire(labId)) return { accepted: false }
    this.jobs.set(labId, { state: 'starting', error: null, logs: ['Starting lab containers...'] })

    const composeFile = path.join(labDir, 'docker-compose.yml')
    const project = `hts-${labId}`

    void (async () => {
      let overrideFile: string | null = null
      try {
        await this.stopOtherProjects(labId)
        const prep = await this.prepareDynamicPortOverride(labId, labDir, project)
        overrideFile = prep.overrideFile
        if (prep.summary) {
          this.setJob(labId, 'starting', null, `Dynamic port allocation: ${prep.summary}`)
        }
        const fileArgs = overrideFile ? ['-f', composeFile, '-f', overrideFile] : ['-f', composeFile]
        const { stdout, stderr } = await this.runner(
          'docker',
          ['compose', '-p', project, ...fileArgs, 'up', '-d', '--build', '--wait', '--wait-timeout', '60'],
          { timeout: START_TIMEOUT_MS, maxBuffer: 2 * 1024 * 1024 },
        )
        this.setJob(labId, 'running', null, `${stdout}\n${stderr}`)
      } catch (err) {
        const e = err as { stderr?: string; stdout?: string; message?: string }
        const classified = classifyDockerError(e.stderr || e.message || '')
        this.setJob(labId, 'error', classified, `${e.stdout || ''}\n${e.stderr || e.message || ''}`)
      } finally {
        if (overrideFile) {
          try {
            fs.rmSync(overrideFile, { force: true })
          } catch {
            // Ignore temp cleanup failure
          }
        }
        this.release()
      }
    })()

    return { accepted: true }
  }

  stopLabAsync(labId: string, labDir: string): { accepted: boolean } {
    if (!this.tryAcquire(labId)) return { accepted: false }
    this.setJob(labId, 'stopping', null, 'Stopping lab containers...')

    const composeFile = path.join(labDir, 'docker-compose.yml')

    void (async () => {
      try {
        const { containers } = await this.listManagedContainers()
        const projects = new Set(containers.filter((c) => c.labId === labId && c.project).map((c) => c.project))
        if (projects.size === 0) projects.add(`hts-${labId}`)
        for (const project of projects) {
          const args = project === `hts-${labId}`
            ? ['compose', '-p', project, '-f', composeFile, 'down']
            : ['compose', '-p', project, 'down']
          const { stdout, stderr } = await this.runner('docker', args, {
            timeout: STOP_TIMEOUT_MS,
            maxBuffer: 1024 * 1024,
          })
          this.setJob(labId, 'idle', null, `${stdout}\n${stderr}`)
        }
      } catch (err) {
        const e = err as { stderr?: string; message?: string }
        this.setJob(labId, 'error', classifyDockerError(e.stderr || e.message || ''), e.stderr || e.message || '')
      } finally {
        this.release()
      }
    })()

    return { accepted: true }
  }

  resetLabAsync(labId: string, labDir: string): { accepted: boolean } {
    if (!this.tryAcquire(labId)) return { accepted: false }
    this.jobs.set(labId, { state: 'starting', error: null, logs: ['Resetting lab containers and volumes...'] })

    const composeFile = path.join(labDir, 'docker-compose.yml')
    const project = `hts-${labId}`

    void (async () => {
      let overrideFile: string | null = null
      try {
        await this.stopOtherProjects(labId)
        await this.runner('docker', ['compose', '-p', project, '-f', composeFile, 'down', '-v'], {
          timeout: STOP_TIMEOUT_MS,
          maxBuffer: 1024 * 1024,
        })
        const prep = await this.prepareDynamicPortOverride(labId, labDir, project)
        overrideFile = prep.overrideFile
        if (prep.summary) {
          this.setJob(labId, 'starting', null, `Dynamic port allocation: ${prep.summary}`)
        }
        const fileArgs = overrideFile ? ['-f', composeFile, '-f', overrideFile] : ['-f', composeFile]
        const { stdout, stderr } = await this.runner(
          'docker',
          ['compose', '-p', project, ...fileArgs, 'up', '-d', '--wait', '--wait-timeout', '60'],
          { timeout: START_TIMEOUT_MS, maxBuffer: 2 * 1024 * 1024 },
        )
        this.setJob(labId, 'running', null, `${stdout}\n${stderr}`)
      } catch (err) {
        const e = err as { stderr?: string; stdout?: string; message?: string }
        const classified = classifyDockerError(e.stderr || e.message || '')
        this.setJob(labId, 'error', classified, `${e.stdout || ''}\n${e.stderr || e.message || ''}`)
      } finally {
        if (overrideFile) {
          try {
            fs.rmSync(overrideFile, { force: true })
          } catch {
            // Ignore temp cleanup failure
          }
        }
        this.release()
      }
    })()

    return { accepted: true }
  }

  purgeLabAsync(labId: string, labDir: string): { accepted: boolean } {
    if (!this.tryAcquire(labId)) return { accepted: false }
    this.setJob(labId, 'stopping', null, 'Purging local lab images and volumes...')

    const composeFile = path.join(labDir, 'docker-compose.yml')
    const project = `hts-${labId}`

    void (async () => {
      try {
        const { stdout, stderr } = await this.runner(
          'docker',
          ['compose', '-p', project, '-f', composeFile, 'down', '--rmi', 'local', '-v'],
          { timeout: STOP_TIMEOUT_MS, maxBuffer: 1024 * 1024 },
        )
        this.setJob(labId, 'idle', null, `${stdout}\n${stderr}`)
      } catch (err) {
        const e = err as { stderr?: string; message?: string }
        this.setJob(labId, 'error', classifyDockerError(e.stderr || e.message || ''), e.stderr || e.message || '')
      } finally {
        this.release()
      }
    })()

    return { accepted: true }
  }

  async stopAllSync(): Promise<{ stoppedProjects: string[] }> {
    if (!this.tryAcquire('__all__')) {
      const err = new Error('Another Docker lifecycle operation is in progress') as Error & { code?: string }
      err.code = 'lifecycle_busy'
      throw err
    }
    try {
      const { containers, error } = await this.listManagedContainers()
      if (error) {
        const err = new Error(error.message) as Error & { apiError?: ApiErrorData }
        err.apiError = error
        throw err
      }
      const projects = Array.from(new Set(containers.map((c) => c.project).filter(Boolean)))
      for (const project of projects) {
        await this.runner('docker', ['compose', '-p', project, 'down'], {
          timeout: STOP_TIMEOUT_MS,
          maxBuffer: 1024 * 1024,
        })
      }
      for (const [k] of this.jobs) {
        this.jobs.set(k, { state: 'idle', error: null, logs: [] })
      }
      return { stoppedProjects: projects }
    } finally {
      this.release()
    }
  }
}

export const dockerManager = new DockerManager()
