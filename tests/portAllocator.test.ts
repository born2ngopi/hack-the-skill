import net from 'node:net'
import { describe, expect, it } from 'vitest'
import { allocatePortsForMappings, buildPortOverrideYaml, findFreeLoopbackPort } from '../shared/portAllocator'

describe('portAllocator', () => {
  it('auto-increments past occupied loopback ports', async () => {
    const blocker = net.createServer()
    const blockedPort = await new Promise<number>((resolve, reject) => {
      blocker.once('error', reject)
      blocker.listen(0, '127.0.0.1', () => {
        const addr = blocker.address()
        if (addr && typeof addr === 'object') resolve(addr.port)
        else reject(new Error('Failed to bind test port'))
      })
    })

    try {
      const freePort = await findFreeLoopbackPort(blockedPort, blockedPort + 20)
      expect(freePort).toBeGreaterThan(blockedPort)
    } finally {
      await new Promise<void>((resolve) => blocker.close(() => resolve()))
    }
  })

  it('allocates distinct sequential ports for multi-port services and generates !override YAML', async () => {
    const allocations = await allocatePortsForMappings(
      [
        { service: 'web', hostPort: 18000, containerPort: 3000, protocol: 'tcp' },
        { service: 'api', hostPort: 18000, containerPort: 4000, protocol: 'tcp' },
      ],
      new Set(),
      18800,
      18850,
    )

    expect(allocations).toHaveLength(2)
    expect(allocations[0].allocatedPort).not.toBe(allocations[1].allocatedPort)

    const yaml = buildPortOverrideYaml(allocations)
    expect(yaml).toContain('ports: !override')
    expect(yaml).toContain(`127.0.0.1:${allocations[0].allocatedPort}:3000`)
    expect(yaml).toContain(`127.0.0.1:${allocations[1].allocatedPort}:4000`)
  })
})
