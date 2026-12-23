import net from 'node:net'
import type { ComposePortMapping } from './composeLinter'

export const DYNAMIC_PORT_START = 18000
export const DYNAMIC_PORT_END = 18999

export interface AllocatedPortMapping extends ComposePortMapping {
  allocatedPort: number
}

function isPortAvailableOnLoopback(port: number): Promise<boolean> {
  return new Promise((resolve) => {
    const server = net.createServer()
    server.unref()
    server.once('error', () => resolve(false))
    server.once('listening', () => {
      server.close(() => resolve(true))
    })
    server.listen(port, '127.0.0.1')
  })
}

export async function findFreeLoopbackPort(
  startPort: number = DYNAMIC_PORT_START,
  endPort: number = DYNAMIC_PORT_END,
  reserved: ReadonlySet<number> = new Set(),
): Promise<number> {
  for (let port = startPort; port <= endPort; port++) {
    if (reserved.has(port)) continue
    if (await isPortAvailableOnLoopback(port)) {
      return port
    }
  }
  throw new Error(`No free loopback port available in range ${startPort}-${endPort}`)
}

export async function allocatePortsForMappings(
  mappings: ComposePortMapping[],
  reserved: ReadonlySet<number> = new Set(),
  startPort: number = DYNAMIC_PORT_START,
  endPort: number = DYNAMIC_PORT_END,
): Promise<AllocatedPortMapping[]> {
  const used = new Set<number>(reserved)
  const allocated: AllocatedPortMapping[] = []

  for (const mapping of mappings) {
    const port = await findFreeLoopbackPort(startPort, endPort, used)
    used.add(port)
    allocated.push({ ...mapping, allocatedPort: port })
  }

  return allocated
}

export function buildPortOverrideYaml(allocations: AllocatedPortMapping[]): string {
  const byService = new Map<string, string[]>()
  for (const item of allocations) {
    const list = byService.get(item.service) ?? []
    const suffix = item.protocol && item.protocol !== 'tcp' ? `/${item.protocol}` : ''
    list.push(`127.0.0.1:${item.allocatedPort}:${item.containerPort}${suffix}`)
    byService.set(item.service, list)
  }

  const lines: string[] = ['services:']
  for (const [service, ports] of byService.entries()) {
    lines.push(`  ${service}:`)
    lines.push('    ports: !override')
    for (const entry of ports) {
      lines.push(`      - "${entry}"`)
    }
  }
  return lines.join('\n') + '\n'
}
