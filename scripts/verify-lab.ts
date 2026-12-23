import { execFile } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { promisify } from 'node:util'
import { lintComposeFile } from '../shared/composeLinter'
import { allocatePortsForMappings, buildPortOverrideYaml } from '../shared/portAllocator'
import { validateLabDir } from './validate-lab'

const execFileAsync = promisify(execFile)

async function runDockerCompose(
  project: string,
  composeFiles: string[],
  args: string[],
  timeoutMs: number,
): Promise<{ stdout: string; stderr: string }> {
  const fileArgs = composeFiles.flatMap((f) => ['-f', f])
  return execFileAsync('docker', ['compose', '-p', project, ...fileArgs, ...args], {
    timeout: timeoutMs,
    maxBuffer: 1024 * 1024,
  })
}

async function main() {
  const rootDir = path.resolve(import.meta.dirname, '..')
  const arg = process.argv[2]
  if (!arg) {
    console.error('Usage: pnpm verify:lab labs/<lab-id>')
    process.exit(1)
  }

  const labDir = path.isAbsolute(arg) ? arg : path.resolve(rootDir, arg)
  const validation = validateLabDir(labDir)
  if (!validation.ok || !validation.lab) {
    console.error(`Static validation failed for ${validation.labId}:`)
    for (const err of validation.errors) console.error(`  - ${err}`)
    process.exit(1)
  }

  const lab = validation.lab
  const composeFile = path.join(labDir, 'docker-compose.yml')
  const lint = lintComposeFile(labDir, lab.id)
  const project = `hts-val-${lab.id}`
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'hts-val-'))
  const overrideFile = path.join(tmpDir, 'ports-override.yml')

  try {
    const allocations = await allocatePortsForMappings(lint.portMappings)
    const composeFiles = [composeFile]
    if (allocations.length > 0) {
      fs.writeFileSync(overrideFile, buildPortOverrideYaml(allocations), 'utf8')
      composeFiles.push(overrideFile)
    }

    const primaryTarget = lab.targets[0]
    const primaryAlloc =
      allocations.find((a) => a.service === primaryTarget.service) ?? allocations[0]
    const activePort = primaryAlloc ? primaryAlloc.allocatedPort : primaryTarget.port

    console.log(`[1/3] Building and starting ${lab.id} (${project}) on 127.0.0.1:${activePort}...`)
    await runDockerCompose(project, composeFiles, ['up', '-d', '--build', '--wait', '--wait-timeout', '60'], 180_000)

    const verifyDest = path.join(tmpDir, 'verify.sh')
    fs.copyFileSync(path.join(labDir, 'verify.sh'), verifyDest)
    fs.chmodSync(verifyDest, 0o700)

    const env: NodeJS.ProcessEnv = {
      PATH: process.env.PATH,
      HOME: tmpDir,
      TARGET_HOST: '127.0.0.1',
      TARGET_PORT: String(activePort),
      EXPECTED_FLAG_SHA256: lab.flag_sha256,
    }

    const sshKeySrc = path.join(labDir, 'learner_ed25519')
    if (fs.existsSync(sshKeySrc)) {
      const sshKeyDest = path.join(tmpDir, 'learner_ed25519')
      fs.copyFileSync(sshKeySrc, sshKeyDest)
      fs.chmodSync(sshKeyDest, 0o600)
      env.SSH_KEY_PATH = sshKeyDest
    }

    console.log(`[2/3] Running isolated verify.sh against 127.0.0.1:${env.TARGET_PORT}...`)
    await execFileAsync('bash', [verifyDest], {
      cwd: tmpDir,
      env,
      timeout: 60_000,
      maxBuffer: 1024 * 1024,
    })

    console.log(`[3/3] Verification PASSED for ${lab.id} (${lab.domain}, Level ${lab.level}, dynamic port ${env.TARGET_PORT})`)
  } catch (err) {
    const e = err as { stderr?: string; stdout?: string; message?: string }
    console.error(`Verification FAILED for ${lab.id}: ${e.message || 'unknown error'}`)
    if (e.stderr) console.error(e.stderr.trim())
    process.exitCode = 1
  } finally {
    try {
      await runDockerCompose(project, [composeFile], ['down', '-v'], 60_000)
    } catch (cleanupErr) {
      console.error(`Cleanup warning for ${project}: ${(cleanupErr as Error).message}`)
    }
    fs.rmSync(tmpDir, { recursive: true, force: true })
  }
}

main()
