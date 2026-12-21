import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import { BINARY_NAME_REGEX, type LabTool } from '../../shared/labContract'
import type { ToolAvailability } from '../../shared/apiTypes'

const execFileAsync = promisify(execFile)

export async function isBinaryInstalled(binary: string): Promise<boolean> {
  if (!BINARY_NAME_REGEX.test(binary)) {
    return false
  }
  try {
    await execFileAsync('which', [binary], { timeout: 3000 })
    return true
  } catch {
    return false
  }
}

export async function checkLabTools(tools: LabTool[]): Promise<ToolAvailability[]> {
  return Promise.all(
    tools.map(async (tool) => ({
      ...tool,
      installed: await isBinaryInstalled(tool.binary),
    })),
  )
}
