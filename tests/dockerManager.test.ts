import { describe, expect, it } from 'vitest'
import {
  DockerManager,
  aggregateContainerState,
  classifyDockerError,
  parseDockerPortsString,
  parseDockerPsNdjson,
  resolveLiveTargets,
  rewritePortReferences,
} from '../server/utils/dockerManager'

describe('dockerManager helpers', () => {
  it('parses NDJSON docker ps output, comma-separated labels, and live loopback ports', () => {
    const ndjson = [
      JSON.stringify({
        ID: 'aaa',
        Names: 'hts-002-api-1',
        State: 'running',
        Status: 'Up 10 seconds (healthy)',
        Ports: '127.0.0.1:18000->3000/tcp',
        Labels: 'hts.managed=true,hts.lab_id=002-auth-jwt-idor-api,com.docker.compose.project=hts-002-auth-jwt-idor-api,com.docker.compose.service=api',
      }),
      JSON.stringify({
        ID: 'bbb',
        Names: 'hts-002-redis-1',
        State: 'running',
        Status: 'Up 11 seconds (healthy)',
        Ports: '6379/tcp',
        Labels: 'hts.managed=true,hts.lab_id=002-auth-jwt-idor-api,com.docker.compose.project=hts-002-auth-jwt-idor-api,com.docker.compose.service=redis',
      }),
    ].join('\n')

    const parsed = parseDockerPsNdjson(ndjson)
    expect(parsed).toHaveLength(2)
    expect(parsed[0].labId).toBe('002-auth-jwt-idor-api')
    expect(parsed[0].project).toBe('hts-002-auth-jwt-idor-api')
    expect(parsed[0].service).toBe('api')
    expect(parsed[0].hostPorts).toEqual([18000])
    expect(parseDockerPortsString('127.0.0.1:18001->80/tcp, 127.0.0.1:18002->443/tcp')).toEqual([18001, 18002])
    expect(aggregateContainerState(parsed)).toBe('running')

    const liveTargets = resolveLiveTargets(
      [{ service: 'api', label: 'API', protocol: 'http', port: 18002 }],
      parsed,
    )
    expect(liveTargets[0].port).toBe(18000)
    expect(liveTargets[0].resolvedEntrypoint).toBe('http://127.0.0.1:18000')
    expect(
      rewritePortReferences(
        'Connect to 127.0.0.1:18002 or -p 18002',
        [{ service: 'api', label: 'API', protocol: 'http', port: 18002 }],
        liveTargets,
        true,
      ),
    ).toBe('Connect to 127.0.0.1:18000 or -p 18000')
    expect(
      rewritePortReferences(
        'Connect to 127.0.0.1:18002 or -p 18002',
        [{ service: 'api', label: 'API', protocol: 'http', port: 18002 }],
        liveTargets,
        false,
      ),
    ).toBe('Connect to 127.0.0.1:<port> or -p <port>')
  })

  it('classifies daemon unavailable, permission denied, and port in use errors', () => {
    expect(classifyDockerError('Cannot connect to the Docker daemon at unix:///var/run/docker.sock').code).toBe(
      'docker_unavailable',
    )
    expect(classifyDockerError('permission denied while trying to connect to /var/run/docker.sock').code).toBe(
      'docker_permission_denied',
    )
    expect(classifyDockerError('Bind for 127.0.0.1:18001 failed: port is already allocated').code).toBe('port_in_use')
  })

  it('rejects concurrent lifecycle operations via fail-fast global mutex', async () => {
    let releaseRunner!: () => void
    const manager = new DockerManager(
      () =>
        new Promise((resolve) => {
          releaseRunner = () => resolve({ stdout: '', stderr: '' })
        }),
    )

    const first = manager.startLabAsync('001-test', '/tmp')
    const second = manager.startLabAsync('002-test', '/tmp')
    expect(first.accepted).toBe(true)
    expect(second.accepted).toBe(false)

    releaseRunner()
    await new Promise((r) => setTimeout(r, 20))
  })
})
